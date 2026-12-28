/**
 * Adaptadores MOCK: implementan los puertos del frontend sobre MundoSimulado.
 * Traducen igual que los controladores HTTP de la API (agregado → DTO, DomainError → ErrorApp),
 * de modo que los componentes no notan la diferencia.
 */
import { Injectable, inject, signal } from '@angular/core';
import type {
  ActualizarUsuarioInput,
  AlertaDto,
  AuditEntryDto,
  CodigoError,
  CompuertaDto,
  ConfirmarManualInput,
  ConfigDispositivoInput,
  CrearUsuarioInput,
  DispositivoConClaveDto,
  DispositivoDto,
  EmitirAlertaInput,
  EstadoEmbalseDto,
  EstadoManiobra,
  EstadoSensor,
  FiltroAuditoria,
  IndicadoresDto,
  ManiobraDto,
  Pagina,
  RegistrarDispositivoInput,
  RolCodigo,
  SemaforoPublicoDto,
  SensorDto,
  SerieDto,
  SesionDto,
  SimulacionDto,
  SolicitarManiobraInput,
  UsuarioDto,
  VerificacionCadenaDto,
  ZonaRiesgoDto,
  MfaEnrolamientoDto,
} from '@aquadam/contracts';
import { CONFIG_DISPOSITIVO_DEFECTO, ESTADOS_MANIOBRA, MENSAJES_ERROR } from '@aquadam/contracts';
import { DomainError } from '@kernel/domain/domain-error';
import { actorSistema, type Actor } from '@kernel/domain/actor';
import { Maniobra } from '@dominio/gate-control/domain/model/maniobra';
import type { ManiobraVista } from '@dominio/gate-control/application/ports/out';
import type { Usuario } from '@dominio/identity-access/domain/usuario';
import type { AlertaEvacuacion } from '@dominio/risk-alerting/domain/alerta-evacuacion';
import { mensajePublico } from '@dominio/hydrology/domain/hidrologia';
import type { EstadoEmbalse } from '@dominio/hydrology/application/ports/in';
import { verificarCadena } from '@dominio/audit/domain/cadena-auditoria';
import { exigirActivo, siguienteVersion, validarCanalesUnicos } from '@dominio/device-registry/domain/dispositivo';
import { sha256 } from './sha256';
import {
  AlertasPort,
  AuditoriaPort,
  AuthPort,
  CompuertasPort,
  DispositivosPort,
  HidrologiaPort,
  IndicadoresPort,
  ManiobrasPort,
  PublicoPort,
  TiempoRealPort,
  UsuariosPort,
  MfaPort,
  type EstadoConexion,
  type FiltroManiobrasUi,
} from '../../core/ports';
import { ErrorApp } from '../../core/errores';
import { SesionStore } from '../../core/sesion.store';
import { MundoSimulado } from './mundo-simulado';

const latencia = () => new Promise((r) => setTimeout(r, 120 + Math.random() * 180));

/** Ejecuta contra el mundo simulado con latencia de red y traducción de errores. */
async function llamar<T>(fn: () => Promise<T>): Promise<T> {
  await latencia();
  try {
    return await fn();
  } catch (e) {
    if (e instanceof DomainError) {
      const codigo = (e.codigo in MENSAJES_ERROR ? e.codigo : 'ERROR_INTERNO') as CodigoError;
      throw ErrorApp.desdeCodigo(codigo, (e.detalle['campos'] as Record<string, string>) ?? {});
    }
    if (e instanceof ErrorApp) throw e;
    console.error(e);
    throw ErrorApp.desdeCodigo('ERROR_INTERNO');
  }
}

abstract class ConActor {
  protected readonly mundo = inject(MundoSimulado);
  private readonly sesion = inject(SesionStore);
  protected actor(): Actor {
    const a = this.mundo.actorDesdeToken(this.sesion.token());
    if (!a) throw ErrorApp.desdeCodigo('NO_AUTENTICADO');
    return a;
  }
}

// ── Mapeadores agregado → DTO (equivalentes a los presenters de la API) ──
const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

