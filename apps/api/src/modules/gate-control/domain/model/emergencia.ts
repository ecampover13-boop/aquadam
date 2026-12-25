import { AggregateRoot } from '../../../../shared-kernel/domain/aggregate-root';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import type { Persona } from './maniobra';
import { REGLAS_MANIOBRA } from './reglas';

export interface EmergenciaProps {
  id: string;
  embalseId: string;
  justificacion: string;
  declaradaPor: Persona;
  declaradaEn: Date;
  caducaEn: Date;
  levantadaPor: Persona | null;
  levantadaEn: Date | null;
  motivoLevantamiento: string | null;
  version: number;
}

/**
 * @req REQ-C02
 * Emergencia estructural declarada sobre un embalse. Habilita (no ordena) maniobras de emergencia:
 * cada maniobra sigue exigiendo simulación vigente (RN-05) y un segundo ingeniero (RN-06).
 * Caduca sola (D-2) y puede levantarse antes. No se reactiva: una nueva emergencia es una nueva declaración auditada.
 */
export class EmergenciaEstructural extends AggregateRoot {
  private props: EmergenciaProps;

  private constructor(props: EmergenciaProps) {
    super(props.id, props.version);
    this.props = props;
  }

  static reconstituir(props: EmergenciaProps): EmergenciaEstructural {
    return new EmergenciaEstructural(props);
  }

  static declarar(input: { id: string; embalseId: string; justificacion: string; declarante: Actor; ahora: Date }): EmergenciaEstructural {
    const justificacion = input.justificacion.trim();
    if (justificacion.length < 20) {
      throw new DomainError('VALIDACION', 'La justificación de una emergencia debe tener al menos 20 caracteres', { campo: 'justificacion' });
    }
    return new EmergenciaEstructural({
      id: input.id,
      embalseId: input.embalseId,
      justificacion,
      declaradaPor: { id: input.declarante.id, nombre: input.declarante.nombre },
      declaradaEn: input.ahora,
      caducaEn: new Date(input.ahora.getTime() + REGLAS_MANIOBRA.CADUCIDAD_EMERGENCIA_MIN * 60_000),
      levantadaPor: null,
      levantadaEn: null,
      motivoLevantamiento: null,
      version: 0,
    });
  }

  get embalseId() { return this.props.embalseId; }
  get caducaEn() { return this.props.caducaEn; }

  /** Vigente = no levantada y sin caducar (la caducidad usa `<`, como RN-05: en el instante exacto ya venció). */
  estaVigente(ahora: Date): boolean {
    return this.props.levantadaEn === null && ahora.getTime() < this.props.caducaEn.getTime();
  }

  levantar(actor: Actor, motivo: string, ahora: Date): void {
    if (this.props.levantadaEn !== null) {
      throw new DomainError('TRANSICION_INVALIDA', 'La emergencia ya fue levantada', { emergenciaId: this.id });
    }
    this.props.levantadaPor = { id: actor.id, nombre: actor.nombre };
    this.props.levantadaEn = ahora;
    this.props.motivoLevantamiento = motivo;
  }

  snapshot(): Readonly<EmergenciaProps> {
    return { ...this.props };
  }
}
