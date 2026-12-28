/**
 * Formas de respuesta de la API (contrato con web y móvil).
 * Fechas viajan como ISO-8601 string.
 */
import type {
  AccionManiobra,
  CalidadLectura,
  EstadoAlerta,
  EstadoCompuerta,
  EstadoDispositivo,
  EstadoManiobra,
  EstadoSensor,
  EstadoUsuario,
  ModoManiobra,
  NivelRiesgoZona,
  NivelSemaforo,
  RolCodigo,
  TipoDispositivo,
  TipoSensor,
} from './enums';
import type { Permiso } from './permisos';
import type { ConfigDispositivoInput } from './schemas';

export interface Pagina<T> {
  items: T[];
  total: number;
  pagina: number;
  tamano: number;
}

export interface SesionDto {
  accessToken: string;
  expiraEn: string;
  usuario: UsuarioActualDto;
}

export interface UsuarioActualDto {
  id: string;
  nombre: string;
  email: string;
  rol: RolCodigo;
  permisos: Permiso[];
}

export interface UsuarioDto {
  id: string;
  nombre: string;
  email: string;
  rol: RolCodigo;
  estado: EstadoUsuario;
  ultimoAcceso: string | null;
  intentosFallidos: number;
  version: number;
  creadoEn: string;
}

export interface EmbalseDto {
  id: string;
  codigo: string;
  nombre: string;
  rio: string;
  cotaCoronacionM: number;
  cotaCriticaM: number;
  nivelMinOperacionM: number;
  capacidadHm3: number;
  latitud: number;
  longitud: number;
}

export interface UmbralDto {
  nivel: NivelSemaforo;
  valorMinM: number;
  valorMaxM: number;
}

/** Estado consolidado de un embalse para paneles y semáforo. */
export interface EstadoEmbalseDto {
  embalse: EmbalseDto;
  nivelActualM: number | null;
  tendenciaMh: number | null; // metros por hora (derivada)
  caudalEntradaM3s: number | null;
  caudalSalidaM3s: number | null;
  precipitacion24hMm: number | null;
  semaforo: NivelSemaforo;
  umbrales: UmbralDto[];
  ultimaLectura: string | null;
  sensoresOk: number;
  sensoresTotal: number;
}

export interface SemaforoPublicoDto {
  embalseId: string;
  nombre: string;
  rio: string;
  semaforo: NivelSemaforo;
  nivelActualM: number | null;
  porcentajeLlenado: number | null;
  actualizadoEn: string | null;
  mensaje: string;
  /** Ubicación de la presa, para dibujarla en el mapa público junto a las zonas de riesgo (RF-11). */
  latitud: number;
  longitud: number;
}

export interface SensorDto {
  id: string;
  codigo: string;
  embalseId: string;
  tipo: TipoSensor;
  estado: EstadoSensor;
  unidad: string;
  rangoMin: number;
  rangoMax: number;
  ultimoHeartbeat: string | null;
  ultimoValor: number | null;
}

export interface LecturaDto {
  ts: string;
  valor: number;
  calidad: CalidadLectura;
}

export interface SerieDto {
  sensorId: string;
  unidad: string;
  puntos: LecturaDto[];
}

export interface CompuertaDto {
  id: string;
  codigo: string;
  embalseId: string;
  embalseNombre: string;
  tipo: string;
  aperturaPct: number;
  estado: EstadoCompuerta;
  anchoM: number;
  alturaMaxM: number;
  cotaUmbralM: number;
  coefDescarga: number;
  maniobraActivaId: string | null;
  version: number;
}

export interface SimulacionDto {
  compuertaId: string;
  aperturaPct: number;
  nivelEmbalseM: number;
  caudalM3s: number;
  velocidadMs: number;
  zonasAfectadas: { zonaId: string; nombre: string; nivelRiesgo: NivelRiesgoZona; tiempoLlegadaMin: number; alturaLaminaM: number }[];
  curva: { aperturaPct: number; caudalM3s: number }[];
  calculadaEn: string;
}

export interface ManiobraDto {
  id: string;
  compuertaId: string;
  compuertaCodigo: string;
  aperturaAnteriorPct: number;
  aperturaObjetivoPct: number;
  estado: EstadoManiobra;
  modo: ModoManiobra;
  justificacion: string;
  solicitadaPor: { id: string; nombre: string };
  autorizadaPor: { id: string; nombre: string } | null;
  simulacion: { caudalM3s: number; simuladaEn: string } | null;
  motivo: string | null;
  creadaEn: string;
  actualizadaEn: string;
  accionesPermitidas: AccionManiobra[];
  /** REQ-C02: la maniobra se solicitó como maniobra de emergencia. */
  esEmergencia?: boolean;
  version: number;
}

/** RFC-001: estado de la verificación en dos pasos de la cuenta. */
export interface MfaEstadoDto {
  /** Activa = enrolada y confirmada. */
  activo: boolean;
  /** Hay un enrolamiento iniciado que falta confirmar. */
  pendiente: boolean;
  /** Hasta cuándo vale la última verificación (null = no verificada). */
  verificadoHasta: string | null;
  codigosRecuperacionRestantes: number;
}