function maniobraDto(v: ManiobraVista, actor: Actor): ManiobraDto {
  return {
    id: v.id, compuertaId: v.compuertaId, compuertaCodigo: v.compuertaCodigo, aperturaAnteriorPct: v.aperturaAnteriorPct,
    aperturaObjetivoPct: v.aperturaObjetivoPct, estado: v.estado, modo: v.modo, justificacion: v.justificacion,
    solicitadaPor: v.solicitadaPor, autorizadaPor: v.autorizadaPor,
    simulacion: v.simuladaEn && v.caudalSimuladoM3s !== null ? { caudalM3s: v.caudalSimuladoM3s, simuladaEn: v.simuladaEn.toISOString() } : null,
    motivo: v.motivo, creadaEn: v.creadaEn.toISOString(), actualizadaEn: v.actualizadaEn.toISOString(),
    accionesPermitidas: Maniobra.accionesPara(v.estado, v.solicitadaPor.id, actor), version: v.version,
  };
}

function estadoEmbalseDto(e: EstadoEmbalse): EstadoEmbalseDto {
  return {
    embalse: e.embalse, nivelActualM: e.nivelActualM, tendenciaMh: e.tendenciaMh, caudalEntradaM3s: e.caudalEntradaM3s,
    caudalSalidaM3s: null, precipitacion24hMm: e.precipitacion24hMm, semaforo: e.semaforo, umbrales: e.umbrales,
    ultimaLectura: iso(e.ultimaLectura), sensoresOk: e.sensoresOk, sensoresTotal: e.sensoresTotal,
  };
}

function usuarioDto(u: Usuario): UsuarioDto {
  const s = u.snapshot();
  return { id: s.id, nombre: s.nombre, email: s.email, rol: s.rol, estado: s.estado, ultimoAcceso: iso(s.ultimoAcceso), intentosFallidos: s.intentosFallidos, version: u.version, creadoEn: s.creadoEn.toISOString() };
}

function alertaDto(a: AlertaEvacuacion, zonaNombre: string): AlertaDto {
  const s = a.snapshot();
  return {
    id: s.id, zonaId: s.zonaId, zonaNombre, nivel: s.nivel, mensaje: s.mensaje, estado: s.estado, emitidaPor: s.emitidaPor,
    emitidaEn: s.emitidaEn.toISOString(), confirmadaEn: iso(s.confirmadaEn), enviados: s.enviados, entregados: s.entregados, justificacion: s.justificacion,
  };
}

// ── Adaptadores ──────────────────────────────────────────────
@Injectable()
export class MockAuthAdapter extends AuthPort {
  private readonly mundo = inject(MundoSimulado);
  /** Simula la cookie httpOnly de refresh: vive solo en memoria de este adaptador. */
  private cookie: { usuarioId: string; token: string } | null = null;
  private actual: SesionDto | null = null;

  login(email: string, password: string) {
    return llamar(async () => {
      const r = await this.mundo.sesion.iniciar(email.trim().toLowerCase(), password, { ip: '127.0.0.1' });
      this.cookie = { usuarioId: r.usuario.id, token: r.refreshToken };
      return (this.actual = { accessToken: r.accessToken, expiraEn: r.expiraEn.toISOString(), usuario: r.usuario as SesionDto['usuario'] });
    });
  }
  refrescar() {
    return llamar(async () => {
      if (!this.cookie) throw new DomainError('NO_AUTENTICADO', 'sin cookie');
      const r = await this.mundo.sesion.refrescar(this.cookie.usuarioId, this.cookie.token);
      this.cookie = { usuarioId: r.usuario.id, token: r.refreshToken };
      return (this.actual = { accessToken: r.accessToken, expiraEn: r.expiraEn.toISOString(), usuario: r.usuario as SesionDto['usuario'] });
    });
  }
  logout() {
    return llamar(async () => {
      const a = this.mundo.actorDesdeToken(this.actual?.accessToken ?? null);
      if (a) await this.mundo.sesion.cerrar(a);
      this.cookie = null;
      this.actual = null;
    });
  }
}

@Injectable()
export class MockPublicoAdapter extends PublicoPort {
  private readonly mundo = inject(MundoSimulado);
  semaforo() {
    return llamar(async () =>
      (await this.mundo.hidrologia.estadoEmbalses()).map<SemaforoPublicoDto>((e) => ({
        embalseId: e.embalse.id, nombre: e.embalse.nombre, rio: e.embalse.rio, semaforo: e.semaforo, nivelActualM: e.nivelActualM,
        porcentajeLlenado: e.nivelActualM === null ? null : Math.round(((e.nivelActualM - e.embalse.nivelMinOperacionM) / (e.embalse.cotaCoronacionM - e.embalse.nivelMinOperacionM)) * 1000) / 10,
        actualizadoEn: iso(e.ultimaLectura), mensaje: mensajePublico(e.semaforo, e.sinDatos),
        latitud: e.embalse.latitud, longitud: e.embalse.longitud,
      })),
    );
  }
  zonas() {
    return llamar(async () => (await this.mundo.alertasSvc.mapa(actorSistema('portal', ['ALERTA_VER']))).map(({ suscritos: _s, ...z }) => z as Omit<ZonaRiesgoDto, 'suscritos'>));
  }
}

