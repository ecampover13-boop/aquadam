import { createHmac, timingSafeEqual } from 'node:crypto';
import type { ConfigDispositivoInput, RegistrarDispositivoInput } from '@aquadam/contracts';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import { actorSistema, type Actor } from '../../../../shared-kernel/domain/actor';
import { exigirPermiso } from '../../../../shared-kernel/application/autorizacion';
import { ejecutarAuditado } from '../../../../shared-kernel/application/ejecutar-auditado';
import type { AuditTrailPort, ClockPort, IdGeneratorPort, UnitOfWorkPort } from '../../../../shared-kernel/application/ports';
import { RegistroNonces, canalesAjenos, exigirActivo, siguienteVersion, validarCanalesUnicos } from '../../domain/dispositivo';
import type { AutenticacionDispositivos, ConfigRemota, ConfiguracionRemota, GestionDispositivos, PeticionFirmada } from '../ports/in';
import type { DispositivoRepository, DispositivoVista, GeneradorClave } from '../ports/out';

/** Ventana en la que una firma es válida (y por tanto cuánto se recuerdan los nonces). */
export const VENTANA_FIRMA_MS = 60_000;

interface Deps {
  repo: DispositivoRepository;
  claves: GeneradorClave;
  uow: UnitOfWorkPort;
  audit: AuditTrailPort;
  clock: ClockPort;
  ids: IdGeneratorPort;
}

/**
 * Gestión de dispositivos (RF-15). Solo ADMIN e INGENIERO (DISPOSITIVOS_GESTIONAR); el resto de roles con
 * LECTURAS_VER puede ver el estado de los equipos, pero no su gestión.
 */
export class DispositivosService implements GestionDispositivos, AutenticacionDispositivos, ConfiguracionRemota {
  private readonly nonces = new RegistroNonces(VENTANA_FIRMA_MS * 2);

  constructor(private readonly d: Deps) {}

  async listar(actor: Actor): Promise<DispositivoVista[]> {
    if (!actor.permisos.has('DISPOSITIVOS_GESTIONAR')) exigirPermiso(actor, 'LECTURAS_VER');
    return this.d.repo.listar();
  }

  /** @req RF-15 */
  async registrar(i: RegistrarDispositivoInput, actor: Actor) {
    exigirPermiso(actor, 'DISPOSITIVOS_GESTIONAR');
    const id = this.d.ids.uuid();
    const ctx = { actor, accion: 'DISPOSITIVO_REGISTRAR', entidad: 'Dispositivo', entidadId: id };
    return ejecutarAuditado(this.d, ctx, async () => {
      validarCanalesUnicos(i.canales.map((c) => c.codigo));
      if (!(await this.d.repo.embalseExiste(i.embalseId))) throw new DomainError('NO_ENCONTRADO', `Embalse ${i.embalseId}`);
      const dispositivo = await this.d.repo.crear({
        id, codigo: i.codigo, nombre: i.nombre, tipo: i.tipo, embalseId: i.embalseId, registradoPor: actor.id, canales: i.canales,
      });
      await this.d.audit.registrar({ ...ctx, resultado: 'OK', detalle: { codigo: i.codigo, embalseId: i.embalseId, canales: i.canales.map((c) => c.codigo) } });
      return { dispositivo, clave: this.d.claves.derivar(id, dispositivo.claveVersion) };
    });
  }

  /** @req RN-D3 */
  async rotarClave(id: string, actor: Actor) {
    exigirPermiso(actor, 'DISPOSITIVOS_GESTIONAR');
    const ctx = { actor, accion: 'DISPOSITIVO_ROTAR_CLAVE', entidad: 'Dispositivo', entidadId: id };
    return ejecutarAuditado(this.d, ctx, async () => {
      const antes = await this.cargar(id);
      const version = siguienteVersion(antes);
      await this.d.repo.subirVersion(id, version);
      await this.d.audit.registrar({ ...ctx, resultado: 'OK', detalle: { codigo: antes.codigo, version } });
      return { dispositivo: { ...antes, claveVersion: version }, clave: this.d.claves.derivar(id, version) };
    });
  }

  /** @req RN-D1 */
  async revocar(id: string, actor: Actor) {
    exigirPermiso(actor, 'DISPOSITIVOS_GESTIONAR');
    const ctx = { actor, accion: 'DISPOSITIVO_REVOCAR', entidad: 'Dispositivo', entidadId: id };
    return ejecutarAuditado(this.d, ctx, async () => {
      const antes = await this.cargar(id);
      exigirActivo(antes);
      const cuando = this.d.clock.now();
      await this.d.repo.revocar(id, cuando);
      await this.d.audit.registrar({ ...ctx, resultado: 'OK', detalle: { codigo: antes.codigo } });
      return { ...antes, estado: 'REVOCADO' as const, revocadoEn: cuando };
    });
  }

