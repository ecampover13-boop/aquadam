/**
 * Parámetros de las reglas de negocio del proceso crítico (RF-06).
 * Son elementos de configuración controlados: cambiarlos exige RFC y nueva línea base.
 * @req RF-05 (RN-02, RN-04, RN-05: las reglas de negocio viven en el dominio)
 */
export const REGLAS_MANIOBRA = {
  /** RN-02 / REQ-C01: por encima de este porcentaje se exige evacuación confirmada. */
  LIMITE_APERTURA_SIN_EVACUACION_PCT: 40,
  /** RN-04: variación máxima de apertura en una sola maniobra. */
  PASO_MAXIMO_PCT: 20,
  /** RN-05: antigüedad máxima de la simulación para poder autorizar. */
  VIGENCIA_SIMULACION_MIN: 15,
} as const;
