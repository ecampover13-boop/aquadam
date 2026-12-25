/**
 * Repositorios EN MEMORIA que implementan los puertos de salida del BACKEND.
 * Con ellos, la web en modo demo ejecuta los mismos casos de uso y el mismo dominio que la API.
 * Guardan snapshots (no referencias) y aplican bloqueo optimista, igual que los adaptadores Prisma.
 */
import { DomainError } from '@kernel/domain/domain-error';
import type { AuditTrailPort, RegistroAuditoria, UnitOfWorkPort } from '@kernel/application/ports';
import { Maniobra, type ManiobraProps } from '@dominio/gate-control/domain/model/maniobra';
import { EmergenciaEstructural, type EmergenciaProps } from '@dominio/gate-control/domain/model/emergencia';
import { Compuerta, type CompuertaProps } from '@dominio/gate-control/domain/model/compuerta';
import { ESTADOS_ACTIVOS } from '@dominio/gate-control/domain/model/maniobra-estado';
import type {
  CompuertaRepository,
  CompuertaVista,
  EmergenciaRepository,
  FiltroManiobrasVista,
  ManiobraRepository,
  ManiobraVista,
} from '@dominio/gate-control/application/ports/out';
import type {
  EmbalseRepository,
  EmbalseVista,
  LecturaRepository,
  SensorRepository,
  SensorVista,
} from '@dominio/hydrology/application/ports/out';
import type { CalidadLectura, EstadoSensor, Umbral } from '@dominio/hydrology/domain/hidrologia';
import { AlertaEvacuacion, type AlertaProps } from '@dominio/risk-alerting/domain/alerta-evacuacion';
import type { AlertaRepository, ZonaRepository, ZonaVista } from '@dominio/risk-alerting/application/ports/out';
import { Usuario, type UsuarioProps, type RolCodigo } from '@dominio/identity-access/domain/usuario';
import type { UsuarioRepository } from '@dominio/identity-access/application/ports/out';
import { HASH_GENESIS, contenidoAHashear, type EntradaAuditoria } from '@dominio/audit/domain/cadena-auditoria';
import { sha256 } from './sha256';

export interface Transaccional {
  tomarFoto(): unknown;
  restaurar(foto: unknown): void;
}

/** Transacción en memoria con rollback real (todos los participantes vuelven a su foto si algo falla). */
export class UoWMemoria implements UnitOfWorkPort {
  private readonly participantes: Transaccional[] = [];
  private profundidad = 0;
  registrar(...p: Transaccional[]) {
    this.participantes.push(...p);
  }
  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.profundidad > 0) return fn();
    const fotos = this.participantes.map((p) => p.tomarFoto());
    this.profundidad++;
    try {
      return await fn();
    } catch (e) {
      this.participantes.forEach((p, i) => p.restaurar(fotos[i]));
      throw e;
    } finally {
      this.profundidad--;
    }
  }
}

abstract class TablaMemoria<T> implements Transaccional {
  filas = new Map<string, T>();
  tomarFoto() {
    return new Map(this.filas);
  }
  restaurar(f: unknown) {
    this.filas = f as Map<string, T>;
  }
}

// ── gate-control ─────────────────────────────────────────────
export class CompuertasMemoria extends TablaMemoria<CompuertaProps & { tipo: string }> implements CompuertaRepository {
  constructor(private readonly nombreEmbalse: (id: string) => string, private readonly maniobraActiva: (id: string) => string | null) {
    super();
  }
  async porId(id: string) {
    const p = this.filas.get(id);
    return p ? Compuerta.reconstituir({ ...p }) : null;
  }
  async guardar(c: Compuerta) {
    const actual = this.filas.get(c.id);
    if (!actual || actual.version !== c.version) throw new DomainError('CONFLICTO_CONCURRENCIA', 'versión');
    this.filas.set(c.id, { ...c.snapshot(), tipo: actual.tipo, version: actual.version + 1 });
    c.versionPersistida();
  }
  async listar(embalseId?: string): Promise<CompuertaVista[]> {
    return [...this.filas.values()]
      .filter((c) => !embalseId || c.embalseId === embalseId)
      .sort((a, b) => a.codigo.localeCompare(b.codigo))
      .map((c) => ({
        id: c.id, codigo: c.codigo, embalseId: c.embalseId, embalseNombre: this.nombreEmbalse(c.embalseId), tipo: c.tipo,
        aperturaPct: c.apertura.valor, estado: c.estado, anchoM: c.anchoM, alturaMaxM: c.alturaMaxM, cotaUmbralM: c.cotaUmbralM, coefDescarga: c.coefDescarga,
        maniobraActivaId: this.maniobraActiva(c.id), version: c.version,
      }));
  }
}

