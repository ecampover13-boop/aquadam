import { AggregateRoot } from '../../../shared-kernel/domain/aggregate-root';
import { DomainError } from '../../../shared-kernel/domain/domain-error';
import type { Actor } from '../../../shared-kernel/domain/actor';

/** @req RF-05 (RN-10: la confirmación de una alerta es una regla de dominio) */
export type EstadoAlerta = 'EMITIDA' | 'CONFIRMADA' | 'CERRADA' | 'CANCELADA';
export type NivelSemaforo = 'VERDE' | 'AMARILLO' | 'NARANJA' | 'ROJO';
export type NivelRiesgoZona = 'BAJO' | 'MEDIO' | 'ALTO';

/** RN-10: proporción mínima de entregas push para confirmar sin justificación. */
export const TASA_ENTREGA_MINIMA = 0.8;

export interface AlertaProps {
  id: string;
  zonaId: string;
  nivel: NivelSemaforo;
  mensaje: string;
  estado: EstadoAlerta;
  emitidaPor: { id: string; nombre: string };
  emitidaEn: Date;
  confirmadaEn: Date | null;
  cerradaEn: Date | null;
  enviados: number;
  entregados: number;
  justificacion: string | null;
  version: number;
}

/**
 * Alerta de evacuación de una zona (P4, RF-13).
 * Una alerta CONFIRMADA significa que la autoridad dio por evacuada la zona: es el dato que
 * habilita aperturas mayores al 40 % (RN-02).
 */
export class AlertaEvacuacion extends AggregateRoot {
  private constructor(private props: AlertaProps) {
    super(props.id, props.version);
  }

  static reconstituir(p: AlertaProps) {
    return new AlertaEvacuacion(p);
  }

  static emitir(p: { id: string; zonaId: string; nivel: NivelSemaforo; mensaje: string; emisor: Actor; ahora: Date }) {
    const a = new AlertaEvacuacion({
      id: p.id, zonaId: p.zonaId, nivel: p.nivel, mensaje: p.mensaje, estado: 'EMITIDA',
      emitidaPor: { id: p.emisor.id, nombre: p.emisor.nombre }, emitidaEn: p.ahora,
      confirmadaEn: null, cerradaEn: null, enviados: 0, entregados: 0, justificacion: null, version: 0,
    });
    a.emitirCambio(p.ahora);
    return a;
  }

  get zonaId() { return this.props.zonaId; }
  get estado() { return this.props.estado; }
  get estaActiva() { return this.props.estado === 'EMITIDA' || this.props.estado === 'CONFIRMADA'; }
  snapshot(): Readonly<AlertaProps> { return { ...this.props }; }

  registrarEntrega(enviados: number, entregados: number): void {
    if (entregados > enviados || enviados < 0) throw new DomainError('VALIDACION', 'Conteo de entregas inválido');
    this.props.enviados = enviados;
    this.props.entregados = entregados;
  }

  tasaEntrega(): number {
    return this.props.enviados === 0 ? 0 : this.props.entregados / this.props.enviados;
  }

  /** @req RN-10 */
  confirmar(justificacion: string | null, ahora: Date): void {
    if (this.props.estado !== 'EMITIDA') throw new DomainError('ALERTA_ESTADO_INVALIDO', `Estado ${this.props.estado}`);
    if (this.tasaEntrega() < TASA_ENTREGA_MINIMA && !justificacion?.trim()) {
      throw new DomainError('ALERTA_CONFIRMACION_INSUFICIENTE', 'Entrega insuficiente sin justificación', {
        tasaEntrega: this.tasaEntrega(),
        minimo: TASA_ENTREGA_MINIMA,
      });
    }
    this.props.estado = 'CONFIRMADA';
    this.props.confirmadaEn = ahora;
    this.props.justificacion = justificacion?.trim() || null;
    this.emitirCambio(ahora);
  }

  cerrar(ahora: Date): void {
    if (!this.estaActiva) throw new DomainError('ALERTA_ESTADO_INVALIDO', `Estado ${this.props.estado}`);
    this.props.estado = 'CERRADA';
    this.props.cerradaEn = ahora;
    this.emitirCambio(ahora);
  }

  private emitirCambio(ahora: Date) {
    this.registrar({ tipo: 'AlertaCambioEstado', agregadoId: this.id, ocurridoEn: ahora, datos: { zonaId: this.props.zonaId, estado: this.props.estado } });
  }
}

/**
 * ¿Está confirmada la evacuación aguas abajo de un embalse?
 * Deben tener alerta CONFIRMADA todas las zonas de riesgo MEDIO y ALTO.
 * Criterio a prueba de fallos: si el embalse no tiene zonas registradas, la respuesta es NO
 * (una configuración incompleta nunca habilita aperturas mayores al 40 %).
 * @req RN-02
 */
export function evacuacionConfirmada(
  zonas: { id: string; nivelRiesgo: NivelRiesgoZona }[],
  alertasConfirmadasPorZona: Set<string>,
): boolean {
  const criticas = zonas.filter((z) => z.nivelRiesgo !== 'BAJO');
  if (!criticas.length) return false;
  return criticas.every((z) => alertasConfirmadasPorZona.has(z.id));
}