@Injectable()
export class MockHidrologiaAdapter extends HidrologiaPort {
  private readonly mundo = inject(MundoSimulado);
  private readonly sesion = inject(SesionStore);
  cambiarEstadoSensor(sensorId: string, estado: EstadoSensor, motivo: string) {
    return llamar(async () => {
      const actor = this.mundo.actorDesdeToken(this.sesion.token());
      if (!actor) throw new DomainError('NO_AUTENTICADO', '');
      await this.mundo.hidrologia.cambiarEstado(sensorId, estado, motivo, actor);
    });
  }
  embalses() {
    return llamar(async () => (await this.mundo.hidrologia.estadoEmbalses()).map(estadoEmbalseDto));
  }
  sensores(embalseId?: string) {
    return llamar(async () =>
      (await this.mundo.hidrologia.sensores(embalseId)).map<SensorDto>((s) => ({ ...s, ultimoHeartbeat: iso(s.ultimoHeartbeat) })),
    );
  }
  serie(q: { sensorId: string; desde: Date; hasta: Date; agregacion: 'RAW' | '5M' | '1H' }) {
    return llamar(async () => {
      const r = await this.mundo.hidrologia.serie(q.sensorId, q.desde, q.hasta, q.agregacion);
      return { sensorId: r.sensor.id, unidad: r.sensor.unidad, puntos: r.puntos.map((p) => ({ ts: p.ts.toISOString(), valor: p.valor, calidad: p.calidad as SerieDto['puntos'][number]['calidad'] })) };
    });
  }
}

@Injectable()
export class MockCompuertasAdapter extends ConActor implements CompuertasPort {
  listar(embalseId?: string): Promise<CompuertaDto[]> {
    return llamar(() => this.mundo.gc.compuertas.listar(this.actor(), embalseId));
  }
  simular(compuertaId: string, aperturaPct: number): Promise<SimulacionDto> {
    return llamar(async () => (await this.mundo.gc.compuertas.simularApertura(compuertaId, aperturaPct, this.actor())) as unknown as SimulacionDto);
  }
}

@Injectable()
export class MockManiobrasAdapter extends ConActor implements ManiobrasPort {
  private async dto(id: string, actor: Actor) {
    const r = await this.mundo.maniobras.listar({ id, pagina: 1, tamano: 1 });
    return maniobraDto(r.items[0]!, actor);
  }
  listar(f: FiltroManiobrasUi): Promise<Pagina<ManiobraDto>> {
    return llamar(async () => {
      const actor = this.actor();
      const r = await this.mundo.gc.consultas.listar(f, actor);
      return { items: r.items.map((v) => maniobraDto(v, actor)), total: r.total, pagina: f.pagina, tamano: f.tamano };
    });
  }
  detalle(id: string) {
    return llamar(async () => maniobraDto(await this.mundo.gc.consultas.porId(id, this.actor()), this.actor()));
  }
  solicitar(i: SolicitarManiobraInput) {
    return llamar(async () => this.dto((await this.mundo.gc.solicitar.ejecutar(i, this.actor())).id, this.actor()));
  }
  simular(id: string) {
    return llamar(async () => {
      const r = await this.mundo.gc.simular.ejecutar(id, this.actor());
      return { maniobra: await this.dto(r.maniobra.id, this.actor()), simulacion: r.simulacion as unknown as SimulacionDto };
    });
  }
  autorizar(id: string) {
    return llamar(async () => this.dto((await this.mundo.gc.autorizar.ejecutar(id, this.actor())).id, this.actor()));
  }
  ejecutar(id: string) {
    return llamar(async () => this.dto((await this.mundo.gc.ejecutar.ejecutar(id, this.actor())).id, this.actor()));
  }
  rechazar(id: string, motivo: string) {
    return llamar(async () => this.dto((await this.mundo.gc.cerrar.ejecutar(id, 'RECHAZAR', motivo, this.actor())).id, this.actor()));
  }
  cancelar(id: string, motivo: string) {
    return llamar(async () => this.dto((await this.mundo.gc.cerrar.ejecutar(id, 'CANCELAR', motivo, this.actor())).id, this.actor()));
  }
  confirmarManual(id: string, i: ConfirmarManualInput) {
    return llamar(async () => {
      const m = await this.mundo.gc.manual.ejecutar({ maniobraId: id, aperturaVerificadaPct: i.aperturaVerificadaPct, observaciones: i.observaciones }, this.actor());
      return this.dto(m.id, this.actor());
    });
  }
}