/** REQ-C02: emergencias estructurales del modo demo. */
export class EmergenciasMemoria extends TablaMemoria<{ props: EmergenciaProps; version: number }> implements EmergenciaRepository {
  private hidratar(f: { props: EmergenciaProps; version: number }) {
    return EmergenciaEstructural.reconstituir({ ...f.props, version: f.version });
  }
  async porId(id: string) {
    const f = this.filas.get(id);
    return f ? this.hidratar(f) : null;
  }
  async vigenteDelEmbalse(embalseId: string, ahora: Date) {
    const f = [...this.filas.values()].find((x) => x.props.embalseId === embalseId && x.props.levantadaEn === null && x.props.caducaEn > ahora);
    return f ? this.hidratar(f) : null;
  }
  async guardar(e: EmergenciaEstructural) {
    const actual = this.filas.get(e.id);
    if (actual && actual.version !== e.version) throw new DomainError('CONFLICTO_CONCURRENCIA', 'versión desactualizada');
    this.filas.set(e.id, { props: { ...e.snapshot() }, version: (actual?.version ?? -1) + 1 });
    if (actual) e.versionPersistida();
  }
}

export class ManiobrasMemoria extends TablaMemoria<{ props: ManiobraProps; version: number }> implements ManiobraRepository {
  constructor(private readonly codigoCompuerta: (id: string) => string, private readonly embalseDe: (compuertaId: string) => string) {
    super();
  }
  private hidratar(f: { props: ManiobraProps; version: number }) {
    return Maniobra.reconstituir({ ...f.props, version: f.version });
  }
  async porId(id: string) {
    const f = this.filas.get(id);
    return f ? this.hidratar(f) : null;
  }
  async porIdempotencyKey(k: string) {
    const f = [...this.filas.values()].find((x) => x.props.idempotencyKey === k);
    return f ? this.hidratar(f) : null;
  }
  async activaDeCompuerta(compuertaId: string) {
    const f = [...this.filas.values()].find((x) => x.props.compuertaId === compuertaId && ESTADOS_ACTIVOS.includes(x.props.estado));
    return f ? this.hidratar(f) : null;
  }
  activaId(compuertaId: string): string | null {
    return [...this.filas.values()].find((x) => x.props.compuertaId === compuertaId && ESTADOS_ACTIVOS.includes(x.props.estado))?.props.id ?? null;
  }
  async enEjecucionIniciadasAntesDe(limite: Date) {
    return [...this.filas.values()]
      .filter((x) => x.props.estado === 'EN_EJECUCION' && x.props.ejecucionIniciadaEn! <= limite)
      .map((f) => this.hidratar(f));
  }
  async guardar(m: Maniobra) {
    const actual = this.filas.get(m.id);
    if (actual && actual.version !== m.version) throw new DomainError('CONFLICTO_CONCURRENCIA', 'versión');
    this.filas.set(m.id, { props: { ...m.snapshot() }, version: (actual?.version ?? -1) + 1 });
    if (actual) m.versionPersistida();
  }
  async listar(f: FiltroManiobrasVista) {
    const todas = [...this.filas.values()]
      .map((x) => ({ p: x.props, v: x.version }))
      .filter(({ p }) =>
        (!f.id || p.id === f.id) &&
        (!f.compuertaId || p.compuertaId === f.compuertaId) &&
        (!f.embalseId || this.embalseDe(p.compuertaId) === f.embalseId) &&
        (!f.estado || p.estado === f.estado) &&
        (!f.desde || p.creadaEn >= f.desde) &&
        (!f.hasta || p.creadaEn <= f.hasta),
      )
      .sort((a, b) => b.p.creadaEn.getTime() - a.p.creadaEn.getTime());
    const items: ManiobraVista[] = todas.slice((f.pagina - 1) * f.tamano, f.pagina * f.tamano).map(({ p, v }) => ({
      id: p.id, compuertaId: p.compuertaId, compuertaCodigo: this.codigoCompuerta(p.compuertaId),
      aperturaAnteriorPct: p.aperturaAnterior.valor, aperturaObjetivoPct: p.aperturaObjetivo.valor, estado: p.estado, modo: p.modo,
      justificacion: p.justificacion, solicitadaPor: p.solicitadaPor, autorizadaPor: p.autorizadaPor,
      caudalSimuladoM3s: p.caudalSimuladoM3s, simuladaEn: p.simuladaEn, motivo: p.motivo, creadaEn: p.creadaEn,
      actualizadaEn: p.actualizadaEn, version: v,
    }));
    return { items, total: todas.length };
  }
}

