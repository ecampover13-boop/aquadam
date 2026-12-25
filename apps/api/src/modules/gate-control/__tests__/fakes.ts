import { DomainError } from '../../../shared-kernel/domain/domain-error';
import type { Actor } from '../../../shared-kernel/domain/actor';
import {
  AuditoriaEnMemoria,
  BusEnMemoria,
  IdsSecuenciales,
  RelojFijo,
  UoWEnMemoria,
  actor,
  type Transaccional,
} from '../../../shared-kernel/__tests__/fakes';
import { PERMISOS_POR_ROL } from '../../../../../../packages/contracts/src/permisos';
import { AperturaPct } from '../domain/model/apertura-pct';
import { Compuerta, type CompuertaProps } from '../domain/model/compuerta';
import { EmergenciaEstructural, type EmergenciaProps } from '../domain/model/emergencia';
import { Maniobra, type ManiobraProps } from '../domain/model/maniobra';
import { ESTADOS_ACTIVOS } from '../domain/model/maniobra-estado';
import type {
  CompuertaActuatorPort,
  CompuertaRepository,
  CompuertaVista,
  EmergenciaRepository,
  EvacuacionStatusPort,
  FiltroManiobrasVista,
  MfaPort,
  ManiobraRepository,
  ManiobraVista,
  SimulacionHidraulicaPort,
} from '../application/ports/out';
import type { GateControlDeps } from '../application/use-cases/deps';

/** Repositorio en memoria que guarda SNAPSHOTS (no referencias) y aplica bloqueo optimista como el real. */
export class ManiobrasEnMemoria implements ManiobraRepository, Transaccional {
  filas = new Map<string, { props: ManiobraProps; version: number }>();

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
    const f = [...this.filas.values()].find(
      (x) => x.props.compuertaId === compuertaId && ESTADOS_ACTIVOS.includes(x.props.estado),
    );
    return f ? this.hidratar(f) : null;
  }
  async enEjecucionIniciadasAntesDe(limite: Date) {
    return [...this.filas.values()]
      .filter((x) => x.props.estado === 'EN_EJECUCION' && x.props.ejecucionIniciadaEn! <= limite)
      .map((f) => this.hidratar(f));
  }
  async guardar(m: Maniobra) {
    const actual = this.filas.get(m.id);
    if (actual && actual.version !== m.version) {
      throw new DomainError('CONFLICTO_CONCURRENCIA', 'versión desactualizada');
    }
    // RN-03 (equivalente al índice único parcial)
    const otraActiva = [...this.filas.values()].find(
      (x) => x.props.id !== m.id && x.props.compuertaId === m.compuertaId && ESTADOS_ACTIVOS.includes(x.props.estado),
    );
    if (m.estaActiva && otraActiva) throw new DomainError('CONFLICTO_CONCURRENCIA', 'índice parcial');
    this.filas.set(m.id, { props: { ...m.snapshot() }, version: (actual?.version ?? -1) + 1 });
    if (actual) m.versionPersistida();
  }
  async listar(f: FiltroManiobrasVista) {
    const items: ManiobraVista[] = [...this.filas.values()]
      .map((x) => x.props)
      .filter((p) => (!f.id || p.id === f.id) && (!f.compuertaId || p.compuertaId === f.compuertaId))
      .map((p) => ({
        id: p.id,
        compuertaId: p.compuertaId,
        compuertaCodigo: 'TEST',
        aperturaAnteriorPct: p.aperturaAnterior.valor,
        aperturaObjetivoPct: p.aperturaObjetivo.valor,
        estado: p.estado,
        modo: p.modo,
        justificacion: p.justificacion,
        solicitadaPor: p.solicitadaPor,
        autorizadaPor: p.autorizadaPor,
        caudalSimuladoM3s: p.caudalSimuladoM3s,
        simuladaEn: p.simuladaEn,
        motivo: p.motivo,
        creadaEn: p.creadaEn,
        actualizadaEn: p.actualizadaEn,
        version: 0,
      }));
    return { items, total: items.length };
  }
  tomarFoto() {
    return new Map([...this.filas].map(([k, v]) => [k, { props: { ...v.props }, version: v.version }]));
  }
  restaurar(foto: unknown) {
    this.filas = foto as typeof this.filas;
  }
}

export class CompuertasEnMemoria implements CompuertaRepository, Transaccional {
  filas = new Map<string, CompuertaProps>();

