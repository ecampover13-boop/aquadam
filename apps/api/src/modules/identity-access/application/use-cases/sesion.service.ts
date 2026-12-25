import type { AuditTrailPort, ClockPort, UnitOfWorkPort } from '../../../../shared-kernel/application/ports';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import type { PoliticaLogin, Usuario } from '../../domain/usuario';
import type { GestionSesion, ResultadoSesion } from '../ports/in';
import type { FactorMfaRepository, PasswordHasher, RolesRepository, SecretosPort, TokenEmisor, UsuarioRepository } from '../ports/out';

export interface SesionDeps {
  usuarios: UsuarioRepository;
  /** RFC-001: al abrir o cerrar sesión se pierde la verificación en dos pasos. */
  factores?: FactorMfaRepository;
  roles: RolesRepository;
  hasher: PasswordHasher;
  tokens: TokenEmisor;
  secretos: SecretosPort;
  uow: UnitOfWorkPort;
  audit: AuditTrailPort;
  clock: ClockPort;
  politica: PoliticaLogin & { refreshDias: number };
}

/**
 * Hash señuelo: cuando el email no existe se verifica igual contra él, para que la respuesta tarde lo mismo
 * y no se pueda averiguar qué correos están registrados (enumeración de usuarios por tiempo).
 */
const HASH_SEÑUELO = '$argon2id$v=19$m=65536,t=3,p=4$c2VudWVsb3NlbnVlbG8$0Nqyb0bYxH4b3vLxN7m3QhZ1pXy1o9b8fJ0mXrQx6kA';

/**
 * Inicio, renovación y cierre de sesión.
 * @req RF-01 @req RN-11 @req RF-10
 */
export class SesionService implements GestionSesion {
  constructor(private readonly d: SesionDeps) {}

  async iniciar(email: string, password: string, ctx: { ip?: string; traceId?: string }): Promise<ResultadoSesion> {
    const ahora = this.d.clock.now();
    const anonimo: Actor = { id: 'anonimo', nombre: email, rol: 'VISITANTE', permisos: new Set(), ...ctx };

    const usuario = await this.d.usuarios.porEmail(email);
    const ok = await this.d.hasher.verificar(usuario?.passwordHash ?? HASH_SEÑUELO, password);

    if (!usuario || !ok) {
      // El contador de intentos se guarda aunque el login falle (fuera del flujo de error).
      if (usuario) {
        await this.d.uow.run(async () => {
          usuario.registrarLoginFallido(ahora, this.d.politica);
          await this.d.usuarios.guardar(usuario);
        });
      }
      await this.d.audit.registrar({
        actor: anonimo, accion: 'LOGIN', entidad: 'Usuario', entidadId: usuario?.id ?? null,
        resultado: 'DENEGADO', detalle: { motivo: 'CREDENCIALES_INVALIDAS', bloqueado: usuario?.estado === 'BLOQUEADO' },
      });
      throw new DomainError('CREDENCIALES_INVALIDAS', 'Login fallido');
    }

    try {
      usuario.exigirPuedeIniciarSesion(ahora);
    } catch (e) {
      await this.d.audit.registrar({
        actor: anonimo, accion: 'LOGIN', entidad: 'Usuario', entidadId: usuario.id,
        resultado: 'DENEGADO', detalle: { motivo: (e as DomainError).codigo },
      });
      throw e;
    }

    return this.d.uow.run(async () => {
      const sesion = await this.emitir(usuario, ahora);
      await this.d.usuarios.guardar(usuario);
      await this.invalidarMfa(usuario.id);
      await this.d.audit.registrar({
        actor: { id: usuario.id, nombre: usuario.nombre, rol: usuario.rol, permisos: new Set(), ...ctx },
        accion: 'LOGIN', entidad: 'Usuario', entidadId: usuario.id, resultado: 'OK',
      });
      return sesion;
    });
  }

  /** Refresh rotativo: cada uso invalida el anterior (detección de robo de refresh token). */
  async refrescar(usuarioId: string, refreshToken: string): Promise<ResultadoSesion> {
    const ahora = this.d.clock.now();
    return this.d.uow.run(async () => {
      const u = await this.d.usuarios.porId(usuarioId);
      if (!u || !u.refreshValido(this.d.secretos.hash(refreshToken), ahora)) {
        if (u) {
          u.cerrarSesion(); // posible reutilización de un token robado: se cortan todas las sesiones
          await this.d.usuarios.guardar(u);
        }
        throw new DomainError('NO_AUTENTICADO', 'Refresh inválido');
      }
      const s = await this.emitir(u, ahora);
      await this.d.usuarios.guardar(u);
      return s;
    });
  }

  async cerrar(actor: Actor): Promise<void> {
    await this.d.uow.run(async () => {
      const u = await this.d.usuarios.porId(actor.id);
      if (!u) return;
      u.cerrarSesion();
      await this.d.usuarios.guardar(u);
      await this.invalidarMfa(u.id);
      await this.d.audit.registrar({ actor, accion: 'LOGOUT', entidad: 'Usuario', entidadId: u.id, resultado: 'OK' });
    });
  }

  /** @req RFC-001: la verificación pertenece a la sesión. */
  private async invalidarMfa(usuarioId: string): Promise<void> {
    const f = await this.d.factores?.porUsuario(usuarioId);
    if (f?.verificadoHasta) {
      f.invalidarVerificacion();
      await this.d.factores!.guardar(f);
    }
  }

  private async emitir(u: Usuario, ahora: Date): Promise<ResultadoSesion> {
    const permisos = await this.d.roles.permisosDe(u.rol);
    const acceso = await this.d.tokens.emitirAcceso({ sub: u.id, nombre: u.nombre, rol: u.rol, permisos, tv: u.tokenVersion });
    const refresh = this.d.secretos.aleatorio();
    const refreshExpiraEn = new Date(ahora.getTime() + this.d.politica.refreshDias * 86_400_000);
    u.registrarLoginExitoso(ahora, this.d.secretos.hash(refresh), refreshExpiraEn);
    return {
      accessToken: acceso.token,
      expiraEn: acceso.expiraEn,
      refreshToken: refresh,
      refreshExpiraEn,
      usuario: { id: u.id, nombre: u.nombre, email: u.email, rol: u.rol, permisos },
    };
  }
}
