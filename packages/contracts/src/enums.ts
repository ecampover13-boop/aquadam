/**
 * Vocabulario compartido. Los valores coinciden con los enums de la base de datos (schema.prisma)
 * y con los tipos del dominio. Cambiar un valor aquí es un cambio de configuración: requiere RFC.
 */

export const ROLES = ['VISITANTE', 'CIUDADANO', 'OPERADOR', 'INGENIERO', 'ADMIN'] as const;
export type RolCodigo = (typeof ROLES)[number];

export const ESTADOS_USUARIO = ['ACTIVO', 'BLOQUEADO', 'SUSPENDIDO'] as const;
export type EstadoUsuario = (typeof ESTADOS_USUARIO)[number];

export const NIVELES_SEMAFORO = ['VERDE', 'AMARILLO', 'NARANJA', 'ROJO'] as const;
export type NivelSemaforo = (typeof NIVELES_SEMAFORO)[number];

export const TIPOS_SENSOR = ['NIVEL', 'CAUDAL', 'PRECIPITACION', 'PIEZOMETRO', 'SISMICO'] as const;
export type TipoSensor = (typeof TIPOS_SENSOR)[number];

export const ESTADOS_SENSOR = ['OK', 'DEGRADADO', 'FALLA', 'MANTENIMIENTO'] as const;
export type EstadoSensor = (typeof ESTADOS_SENSOR)[number];

export const CALIDADES_LECTURA = ['VALIDA', 'SOSPECHOSA', 'DESCARTADA'] as const;
export type CalidadLectura = (typeof CALIDADES_LECTURA)[number];

export const ESTADOS_COMPUERTA = ['OPERATIVA', 'EN_MANIOBRA', 'FUERA_SERVICIO'] as const;
export type EstadoCompuerta = (typeof ESTADOS_COMPUERTA)[number];

/** Estados de la máquina de maniobras (RF-06). Deben coincidir con el modelo formal. */
export const ESTADOS_MANIOBRA = [
  'SOLICITADA',
  'SIMULADA',
  'AUTORIZADA',
  'EN_EJECUCION',
  'EJECUTADA',
  'REQUIERE_MANUAL',
  'CONFIRMADA_MANUAL',
  'RECHAZADA',
  'CANCELADA',
] as const;
export type EstadoManiobra = (typeof ESTADOS_MANIOBRA)[number];

export const MODOS_MANIOBRA = ['REMOTO', 'MANUAL_RESPALDO'] as const;
export type ModoManiobra = (typeof MODOS_MANIOBRA)[number];

/** Acciones que la API puede ofrecer sobre una maniobra según estado + permisos del actor. */
export const ACCIONES_MANIOBRA = [
  'SIMULAR',
  'AUTORIZAR',
  'EJECUTAR',
  'RECHAZAR',
  'CANCELAR',
  'CONFIRMAR_MANUAL',
] as const;
export type AccionManiobra = (typeof ACCIONES_MANIOBRA)[number];

export const NIVELES_RIESGO_ZONA = ['BAJO', 'MEDIO', 'ALTO'] as const;
export type NivelRiesgoZona = (typeof NIVELES_RIESGO_ZONA)[number];

export const ESTADOS_ALERTA = ['EMITIDA', 'CONFIRMADA', 'CERRADA', 'CANCELADA'] as const;
export type EstadoAlerta = (typeof ESTADOS_ALERTA)[number];

export const ESTADOS_REPORTE = ['RECIBIDO', 'VALIDADO', 'DESCARTADO'] as const;
export type EstadoReporte = (typeof ESTADOS_REPORTE)[number];

export const ESTADOS_PLAN = ['BORRADOR', 'VIGENTE', 'ACTIVADO', 'CERRADO'] as const;
export type EstadoPlan = (typeof ESTADOS_PLAN)[number];

/** Tipo de equipo de campo (RF-15). El tipo no restringe qué sensores lleva: solo orienta al asistente de registro. */
export const TIPOS_DISPOSITIVO = ['SENSOR', 'ESTACION', 'ACTUADOR', 'GENERICO'] as const;
export type TipoDispositivo = (typeof TIPOS_DISPOSITIVO)[number];

/** ACTIVO envía datos; REVOCADO ya no puede (definitivo: para volver a usar el equipo se registra uno nuevo). */
export const ESTADOS_DISPOSITIVO = ['ACTIVO', 'REVOCADO'] as const;
export type EstadoDispositivo = (typeof ESTADOS_DISPOSITIVO)[number];