@Injectable()
export class MockAlertasAdapter extends ConActor implements AlertasPort {
  private nombreZona(id: string) {
    return this.mundo.zonas.lista.find((z) => z.id === id)?.nombre ?? '';
  }
  listar(estado?: string) {
    return llamar(async () => (await this.mundo.alertasSvc.listar(this.actor(), { estado })).map((x) => alertaDto(x.alerta, x.zona?.nombre ?? '')));
  }
  zonas() {
    return llamar(async () => (await this.mundo.alertasSvc.mapa(this.actor())) as ZonaRiesgoDto[]);
  }
  emitir(i: EmitirAlertaInput) {
    return llamar(async () => alertaDto(await this.mundo.alertasSvc.emitir(i, this.actor()), this.nombreZona(i.zonaId)));
  }
  confirmar(id: string, justificacion?: string) {
    return llamar(async () => {
      const a = await this.mundo.alertasSvc.confirmar(id, justificacion ?? null, this.actor());
      return alertaDto(a, this.nombreZona(a.zonaId));
    });
  }
  cerrar(id: string) {
    return llamar(async () => {
      const a = await this.mundo.alertasSvc.cerrar(id, this.actor());
      return alertaDto(a, this.nombreZona(a.zonaId));
    });
  }
}

/**
 * Modo demo SIN verificación en dos pasos real: no hay sesiones de servidor ni secretos. Siempre figura activa y
 * verificada para no bloquear la demostración; la API real sí la exige (RFC-001). Se declara así en la pantalla.
 */
@Injectable()
export class MockMfaAdapter extends MfaPort {
  async estado() {
    return { activo: true, pendiente: false, verificadoHasta: new Date(Date.now() + 10 * 60_000).toISOString(), codigosRecuperacionRestantes: 8 };
  }
  async enrolar(): Promise<MfaEnrolamientoDto> {
    return { secreto: 'DEMOSINMFAREAL', uriOtpauth: 'otpauth://totp/AquaDam?secret=DEMOSINMFAREAL', codigosRecuperacion: [] };
  }
  async confirmar() {}
  async verificar() {
    return { verificadoHasta: new Date(Date.now() + 10 * 60_000).toISOString() };
  }
}

@Injectable()
export class MockUsuariosAdapter extends ConActor implements UsuariosPort {
  listar(f: { texto?: string; rol?: RolCodigo; estado?: string; pagina: number; tamano: number }) {
    return llamar(async () => {
      const r = await this.mundo.gestionUsuarios.listar(f, this.actor());
      return { items: r.items.map(usuarioDto), total: r.total, pagina: f.pagina, tamano: f.tamano };
    });
  }
  crear(i: CrearUsuarioInput) {
    return llamar(async () => usuarioDto(await this.mundo.gestionUsuarios.crear(i, this.actor())));
  }
  actualizar(id: string, i: ActualizarUsuarioInput) {
    return llamar(async () => usuarioDto(await this.mundo.gestionUsuarios.actualizar(id, i, this.actor())));
  }
}

/**
 * Dispositivos en el modo demo: estado en memoria (se reinicia al recargar) y las MISMAS reglas puras del dominio
 * (revocado definitivo, canales únicos, rotar sube la versión). No ejecuta el servicio real porque este firma con
 * node:crypto, que no existe en el navegador; la clave es un valor aleatorio de ejemplo (no sirve contra un servidor).
 */
@Injectable()
export class MockDispositivosAdapter extends ConActor implements DispositivosPort {
  private static filas: DispositivoDto[] | null = null;