// ── hydrology ────────────────────────────────────────────────
export class EmbalsesMemoria implements EmbalseRepository {
  constructor(public readonly lista: EmbalseVista[], public readonly umbrales: Map<string, Umbral[]>) {}
  async listar() { return this.lista; }
  async porId(id: string) { return this.lista.find((e) => e.id === id) ?? null; }
  async umbralesVigentes(embalseId: string) { return this.umbrales.get(embalseId) ?? []; }
}

export class SensoresMemoria extends TablaMemoria<SensorVista> implements SensorRepository {
  async porCodigo(codigo: string) { return [...this.filas.values()].find((s) => s.codigo === codigo) ?? null; }
  async porId(id: string) { return this.filas.get(id) ?? null; }
  async deEmbalse(embalseId: string) { return [...this.filas.values()].filter((s) => s.embalseId === embalseId); }
  async todos() { return [...this.filas.values()]; }
  async registrarHeartbeat(id: string, ts: Date, valor: number) {
    const s = this.filas.get(id);
    if (s) this.filas.set(id, { ...s, ultimoHeartbeat: ts, ultimoValor: valor });
  }
  async cambiarEstado(id: string, estado: EstadoSensor) {
    const s = this.filas.get(id);
    if (s) this.filas.set(id, { ...s, estado });
  }
}

interface FilaLectura { sensorId: string; ts: Date; valor: number; calidad: CalidadLectura }

export class LecturasMemoria implements LecturaRepository, Transaccional {
  porSensor = new Map<string, FilaLectura[]>();
  tomarFoto() { return null; } // histórico de solo inserción: no participa del rollback
  restaurar() {}
  async insertarLote(l: FilaLectura[]) {
    for (const f of l) {
      const arr = this.porSensor.get(f.sensorId) ?? [];
      arr.push(f);
      if (arr.length > 3000) arr.splice(0, arr.length - 3000);
      this.porSensor.set(f.sensorId, arr);
    }
    return l.length;
  }
  async ultimas(sensorIds: string[], desde: Date) {
    return sensorIds.flatMap((id) => (this.porSensor.get(id) ?? []).filter((l) => l.ts >= desde));
  }
  async serie(sensorId: string, desde: Date, hasta: Date, agregacion: 'RAW' | '5M' | '1H') {
    const crudas = (this.porSensor.get(sensorId) ?? []).filter((l) => l.ts >= desde && l.ts <= hasta);
    if (agregacion === 'RAW') return crudas.map(({ ts, valor, calidad }) => ({ ts, valor, calidad }));
    const paso = agregacion === '5M' ? 300_000 : 3_600_000;
    const cubos = new Map<number, { suma: number; n: number; sosp: boolean }>();
    for (const l of crudas) {
      if (l.calidad === 'DESCARTADA') continue;
      const k = Math.floor(l.ts.getTime() / paso) * paso;
      const c = cubos.get(k) ?? { suma: 0, n: 0, sosp: false };
      c.suma += l.valor; c.n++; c.sosp ||= l.calidad === 'SOSPECHOSA';
      cubos.set(k, c);
    }
    return [...cubos.entries()].sort((a, b) => a[0] - b[0]).map(([k, c]) => ({
      ts: new Date(k), valor: c.suma / c.n, calidad: (c.sosp ? 'SOSPECHOSA' : 'VALIDA') as CalidadLectura,
    }));
  }
}

// ── risk-alerting ────────────────────────────────────────────
export class ZonasMemoria implements ZonaRepository {
  constructor(public readonly lista: ZonaVista[]) {}
  async deEmbalse(embalseId: string) { return this.lista.filter((z) => z.embalseId === embalseId); }
  async todas() { return this.lista; }
  async porId(id: string) { return this.lista.find((z) => z.id === id) ?? null; }
}