  /**
   * Ajustes remotos. Los puede cambiar quien tiene DISPOSITIVOS_CONFIGURAR (también el operador de campo) o
   * DISPOSITIVOS_GESTIONAR; registrar, rotar y revocar siguen siendo solo de GESTIONAR.
   * @req RF-15
   */
  async configurar(id: string, config: ConfigDispositivoInput, actor: Actor) {
    if (!actor.permisos.has('DISPOSITIVOS_GESTIONAR')) exigirPermiso(actor, 'DISPOSITIVOS_CONFIGURAR');
    const ctx = { actor, accion: 'DISPOSITIVO_CONFIGURAR', entidad: 'Dispositivo', entidadId: id };
    return ejecutarAuditado(this.d, ctx, async () => {
      const antes = await this.cargar(id);
      exigirActivo(antes);
      const version = antes.configVersion + 1;
      await this.d.repo.guardarConfig(id, config, version);
      await this.d.audit.registrar({ ...ctx, resultado: 'OK', detalle: { codigo: antes.codigo, version, antes: antes.configuracion, despues: config } });
      return { ...antes, configuracion: config, configVersion: version };
    });
  }

  /** El guard ya verificó la firma; aquí solo se entrega la configuración vigente del equipo. */
  async paraDispositivo(codigo: string): Promise<ConfigRemota> {
    const d = await this.d.repo.porCodigo(codigo);
    if (!d) throw new DomainError('DISPOSITIVO_NO_ENCONTRADO', `Dispositivo ${codigo}`);
    exigirActivo(d);
    return { ...d.configuracion, version: d.configVersion, horaServidorMs: this.d.clock.now().getTime() };
  }

  /**
   * Firma esperada: hex(HMAC-SHA256(clave, `${ts}.${nonce}.${cuerpo}`)). Devuelve null si el código no es de un
   * dispositivo registrado (el guard decide si aún acepta el secreto compartido heredado).
   * @req RN-D1 RN-D2 RN-D4
   */
  async autenticar(p: PeticionFirmada): Promise<Actor | null> {
    const d = await this.d.repo.porCodigo(p.dispositivo);
    if (!d) return null;
    const invalida = (m: string) => new DomainError('FIRMA_DISPOSITIVO_INVALIDA', m, { dispositivo: p.dispositivo });
    const ahora = this.d.clock.now().getTime();
    if (!/^[0-9a-f]{64}$/.test(p.firma) || !p.nonce || p.nonce.length > 64 || !Number.isFinite(p.ts) || Math.abs(ahora - p.ts) > VENTANA_FIRMA_MS) {
      throw invalida('Firma, nonce o hora ausentes, mal formados o vencidos');
    }
    const esperada = createHmac('sha256', this.d.claves.derivar(d.id, d.claveVersion)).update(`${p.ts}.${p.nonce}.${p.cuerpo}`).digest();
    if (!timingSafeEqual(esperada, Buffer.from(p.firma, 'hex'))) throw invalida('Firma no coincide');
    exigirActivo(d); // después de la firma: un revocado con firma válida recibe un 403 claro, uno sin firma, 401
    if (!this.nonces.usar(d.codigo, p.nonce, ahora)) throw new DomainError('FIRMA_REPETIDA', 'Nonce repetido', { dispositivo: d.codigo });

    // RN-D2: solo canales propios
    let enviados: string[] = [];
    try {
      const j = JSON.parse(p.cuerpo) as { lecturas?: { sensorCodigo?: unknown }[] };
      enviados = (j.lecturas ?? []).map((l) => String(l.sensorCodigo ?? ''));
    } catch {
      enviados = [];
    }
    const ajenos = canalesAjenos(enviados, new Set(d.canales.map((c) => c.codigo)));
    if (ajenos.length) throw new DomainError('CANAL_AJENO', `Canales ajenos: ${ajenos.join(',')}`, { dispositivo: d.codigo, canales: ajenos });

    await this.d.repo.tocarSenal(d.id, this.d.clock.now());
    return actorSistema(`dispositivo:${d.codigo}`, ['LECTURAS_INGESTAR']);
  }

  private async cargar(id: string): Promise<DispositivoVista> {
    const d = await this.d.repo.porId(id);
    if (!d) throw new DomainError('DISPOSITIVO_NO_ENCONTRADO', `Dispositivo ${id}`);
    return d;
  }
}