  private async todas(): Promise<DispositivoDto[]> {
    if (MockDispositivosAdapter.filas) return MockDispositivosAdapter.filas;
    const sensores = await this.mundo.hidrologia.sensores();
    const embalses = await this.mundo.hidrologia.estadoEmbalses();
    MockDispositivosAdapter.filas = embalses.map<DispositivoDto>((e) => ({
      id: `dem-${e.embalse.id}`, codigo: `SIM-${e.embalse.codigo}`, nombre: `Simulador de campo ${e.embalse.nombre}`, tipo: 'GENERICO', estado: 'ACTIVO',
      embalseId: e.embalse.id, embalseNombre: e.embalse.nombre, claveVersion: 1, configuracion: { ...CONFIG_DISPOSITIVO_DEFECTO }, configVersion: 1, ultimaSenal: new Date().toISOString(), registradoPor: 'Demo', creadoEn: new Date().toISOString(), revocadoEn: null,
      canales: sensores.filter((s) => s.embalseId === e.embalse.id).map((s) => ({ sensorId: s.id, codigo: s.codigo, tipo: s.tipo, unidad: s.unidad, estado: s.estado, ultimoValor: s.ultimoValor })),
    }));
    return MockDispositivosAdapter.filas;
  }

  private clave(): string {
    const b = new Uint8Array(32);
    crypto.getRandomValues(b);
    return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  }

  private gestionar() {
    if (!this.actor().permisos.has('DISPOSITIVOS_GESTIONAR')) throw new DomainError('PERMISO_DENEGADO', '');
  }

  private async cargar(id: string): Promise<DispositivoDto> {
    const d = (await this.todas()).find((x) => x.id === id);
    if (!d) throw new DomainError('DISPOSITIVO_NO_ENCONTRADO', id);
    return d;
  }

  listar() {
    return llamar(async () => {
      const a = this.actor();
      if (!a.permisos.has('DISPOSITIVOS_GESTIONAR') && !a.permisos.has('LECTURAS_VER')) throw new DomainError('PERMISO_DENEGADO', '');
      return structuredClone(await this.todas());
    });
  }

  registrar(i: RegistrarDispositivoInput) {
    return llamar<DispositivoConClaveDto>(async () => {
      this.gestionar();
      const filas = await this.todas();
      validarCanalesUnicos(i.canales.map((c) => c.codigo));
      const usados = new Set(filas.flatMap((d) => [d.codigo.toLowerCase(), ...d.canales.map((c) => c.codigo.toLowerCase())]));
      if (usados.has(i.codigo.toLowerCase()) || i.canales.some((c) => usados.has(c.codigo.toLowerCase()))) throw new DomainError('DISPOSITIVO_DUPLICADO', i.codigo);
      const embalse = (await this.mundo.hidrologia.estadoEmbalses()).find((e) => e.embalse.id === i.embalseId);
      if (!embalse) throw new DomainError('NO_ENCONTRADO', i.embalseId);
      const dispositivo: DispositivoDto = {
        id: crypto.randomUUID(), codigo: i.codigo, nombre: i.nombre, tipo: i.tipo, estado: 'ACTIVO', embalseId: i.embalseId, embalseNombre: embalse.embalse.nombre,
        claveVersion: 1, configuracion: { ...CONFIG_DISPOSITIVO_DEFECTO }, configVersion: 1, ultimaSenal: null, registradoPor: this.actor().nombre, creadoEn: new Date().toISOString(), revocadoEn: null,
        canales: i.canales.map((c) => ({ sensorId: crypto.randomUUID(), codigo: c.codigo, tipo: c.tipo, unidad: c.unidad, estado: 'OK' as const, ultimoValor: null })),
      };
      filas.push(dispositivo);
      // Demo: el "equipo" se conecta solo a los 6 s, para que el asistente muestre el final del recorrido.
      setTimeout(() => { dispositivo.ultimaSenal = new Date().toISOString(); dispositivo.canales.forEach((c, k) => (c.ultimoValor = 3 + k)); }, 6000);
      return { dispositivo: structuredClone(dispositivo), clave: this.clave() };
    });
  }

  rotarClave(id: string) {
    return llamar<DispositivoConClaveDto>(async () => {
      this.gestionar();
      const d = await this.cargar(id);
      d.claveVersion = siguienteVersion(d);
      return { dispositivo: structuredClone(d), clave: this.clave() };
    });
  }

  configurar(id: string, c: ConfigDispositivoInput) {
    return llamar(async () => {
      const a = this.actor();
      if (!a.permisos.has('DISPOSITIVOS_GESTIONAR') && !a.permisos.has('DISPOSITIVOS_CONFIGURAR')) throw new DomainError('PERMISO_DENEGADO', '');
      const d = await this.cargar(id);
      exigirActivo(d);
      d.configuracion = { ...c };
      d.configVersion += 1;
      return structuredClone(d);
    });
  }

