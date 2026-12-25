import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import type { AperturaPct } from '../model/apertura-pct';
import { REGLAS_MANIOBRA } from '../model/reglas';

/**
 * @req RN-02 @req REQ-C01
 * Invariante: aperturaObjetivo > 40 %  ⇒  evacuacionConfirmada.
 *
 * Se evalúa en TRES momentos (solicitar, autorizar, ejecutar) porque el estado de la evacuación
 * puede cambiar entre uno y otro (por ejemplo, una alerta cancelada). Verificar solo al solicitar
 * dejaría una ventana de tiempo (TOCTOU) en la que la invariante podría violarse.
 */
export function exigirEvacuacionSiSuperaLimite(objetivo: AperturaPct, evacuacionConfirmada: boolean): void {
  const limite = REGLAS_MANIOBRA.LIMITE_APERTURA_SIN_EVACUACION_PCT;
  if (objetivo.supera(limite) && !evacuacionConfirmada) {
    throw new DomainError(
      'APERTURA_EXCEDE_LIMITE_SIN_EVACUACION',
      `Objetivo ${objetivo.valor}% > ${limite}% sin evacuación confirmada`,
      { objetivoPct: objetivo.valor, limitePct: limite },
    );
  }
}

/** Lo que la regla revisada necesita saber de la maniobra y de su entorno (REQ-C01 + REQ-C02). */
export interface SeguridadApertura {
  evacuacionConfirmada: boolean;
  /** La maniobra se solicitó como maniobra de emergencia. */
  esEmergencia: boolean;
  /** La emergencia a la que pertenece sigue declarada y no caducó (se vuelve a consultar en cada verificación). */
  emergenciaVigente: boolean;
}

/**
 * @req RN-02 @req REQ-C01 @req REQ-C02
 * SEGURA revisada (modelo `SeguraE`, docs/05-modelo-formal/incidente-req-c02.md):
 * objetivo ≤ 40 %, o evacuación confirmada, o (maniobra de emergencia con la emergencia vigente y objetivo ≤ 80 %).
 * Se evalúa en los mismos tres momentos que la regla original.
 */
export function exigirAperturaSegura(objetivo: AperturaPct, s: SeguridadApertura): void {
  const limite = REGLAS_MANIOBRA.LIMITE_APERTURA_SIN_EVACUACION_PCT;
  if (!objetivo.supera(limite) || s.evacuacionConfirmada) return;
  if (!s.esEmergencia) {
    exigirEvacuacionSiSuperaLimite(objetivo, false);
    return;
  }
  if (!s.emergenciaVigente) {
    throw new DomainError('EMERGENCIA_NO_VIGENTE', 'La emergencia no está declarada o ya caducó', { objetivoPct: objetivo.valor });
  }
  const tope = REGLAS_MANIOBRA.TOPE_APERTURA_EMERGENCIA_PCT;
  if (objetivo.supera(tope)) {
    throw new DomainError('APERTURA_EXCEDE_TOPE_EMERGENCIA', `Objetivo ${objetivo.valor}% > ${tope}% aun en emergencia`, {
      objetivoPct: objetivo.valor,
      topePct: tope,
    });
  }
}
