/**
 * Catálogo de errores (RF-09). El dominio lanza errores con estos códigos;
 * la API responde { codigo, mensaje, traceId } y los clientes muestran el mensaje.
 * Los mensajes explican qué pasó y qué hacer, sin exponer detalles internos.
 */
export const MENSAJES_ERROR = {
  // Validación y genéricos
  VALIDACION: { http: 400, mensaje: 'Algunos datos no son válidos. Revise los campos marcados.' },
  NO_AUTENTICADO: { http: 401, mensaje: 'Su sesión no es válida o expiró. Inicie sesión de nuevo.' },
  PERMISO_DENEGADO: { http: 403, mensaje: 'Su rol no tiene permiso para esta operación.' },
  NO_ENCONTRADO: { http: 404, mensaje: 'El recurso solicitado no existe.' },
  CONFLICTO_CONCURRENCIA: {
    http: 409,
    mensaje: 'Otro usuario modificó este registro. Recargue los datos e intente de nuevo.',
  },
  DEMASIADAS_SOLICITUDES: { http: 429, mensaje: 'Demasiadas solicitudes seguidas. Espere un momento e intente de nuevo.' },
  ERROR_INTERNO: { http: 500, mensaje: 'Ocurrió un error interno. Use el código de rastreo al reportarlo.' },
  SERVICIO_EXTERNO_NO_DISPONIBLE: {
    http: 503,
    mensaje: 'Un servicio externo no responde. Se muestran los últimos datos disponibles.',
  },

  // Identidad (RF-01, RF-03, RN-11, RN-12)
  CREDENCIALES_INVALIDAS: { http: 401, mensaje: 'Correo o contraseña incorrectos.' },
  CUENTA_BLOQUEADA: {
    http: 423,
    mensaje: 'La cuenta está bloqueada temporalmente por intentos fallidos. Espere 15 minutos o contacte al administrador.',
  },
  CUENTA_SUSPENDIDA: { http: 403, mensaje: 'La cuenta está suspendida. Contacte al administrador.' },
  EMAIL_YA_REGISTRADO: { http: 409, mensaje: 'Ya existe un usuario con ese correo.' },
  AUTOGESTION_NO_PERMITIDA: { http: 403, mensaje: 'No puede cambiar su propio rol ni su propio estado.' },

  // MFA (RFC-001)
  MFA_REQUERIDO: {
    http: 403,
    mensaje: 'Esta operación crítica exige verificación en dos pasos y su cuenta aún no la tiene activa. Actívela en Seguridad de la cuenta.',
  },
  MFA_NO_VERIFICADA: {
    http: 403,
    mensaje: 'Esta operación crítica exige un código de verificación reciente. Ingrese el código de su aplicación autenticadora.',
  },
  MFA_CODIGO_INVALIDO: { http: 422, mensaje: 'El código de verificación no es válido o ya se usó. Espere al código siguiente.' },
  MFA_BLOQUEADO: { http: 429, mensaje: 'Demasiados códigos incorrectos. La verificación en dos pasos está bloqueada unos minutos.' },
  MFA_YA_ACTIVO: { http: 409, mensaje: 'La verificación en dos pasos ya está activa en esta cuenta.' },

  // Compuertas y maniobras (RF-06, RN-01..RN-06, RN-13, RN-14)
  APERTURA_FUERA_DE_RANGO: { http: 422, mensaje: 'La apertura debe ser un número entero entre 0 y 100 %.' },
  APERTURA_EXCEDE_LIMITE_SIN_EVACUACION: {
    http: 422,
    mensaje:
      'No se puede superar el 40 % de apertura sin una evacuación confirmada aguas abajo. Confirme la evacuación o reduzca la apertura.',
  },
  EMERGENCIA_NO_VIGENTE: {
    http: 409,
    mensaje: 'La emergencia no está declarada, fue levantada o ya caducó. Una maniobra de emergencia necesita una emergencia vigente.',
  },
  APERTURA_EXCEDE_TOPE_EMERGENCIA: {
    http: 422,
    mensaje: 'Aun en una emergencia declarada no se puede superar el 80 % de apertura sin una evacuación confirmada.',
  },
  EMERGENCIA_YA_ACTIVA: {
    http: 409,
    mensaje: 'Ese embalse ya tiene una emergencia vigente. Levántela antes de declarar otra.',
  },
  PASO_MAXIMO_EXCEDIDO: {
    http: 422,
    mensaje: 'Una maniobra no puede variar la apertura más de 20 puntos. Divida la maniobra en pasos.',
  },
  IDEMPOTENCIA_CONFLICTO: {
    http: 409,
    mensaje: 'Esa clave de idempotencia ya se usó para una solicitud distinta (otra compuerta u otra apertura). Genere una clave nueva para la nueva solicitud.',
  },
  MANIOBRA_ACTIVA_EXISTENTE: {
    http: 409,
    mensaje: 'La compuerta ya tiene una maniobra en curso. Finalícela o cancélela antes de iniciar otra.',
  },
  SIMULACION_REQUERIDA: {
    http: 422,
    mensaje: 'Se necesita una simulación de menos de 15 minutos para autorizar. Vuelva a simular.',
  },
  SEGREGACION_FUNCIONES: {
    http: 403,
    mensaje: 'Quien solicita una maniobra no puede autorizarla. Pida la autorización a otro ingeniero.',
  },
  TRANSICION_INVALIDA: { http: 409, mensaje: 'La maniobra no admite esa acción en su estado actual.' },
  COMPUERTA_FUERA_DE_SERVICIO: {
    http: 409,
    mensaje: 'La compuerta está fuera de servicio y no admite maniobras remotas.',
  },
  SIN_CAMBIO_DE_APERTURA: { http: 422, mensaje: 'La apertura objetivo es igual a la actual.' },

  // Dispositivos de campo (RF-15)
  DISPOSITIVO_NO_ENCONTRADO: { http: 404, mensaje: 'No se encontró el dispositivo.' },
  DISPOSITIVO_DUPLICADO: { http: 409, mensaje: 'Ya existe un dispositivo o un canal con ese código.' },
  DISPOSITIVO_REVOCADO: { http: 403, mensaje: 'El dispositivo fue revocado y ya no puede enviar datos.' },
  CANAL_AJENO: { http: 403, mensaje: 'El dispositivo intentó enviar datos de un canal que no tiene asignado.' },
  FIRMA_REPETIDA: { http: 401, mensaje: 'La petición del dispositivo ya se había recibido (repetición).' },

  // Hidrología (RN-07, RN-09)
  FIRMA_DISPOSITIVO_INVALIDA: { http: 401, mensaje: 'La firma del dispositivo no es válida.' },
  SENSOR_INACTIVO: { http: 409, mensaje: 'El sensor no está en servicio.' },
  SIN_DATOS_NIVEL: {
    http: 409,
    mensaje: 'No hay lecturas de nivel válidas del embalse en los últimos 15 minutos. Revise los sensores antes de simular.',
  },

  // Alertas (RN-10)
  ALERTA_CONFIRMACION_INSUFICIENTE: {
    http: 422,
    mensaje: 'La entrega no alcanza el 80 %. Escriba una justificación para confirmar la evacuación.',
  },
  ALERTA_ESTADO_INVALIDO: { http: 409, mensaje: 'La alerta no admite esa acción en su estado actual.' },
} as const;

export type CodigoError = keyof typeof MENSAJES_ERROR;

/** Forma única de error que devuelve la API (RF-09). */
export interface ErrorApi {
  codigo: CodigoError;
  mensaje: string;
  traceId: string;
  campos?: Record<string, string>;
}