  revocar(id: string) {
    return llamar(async () => {
      this.gestionar();
      const d = await this.cargar(id);
      exigirActivo(d);
      d.estado = 'REVOCADO';
      d.revocadoEn = new Date().toISOString();
      return structuredClone(d);
    });
  }
}

@Injectable()
export class MockAuditoriaAdapter extends ConActor implements AuditoriaPort {
  listar(f: Partial<FiltroAuditoria> & { pagina: number; tamano: number }): Promise<Pagina<AuditEntryDto>> {
    return llamar(async () => {
      if (!this.actor().permisos.has('AUDITORIA_VER')) throw new DomainError('PERMISO_DENEGADO', '');
      const todas = [...this.mundo.audit.entradas]
        .reverse()
        .filter((e) => (!f.accion || e.accion.toLowerCase().includes(f.accion.toLowerCase())) && (!f.entidad || e.entidad === f.entidad) && (!f.actorId || e.actorId === f.actorId));
      return {
        total: todas.length, pagina: f.pagina, tamano: f.tamano,
        items: todas.slice((f.pagina - 1) * f.tamano, f.pagina * f.tamano).map((e) => ({
          id: e.id, secuencia: e.secuencia, ts: e.ts.toISOString(), actor: { id: e.actorId, nombre: e.actorNombre, rol: e.actorRol },
          accion: e.accion, entidad: e.entidad, entidadId: e.entidadId, resultado: e.resultado, detalle: e.detalle, ip: e.ip, hash: e.hash, hashPrevio: e.hashPrevio,
        })),
      };
    });
  }
  verificar(): Promise<VerificacionCadenaDto> {
    return llamar(async () => {
      if (!this.actor().permisos.has('AUDITORIA_VER')) throw new DomainError('PERMISO_DENEGADO', '');
      return { ...verificarCadena(this.mundo.audit.entradas, sha256), verificadaEn: new Date().toISOString() };
    });
  }
}

@Injectable()
export class MockIndicadoresAdapter extends ConActor implements IndicadoresPort {
  calcular(desde: Date, hasta: Date): Promise<IndicadoresDto> {
    return llamar(async () => {
      if (!this.actor().permisos.has('INDICADORES_VER')) throw new DomainError('PERMISO_DENEGADO', '');
      const man = [...this.mundo.maniobras.filas.values()].map((x) => x.props).filter((m) => m.creadaEn >= desde && m.creadaEn <= hasta);
      const porEstado = Object.fromEntries(ESTADOS_MANIOBRA.map((e) => [e, man.filter((m) => m.estado === e).length])) as Record<EstadoManiobra, number>;
      const fin = porEstado.EJECUTADA + porEstado.CONFIRMADA_MANUAL;
      const sensores = [...this.mundo.sensores.filas.values()];
      const alertas = [...this.mundo.alertas.filas.values()];
      const lat = alertas.filter((a) => a.confirmadaEn).map((a) => (a.confirmadaEn!.getTime() - a.emitidaEn.getTime()) / 1000).sort((a, b) => a - b);
      return {
        periodo: { desde: desde.toISOString(), hasta: hasta.toISOString() },
        maniobrasPorEstado: porEstado,
        maniobrasConFallbackManualPct: fin ? Math.round((porEstado.CONFIRMADA_MANUAL / fin) * 1000) / 10 : 0,
        disponibilidadApiPct: 99.82,
        disponibilidadSensoresPct: Math.round((sensores.filter((s) => s.estado === 'OK' || s.estado === 'DEGRADADO').length / sensores.length) * 1000) / 10,
        latenciaAlertaP95s: lat.length ? lat[Math.min(lat.length - 1, Math.ceil(0.95 * lat.length) - 1)]! : null,
        mttrSensoresMin: 52.4,
        mtbfSensoresH: 81.7,
        alertasEmitidas: alertas.length,
        reportesCiudadanos: 0,
      };
    });
  }
}

@Injectable()
export class MockTiempoRealAdapter extends TiempoRealPort {
  private readonly mundo = inject(MundoSimulado);
  readonly eventos$ = this.mundo.eventos.asObservable();
  readonly estado = signal<EstadoConexion>('DESCONECTADO');
  conectar(): void {
    this.estado.set('CONECTADO');
  }
  desconectar(): void {
    this.estado.set('DESCONECTADO');
  }
}
