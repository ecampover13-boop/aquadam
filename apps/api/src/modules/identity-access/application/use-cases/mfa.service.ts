import type { AuditTrailPort, ClockPort, UnitOfWorkPort } from '../../../../shared-kernel/application/ports';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import { FactorMfa, REGLAS_MFA } from '../../domain/factor-mfa';
import type { ExigirMfa, GestionMfa } from '../ports/in';
import type { CifradoPort, FactorMfaRepository, SecretosPort, TotpPort } from '../ports/out';

export interface MfaDeps {
  factores: FactorMfaRepository;
  totp: TotpPort;
  cifrado: CifradoPort;
  secretos: SecretosPort;
  uow: UnitOfWorkPort;
  audit: AuditTrailPort;
  clock: ClockPort;
  /** Nombre de la cuenta que verá la aplicación autenticadora (correo del usuario). */
  cuentaDe(actor: Actor): Promise<string>;
  /** Cierra las sesiones del usuario (al restablecer su segundo factor). */
  cerrarSesionesDe(usuarioId: string): Promise<void>;
}

/**
 * RFC-001: verificación en dos pasos (TOTP) para las operaciones críticas.
 * @req RFC-001 @req RF-10 (todo se audita) @req RN-11 (bloqueo por intentos)
 */
export class MfaService implements GestionMfa, ExigirMfa {
  constructor(private readonly d: MfaDeps) {}

  async estado(actor: Actor) {
    const f = await this.d.factores.porUsuario(actor.id);
    return {
      activo: !!f?.activo,
      pendiente: !!f && !f.activo,
      verificadoHasta: f?.activo && f.estaVerificado(this.d.clock.now()) ? f.verificadoHasta : null,
      codigosRecuperacionRestantes: f?.activo ? f.codigosRestantes : 0,
    };
  }

  async iniciarEnrolamiento(actor: Actor) {
    const ahora = this.d.clock.now();
    return this.d.uow.run(async () => {
      const previo = await this.d.factores.porUsuario(actor.id);
      if (previo?.activo) throw new DomainError('MFA_YA_ACTIVO', 'La cuenta ya tiene verificación en dos pasos');
      const secreto = this.d.totp.generarSecreto();
      const codigos = this.d.totp.codigosRecuperacion(REGLAS_MFA.CODIGOS_RECUPERACION);
      await this.d.factores.eliminar(actor.id); // un enrolamiento pendiente anterior se descarta
      await this.d.factores.guardar(
        FactorMfa.iniciar({
          usuarioId: actor.id,
          secretoCifrado: this.d.cifrado.cifrar(secreto),
          codigosRecuperacionHash: codigos.map((c) => this.d.secretos.hash(c)),
          ahora,
        }),
      );
      await this.d.audit.registrar({ actor, accion: 'MFA_ENROLAR', entidad: 'Usuario', entidadId: actor.id, resultado: 'OK' });
      return { secreto, uriOtpauth: this.d.totp.uriOtpauth(secreto, await this.d.cuentaDe(actor)), codigosRecuperacion: codigos };
    });
  }

  async confirmarEnrolamiento(codigo: string, actor: Actor): Promise<void> {
    await this.conCodigo(actor, 'MFA_CONFIRMAR', async (f, ahora) => {
      const paso = this.d.totp.verificar(this.d.cifrado.descifrar(f.secretoCifrado), codigo, ahora);
      if (paso === null) return false;
      f.confirmar(paso, ahora);
      return true;
    });
  }

  async verificar(codigo: string, actor: Actor): Promise<{ verificadoHasta: Date }> {
    const f = await this.conCodigo(actor, 'MFA_VERIFICAR', async (f, ahora) => {
      if (!f.activo) throw new DomainError('MFA_REQUERIDO', 'La cuenta no tiene verificación en dos pasos activa');
      if (/^[0-9A-F]{4}-[0-9A-F]{4}$/.test(codigo)) {
        const hash = this.d.secretos.hash(codigo);
        try {
          f.verificarRecuperacion(hash, ahora);
          return true;
        } catch {
          return false;
        }
      }
      const paso = this.d.totp.verificar(this.d.cifrado.descifrar(f.secretoCifrado), codigo, ahora);
      if (paso === null) return false;
      try {
        f.verificarCodigo(paso, ahora); // un código ya usado (misma o anterior ventana) se rechaza
      } catch {
        return false;
      }
      return true;
    });
    return { verificadoHasta: f.verificadoHasta! };
  }

  /** @req RFC-001: un administrador restablece a quien perdió su dispositivo; nunca el suyo propio. */
  async restablecer(usuarioId: string, actor: Actor): Promise<void> {
    if (!actor.permisos.has('MFA_RESTABLECER')) {
      throw new DomainError('PERMISO_DENEGADO', `El actor ${actor.id} no tiene MFA_RESTABLECER`, { permiso: 'MFA_RESTABLECER' });
    }
    if (usuarioId === actor.id) throw new DomainError('AUTOGESTION_NO_PERMITIDA', 'No puede restablecer su propia verificación');
    await this.d.uow.run(async () => {
      await this.d.factores.eliminar(usuarioId);
      await this.d.cerrarSesionesDe(usuarioId);
      await this.d.audit.registrar({ actor, accion: 'MFA_RESTABLECER', entidad: 'Usuario', entidadId: usuarioId, resultado: 'OK' });
    });
  }

  /** @req RFC-001: puerto para los casos de uso críticos de otros módulos. */
  async exigirVerificado(actor: Actor): Promise<void> {
    const f = await this.d.factores.porUsuario(actor.id);
    if (!f || !f.activo) throw new DomainError('MFA_REQUERIDO', 'Operación crítica sin verificación en dos pasos activa', { usuarioId: actor.id });
    if (!f.estaVerificado(this.d.clock.now())) {
      throw new DomainError('MFA_NO_VERIFICADA', 'Operación crítica sin verificación reciente', { usuarioId: actor.id });
    }
  }

  /**
   * Flujo común de confirmar/verificar: carga, comprueba bloqueo, aplica el código y guarda.
   * El conteo de fallos se guarda aunque el código sea incorrecto (fuera del rollback), como el login.
   */
  private async conCodigo(actor: Actor, accion: string, aplicar: (f: FactorMfa, ahora: Date) => Promise<boolean>): Promise<FactorMfa> {
    const ahora = this.d.clock.now();
    const f = await this.d.factores.porUsuario(actor.id);
    if (!f) throw new DomainError('MFA_REQUERIDO', 'No hay un enrolamiento de verificación en dos pasos');
    f.exigirNoBloqueado(ahora);
    const ok = await aplicar(f, ahora);
    if (!ok) {
      f.registrarFallo(ahora);
      await this.d.uow.run(async () => {
        await this.d.factores.guardar(f);
        await this.d.audit.registrar({ actor, accion, entidad: 'Usuario', entidadId: actor.id, resultado: 'DENEGADO', detalle: { motivo: 'MFA_CODIGO_INVALIDO' } });
      });
      throw new DomainError('MFA_CODIGO_INVALIDO', 'Código incorrecto');
    }
    await this.d.uow.run(async () => {
      await this.d.factores.guardar(f);
      await this.d.audit.registrar({ actor, accion, entidad: 'Usuario', entidadId: actor.id, resultado: 'OK' });
    });
    return f;
  }
}
