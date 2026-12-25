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
  EmergenciaRepository,
  EvacuacionStatusPort,
  MfaPort,
  ManiobraRepository,
  SimulacionHidraulicaPort,
} from '../ports/out';
import type { Maniobra } from '../../domain/model/maniobra';
import type { Compuerta } from '../../domain/model/compuerta';

/** Dependencias de los casos de uso de gate-control (todas son puertos). */
export interface GateControlDeps {
  maniobras: ManiobraRepository;
  compuertas: CompuertaRepository;
  emergencias: EmergenciaRepository;
  /** RFC-001: verificación en dos pasos de las operaciones críticas. */
  mfa: MfaPort;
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

/** Contexto de seguridad de una maniobra existente: evacuación y, si es de emergencia, si su emergencia sigue vigente (REQ-C02). */
export async function contextoSeguridad(d: GateControlDeps, m: Maniobra, compuerta: Compuerta) {
  const ahora = d.clock.now();
  const evacuacionConfirmada = await d.evacuacion.confirmadaAguasAbajo(compuerta.embalseId);
  let emergenciaVigente = false;
  if (m.emergenciaId) {
    const e = await d.emergencias.porId(m.emergenciaId);
    emergenciaVigente = !!e && e.estaVigente(ahora);
  }
  return { evacuacionConfirmada, emergenciaVigente, ahora };
}

export function datosAuditoria(m: Maniobra): Record<string, unknown> {
  const s = m.snapshot();
  return {
    compuertaId: s.compuertaId,
    estado: s.estado,
    aperturaAnteriorPct: s.aperturaAnterior.valor,
    aperturaObjetivoPct: s.aperturaObjetivo.valor,
    modo: s.modo,
    emergenciaId: s.emergenciaId,
  };
}
