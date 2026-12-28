import { REGLAS_MANIOBRA } from '../model/reglas';

export type MotivoAperturaFisica = 'SOBRE_LIMITE_SIN_EVACUACION' | 'PASO_MAYOR_AL_MAXIMO';

/**
 * @req RN-02 @req RN-04 @req H-04
 * La confirmación manual registra un HECHO físico y no se rechaza (la realidad manda, decisión de diseño H-04), pero
 * si ese hecho viola lo que RN-02 o RN-04 habrían impedido, hay que AVISAR: es el control compensatorio de H-04.
 * - Sobre el límite: apertura verificada > 40 % sin evacuación confirmada (> 80 % si la maniobra es de emergencia).
 * - Paso: diferencia con la apertura previa > 20 puntos (> 80 si es de emergencia).
 */
export function motivosAperturaFisicaFueraDeRegla(i: {
  anteriorPct: number;
  verificadaPct: number;
  evacuacionConfirmada: boolean;
  esEmergencia: boolean;
}): MotivoAperturaFisica[] {
  const motivos: MotivoAperturaFisica[] = [];
  const limite = i.esEmergencia ? REGLAS_MANIOBRA.TOPE_APERTURA_EMERGENCIA_PCT : REGLAS_MANIOBRA.LIMITE_APERTURA_SIN_EVACUACION_PCT;
  if (i.verificadaPct > limite && !i.evacuacionConfirmada) motivos.push('SOBRE_LIMITE_SIN_EVACUACION');
  const paso = i.esEmergencia ? REGLAS_MANIOBRA.PASO_MAXIMO_EMERGENCIA_PCT : REGLAS_MANIOBRA.PASO_MAXIMO_PCT;
  if (Math.abs(i.verificadaPct - i.anteriorPct) > paso) motivos.push('PASO_MAYOR_AL_MAXIMO');
  return motivos;
}
