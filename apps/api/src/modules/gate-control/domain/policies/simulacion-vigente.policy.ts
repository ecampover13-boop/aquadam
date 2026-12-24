import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import { REGLAS_MANIOBRA } from '../model/reglas';

/**
 * @req RN-05
 * Para autorizar debe existir una simulación con MENOS de VIGENCIA_SIMULACION_MIN minutos (catálogo, RN-05):
 * con exactamente 15 minutos ya está vencida. Antes del hallazgo H-01 de la Fase 4 se aceptaba el minuto 15 exacto.
 */
export function exigirSimulacionVigente(simuladaEn: Date | null, ahora: Date): void {
  const vigenciaMs = REGLAS_MANIOBRA.VIGENCIA_SIMULACION_MIN * 60_000;
  if (!simuladaEn || ahora.getTime() - simuladaEn.getTime() >= vigenciaMs) {
    throw new DomainError('SIMULACION_REQUERIDA', 'Simulación ausente o vencida', {
      simuladaEn: simuladaEn?.toISOString() ?? null,
      vigenciaMin: REGLAS_MANIOBRA.VIGENCIA_SIMULACION_MIN,
    });
  }
}
