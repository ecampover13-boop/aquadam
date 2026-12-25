import type {
  AuditTrailPort,
  ClockPort,
  EventBusPort,
  IdGeneratorPort,
  UnitOfWorkPort,
} from '../../../../shared-kernel/application/ports';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import type { DomainEvent } from '../../../../shared-kernel/domain/domain-event';
import type {
  CompuertaActuatorPort,
  CompuertaRepository,
  EvacuacionStatusPort,
  ManiobraRepository,
  SimulacionHidraulicaPort,
} from '../ports/out';
import type { Maniobra } from '../../domain/model/maniobra';
import type { Compuerta } from '../../domain/model/compuerta';

/** Dependencias de los casos de uso de gate-control (todas son puertos). */
export interface GateControlDeps {
  maniobras: ManiobraRepository;
  compuertas: CompuertaRepository;
  actuador: CompuertaActuatorPort;
  evacuacion: EvacuacionStatusPort;
  simulacion: SimulacionHidraulicaPort;
  uow: UnitOfWorkPort;
  audit: AuditTrailPort;
  bus: EventBusPort;
  clock: ClockPort;
  ids: IdGeneratorPort;
  config: { ackTimeoutSeg: number };
}

export async function cargarManiobra(d: GateControlDeps, id: string): Promise<Maniobra> {
  const m = await d.maniobras.porId(id);
  if (!m) throw new DomainError('NO_ENCONTRADO', `Maniobra ${id} no existe`, { maniobraId: id });
  return m;
}

export async function cargarCompuerta(d: GateControlDeps, id: string): Promise<Compuerta> {
  const c = await d.compuertas.porId(id);
  if (!c) throw new DomainError('NO_ENCONTRADO', `Compuerta ${id} no existe`, { compuertaId: id });
  return c;
}

/** Publica los eventos de los agregados DESPUÉS de confirmar la transacción. */
export async function publicar(d: GateControlDeps, ...agregados: { extraerEventos(): DomainEvent[] }[]) {
  await d.bus.publish(agregados.flatMap((a) => a.extraerEventos()));
}

export function datosAuditoria(m: Maniobra): Record<string, unknown> {
  const s = m.snapshot();
  return {
    compuertaId: s.compuertaId,
    estado: s.estado,
    aperturaAnteriorPct: s.aperturaAnterior.valor,
    aperturaObjetivoPct: s.aperturaObjetivo.valor,
    modo: s.modo,
  };
}
