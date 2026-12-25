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
  /** RN-05: la simulación debe tener MENOS de estos minutos para poder autorizar (con 15 exactos ya está vencida). */
  VIGENCIA_SIMULACION_MIN: 15,
  /** REQ-C02 (D-1): tope de apertura sin evacuación en una emergencia declarada. */
  TOPE_APERTURA_EMERGENCIA_PCT: 80,
  /** REQ-C02 (D-3): paso máximo de una maniobra de emergencia (RN-04 relajada solo para ellas). */
  PASO_MAXIMO_EMERGENCIA_PCT: 80,
  /** REQ-C02 (D-2): una emergencia declarada caduca sola a los N minutos si nadie la levanta. */
  CADUCIDAD_EMERGENCIA_MIN: 60,
} as const;