  agregar(p: Partial<CompuertaProps> & { id: string; aperturaPct?: number }) {
    this.filas.set(p.id, {
      codigo: 'RC-CA1',
      embalseId: 'emb-1',
      estado: 'OPERATIVA',
      anchoM: 12,
      alturaMaxM: 8,
      cotaUmbralM: 100,
      coefDescarga: 0.61,
      version: 0,
      ...p,
      apertura: AperturaPct.de(p.aperturaPct ?? 0),
    } as CompuertaProps);
  }
  async porId(id: string) {
    const p = this.filas.get(id);
    return p ? Compuerta.reconstituir({ ...p }) : null;
  }
  async guardar(c: Compuerta) {
    const actual = this.filas.get(c.id);
    if (actual && actual.version !== c.version) throw new DomainError('CONFLICTO_CONCURRENCIA', 'versión');
    this.filas.set(c.id, { ...c.snapshot(), version: (actual?.version ?? -1) + 1 });
    if (actual) c.versionPersistida();
  }
  async listar(): Promise<CompuertaVista[]> {
    return [];
  }
  apertura(id: string) {
    return this.filas.get(id)!.apertura.valor;
  }
  tomarFoto() {
    return new Map([...this.filas].map(([k, v]) => [k, { ...v }]));
  }
  restaurar(foto: unknown) {
    this.filas = foto as typeof this.filas;
  }
}

/** REQ-C02: emergencias en memoria (guarda snapshots, con bloqueo optimista como el real). */
export class EmergenciasEnMemoria implements EmergenciaRepository, Transaccional {
  filas = new Map<string, { props: EmergenciaProps; version: number }>();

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
  tomarFoto() {
    return new Map([...this.filas].map(([k, v]) => [k, { props: { ...v.props }, version: v.version }]));
  }
  restaurar(foto: unknown) {
    this.filas = foto as typeof this.filas;
  }
}

/** RFC-001: por defecto el actor ya verificó su segundo factor; las pruebas de MFA lo cambian. */
export class MfaFalso implements MfaPort {
  verificados = new Set<string>();
  porDefecto = true;
  llamadas = 0;
  async exigirVerificado(actor: Actor) {
    this.llamadas += 1;
    if (!this.porDefecto && !this.verificados.has(actor.id)) throw new DomainError('MFA_NO_VERIFICADA', 'sin verificación reciente');
  }
}

export class ActuadorFalso implements CompuertaActuatorPort {
  ordenes: { maniobraId: string; aperturaPct: number }[] = [];
  falla = false;
  async enviarOrden(o: { maniobraId: string; aperturaPct: number }) {
    if (this.falla) throw new Error('ECONNREFUSED actuador');
    this.ordenes.push(o);
  }
}

export class EvacuacionFalsa implements EvacuacionStatusPort {
  confirmada = false;
  async confirmadaAguasAbajo() {
    return this.confirmada;
  }
}

export class SimulacionFalsa implements SimulacionHidraulicaPort {
  async simular(_c: Compuerta, aperturaPct: number) {
    return { caudalM3s: aperturaPct * 10 };
  }
}

const permisos = (rol: keyof typeof PERMISOS_POR_ROL) => [...PERMISOS_POR_ROL[rol]];
export const ING_A = actor('ing-a', 'INGENIERO', permisos('INGENIERO'), 'Ing. A');
export const ING_B = actor('ing-b', 'INGENIERO', permisos('INGENIERO'), 'Ing. B');
export const OPERADOR = actor('op-1', 'OPERADOR', permisos('OPERADOR'), 'Operador');
export const ADMIN = actor('adm-1', 'ADMIN', permisos('ADMIN'), 'Admin');
export const CIUDADANO = actor('ciu-1', 'CIUDADANO', permisos('CIUDADANO'), 'Ciudadano');
export const ACTUADOR = actor('dispositivo', 'SISTEMA', ['MANIOBRA_ACK']);

export function escenario(aperturaInicial = 30) {
  const maniobras = new ManiobrasEnMemoria();
  const compuertas = new CompuertasEnMemoria();
  const emergencias = new EmergenciasEnMemoria();
  const audit = new AuditoriaEnMemoria();
  const uow = new UoWEnMemoria();
  uow.registrar(maniobras, compuertas, emergencias, audit);
  compuertas.agregar({ id: 'cmp-1', aperturaPct: aperturaInicial });
  const deps: GateControlDeps = {
    maniobras,
    compuertas,
    emergencias,
    mfa: new MfaFalso(),
    actuador: new ActuadorFalso(),
    evacuacion: new EvacuacionFalsa(),
    simulacion: new SimulacionFalsa(),
    uow,
    audit,
    bus: new BusEnMemoria(),
    clock: new RelojFijo(),
    ids: new IdsSecuenciales(),
    config: { ackTimeoutSeg: 30 },
  };
  return {
    deps,
    maniobras,
    compuertas,
    emergencias,
    audit,
    uow,
    actuador: deps.actuador as ActuadorFalso,
    evacuacion: deps.evacuacion as EvacuacionFalsa,
    mfa: deps.mfa as MfaFalso,
    reloj: deps.clock as RelojFijo,
    bus: deps.bus as BusEnMemoria,
  };
}