export class AlertasMemoria extends TablaMemoria<AlertaProps> implements AlertaRepository {
  constructor(private readonly suscritos: Map<string, number>) { super(); }
  async porId(id: string) { const p = this.filas.get(id); return p ? AlertaEvacuacion.reconstituir({ ...p }) : null; }
  async activaDeZona(zonaId: string) {
    const p = [...this.filas.values()].find((a) => a.zonaId === zonaId && (a.estado === 'EMITIDA' || a.estado === 'CONFIRMADA'));
    return p ? AlertaEvacuacion.reconstituir({ ...p }) : null;
  }
  async zonasConAlertaConfirmada(zonaIds: string[]) {
    return new Set([...this.filas.values()].filter((a) => a.estado === 'CONFIRMADA' && zonaIds.includes(a.zonaId)).map((a) => a.zonaId));
  }
  async guardar(a: AlertaEvacuacion) {
    const actual = this.filas.get(a.id);
    if (actual && actual.version !== a.version) throw new DomainError('CONFLICTO_CONCURRENCIA', 'versión');
    this.filas.set(a.id, { ...a.snapshot(), version: (actual?.version ?? -1) + 1 });
    if (actual) a.versionPersistida();
  }
  async listar(f: { estado?: string }) {
    return [...this.filas.values()]
      .filter((a) => !f.estado || (f.estado === 'ACTIVAS' ? a.estado === 'EMITIDA' || a.estado === 'CONFIRMADA' : a.estado === f.estado))
      .sort((a, b) => b.emitidaEn.getTime() - a.emitidaEn.getTime())
      .map((p) => AlertaEvacuacion.reconstituir({ ...p }));
  }
  async suscritosPorZona() { return this.suscritos; }
}

// ── identity-access ──────────────────────────────────────────
export class UsuariosMemoria extends TablaMemoria<UsuarioProps> implements UsuarioRepository {
  async porId(id: string) { const p = this.filas.get(id); return p ? Usuario.reconstituir({ ...p }) : null; }
  async porEmail(email: string) {
    const p = [...this.filas.values()].find((u) => u.email === email.toLowerCase());
    return p ? Usuario.reconstituir({ ...p }) : null;
  }
  async guardar(u: Usuario) {
    const actual = this.filas.get(u.id);
    if (actual && actual.version !== u.version) throw new DomainError('CONFLICTO_CONCURRENCIA', 'versión');
    this.filas.set(u.id, { ...u.snapshot(), version: (actual?.version ?? -1) + 1 });
    if (actual) u.versionPersistida();
  }
  async listar(f: { texto?: string; rol?: RolCodigo; estado?: string; pagina: number; tamano: number }) {
    const t = f.texto?.toLowerCase();
    const todos = [...this.filas.values()]
      .filter((u) => (!t || u.nombre.toLowerCase().includes(t) || u.email.includes(t)) && (!f.rol || u.rol === f.rol) && (!f.estado || u.estado === f.estado))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
    return { total: todos.length, items: todos.slice((f.pagina - 1) * f.tamano, f.pagina * f.tamano).map((p) => Usuario.reconstituir({ ...p })) };
  }
}

// ── audit ────────────────────────────────────────────────────
export class AuditoriaMemoria implements AuditTrailPort, Transaccional {
  entradas: (EntradaAuditoria & { id: string; ip: string | null })[] = [];
  tomarFoto() { return [...this.entradas]; }
  restaurar(f: unknown) { this.entradas = f as typeof this.entradas; }

  async registrar(r: RegistroAuditoria) {
    const previo = this.entradas.at(-1)?.hash ?? HASH_GENESIS;
    const base = {
      ts: new Date(), actorId: r.actor.rol === 'SISTEMA' ? null : r.actor.id, actorNombre: r.actor.nombre, actorRol: r.actor.rol,
      accion: r.accion, entidad: r.entidad, entidadId: r.entidadId, resultado: r.resultado, detalle: r.detalle ?? {}, hashPrevio: previo,
    };
    this.entradas.push({ ...base, id: crypto.randomUUID(), secuencia: this.entradas.length + 1, ip: '127.0.0.1', hash: sha256(contenidoAHashear(base)) });
  }
}