/** RFC-001: se entrega UNA sola vez al iniciar el enrolamiento. */
export interface MfaEnrolamientoDto {
  secreto: string;
  uriOtpauth: string;
  codigosRecuperacion: string[];
}

/** REQ-C02: emergencia estructural declarada sobre un embalse. */
export interface EmergenciaDto {
  id: string;
  embalseId: string;
  justificacion: string;
  declaradaPor: { id: string; nombre: string };
  declaradaEn: string;
  caducaEn: string;
  vigente: boolean;
  levantadaPor: { id: string; nombre: string } | null;
  levantadaEn: string | null;
  motivoLevantamiento: string | null;
}

export interface ZonaRiesgoDto {
  id: string;
  nombre: string;
  embalseId: string;
  nivelRiesgo: NivelRiesgoZona;
  poblacionEstimada: number;
  distanciaPresaKm: number;
  /** GeoJSON Polygon (coordenadas [lon, lat]) */
  geometria: { type: 'Polygon'; coordinates: number[][][] };
  rutasEvacuacion: string[];
  alertaActiva: { id: string; estado: EstadoAlerta } | null;
  suscritos: number;
}

export interface AlertaDto {
  id: string;
  zonaId: string;
  zonaNombre: string;
  nivel: NivelSemaforo;
  mensaje: string;
  estado: EstadoAlerta;
  emitidaPor: { id: string; nombre: string };
  emitidaEn: string;
  confirmadaEn: string | null;
  enviados: number;
  entregados: number;
  justificacion: string | null;
}

export interface AuditEntryDto {
  id: string;
  secuencia: number;
  ts: string;
  actor: { id: string | null; nombre: string; rol: string };
  accion: string;
  entidad: string;
  entidadId: string | null;
  resultado: 'OK' | 'DENEGADO' | 'ERROR';
  detalle: Record<string, unknown>;
  ip: string | null;
  hash: string;
  hashPrevio: string;
}

export interface VerificacionCadenaDto {
  integra: boolean;
  registrosVerificados: number;
  primerQuiebre: { secuencia: number; esperado: string; encontrado: string } | null;
  verificadaEn: string;
}

export interface IndicadoresDto {
  periodo: { desde: string; hasta: string };
  maniobrasPorEstado: Record<EstadoManiobra, number>;
  maniobrasConFallbackManualPct: number;
  disponibilidadApiPct: number;
  disponibilidadSensoresPct: number;
  latenciaAlertaP95s: number | null;
  mttrSensoresMin: number | null;
  mtbfSensoresH: number | null;
  alertasEmitidas: number;
  reportesCiudadanos: number;
}

export interface SaludDto {
  estado: 'OK' | 'DEGRADADO';
  version: string;
  commit: string;
  ambiente: string;
  dependencias: Record<string, 'OK' | 'FALLA'>;
}

/** Eventos en tiempo real enviados por WebSocket a la consola. */
export type EventoTiempoReal =
  | { tipo: 'LECTURA'; sensorId: string; embalseId: string; ts: string; valor: number; calidad: CalidadLectura }
  | { tipo: 'SEMAFORO'; embalseId: string; anterior: NivelSemaforo; actual: NivelSemaforo; ts: string }
  | { tipo: 'MANIOBRA'; maniobraId: string; compuertaId: string; estado: EstadoManiobra; ts: string }
  | { tipo: 'COMPUERTA'; compuertaId: string; aperturaPct: number; estado: EstadoCompuerta; ts: string }
  | { tipo: 'ALERTA'; alertaId: string; zonaId: string; estado: EstadoAlerta; ts: string }
  | { tipo: 'SENSOR'; sensorId: string; estado: EstadoSensor; ts: string }
  /** H-04: la apertura física confirmada a mano violó RN-02 (límite sin evacuación) o RN-04 (paso máximo). */
  | { tipo: 'APERTURA_FUERA_DE_REGLA'; maniobraId: string; compuertaId: string; aperturaPct: number; motivos: string[]; ts: string };

// ── Dispositivos de campo (RF-15) ────────────────────────────
export interface CanalDispositivoDto {
  sensorId: string;
  codigo: string;
  tipo: TipoSensor;
  unidad: string;
  estado: EstadoSensor;
  ultimoValor: number | null;
}

export interface DispositivoDto {
  id: string;
  codigo: string;
  nombre: string;
  tipo: TipoDispositivo;
  estado: EstadoDispositivo;
  embalseId: string;
  embalseNombre: string;
  claveVersion: number;
  /** Última petición válida recibida; null si nunca habló. */
  ultimaSenal: string | null;
  registradoPor: string;
  creadoEn: string;
  revocadoEn: string | null;
  canales: CanalDispositivoDto[];
  /** Ajustes remotos del equipo y su versión (sube con cada cambio). */
  configuracion: ConfigDispositivoInput;
  configVersion: number;
}

/** La clave viaja SOLO en la respuesta de registrar y de rotar: no se guarda ni se puede volver a consultar. */
export interface DispositivoConClaveDto {
  dispositivo: DispositivoDto;
  clave: string;
}
