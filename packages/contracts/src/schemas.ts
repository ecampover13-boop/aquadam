/**
 * Esquemas de validación compartidos (RF-08). La misma definición valida:
 *  - el formulario en la web y en el móvil (validación de interfaz)
 *  - el cuerpo HTTP en la API (validación de lógica) — nunca se confía solo en el cliente.
 */
import { z } from 'zod';
import { ROLES, ESTADOS_USUARIO, NIVELES_SEMAFORO, ESTADOS_SENSOR, TIPOS_SENSOR, TIPOS_DISPOSITIVO } from './enums';

const uuid = z.string().uuid();
const texto = (min: number, max: number) => z.string().trim().min(min).max(max);

// ── Identidad ────────────────────────────────────────────────
export const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(128),
});
export type LoginInput = z.infer<typeof LoginSchema>;

/** RFC-001: código TOTP de 6 dígitos o código de recuperación (XXXX-XXXX). */
export const CodigoMfaSchema = z.object({
  codigo: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^(\d{6}|[0-9A-F]{4}-[0-9A-F]{4})$/, 'Ingrese los 6 dígitos de su aplicación o un código de recuperación'),
});
export type CodigoMfaInput = z.infer<typeof CodigoMfaSchema>;

/** Política de contraseñas: mínimo 12, mayúscula, minúscula, dígito. */
export const PasswordSchema = z
  .string()
  .min(12, 'Mínimo 12 caracteres')
  .max(128)
  .regex(/[A-Z]/, 'Incluya una mayúscula')
  .regex(/[a-z]/, 'Incluya una minúscula')
  .regex(/\d/, 'Incluya un número');

export const CrearUsuarioSchema = z.object({
  nombre: texto(3, 120),
  email: z.string().trim().toLowerCase().email(),
  rol: z.enum(ROLES),
  password: PasswordSchema,
  telefono: z.string().trim().regex(/^\+?\d{7,15}$/, 'Teléfono inválido').optional(),
});
export type CrearUsuarioInput = z.infer<typeof CrearUsuarioSchema>;

export const ActualizarUsuarioSchema = z.object({
  nombre: texto(3, 120).optional(),
  rol: z.enum(ROLES).optional(),
  estado: z.enum(ESTADOS_USUARIO).optional(),
  version: z.number().int().nonnegative(),
});
export type ActualizarUsuarioInput = z.infer<typeof ActualizarUsuarioSchema>;

// ── Maniobras (RF-06) ────────────────────────────────────────
export const AperturaSchema = z.number().int('Use un entero').min(0).max(100); // RN-01

export const SolicitarManiobraSchema = z.object({
  compuertaId: uuid,
  aperturaObjetivoPct: AperturaSchema,
  justificacion: texto(10, 500),
  idempotencyKey: z.string().uuid(),
  /** REQ-C02: maniobra de emergencia (exige una emergencia vigente en el embalse y una apertura mayor a 40 %). */
  emergencia: z.boolean().optional(),
});
export type SolicitarManiobraInput = z.infer<typeof SolicitarManiobraSchema>;

// REQ-C02 (D-2): quién declara y cómo
export const DeclararEmergenciaSchema = z.object({ embalseId: uuid, justificacion: texto(20, 500) });
export type DeclararEmergenciaInput = z.infer<typeof DeclararEmergenciaSchema>;

export const MotivoSchema = z.object({ motivo: texto(10, 500) });
export type MotivoInput = z.infer<typeof MotivoSchema>;

export const ConfirmarManualSchema = z.object({
  aperturaVerificadaPct: AperturaSchema,
  observaciones: texto(5, 500),
  latitud: z.number().min(-90).max(90),
  longitud: z.number().min(-180).max(180),
});
export type ConfirmarManualInput = z.infer<typeof ConfirmarManualSchema>;

export const FiltroManiobrasSchema = z.object({
  compuertaId: uuid.optional(),
  embalseId: uuid.optional(),
  estado: z.string().optional(),
  desde: z.coerce.date().optional(),
  hasta: z.coerce.date().optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  tamano: z.coerce.number().int().min(1).max(100).default(20),
});
export type FiltroManiobras = z.infer<typeof FiltroManiobrasSchema>;

// ── Simulación (P5) ──────────────────────────────────────────
export const SimularSchema = z.object({
  compuertaId: uuid,
  aperturaPct: AperturaSchema,
  nivelEmbalseM: z.number().positive().optional(),
});
export type SimularInput = z.infer<typeof SimularSchema>;

// ── Hidrología ───────────────────────────────────────────────
export const LecturaIngestaSchema = z.object({
  sensorCodigo: texto(3, 40),
  valor: z.number().finite(),
  ts: z.coerce.date(),
});
export const LoteLecturasSchema = z.object({ lecturas: z.array(LecturaIngestaSchema).min(1).max(500) });
export type LoteLecturasInput = z.infer<typeof LoteLecturasSchema>;

export const SerieLecturasSchema = z.object({
  sensorId: uuid,
  desde: z.coerce.date(),
  hasta: z.coerce.date(),
  agregacion: z.enum(['RAW', '5M', '1H']).default('5M'),
});
export type SerieLecturasQuery = z.infer<typeof SerieLecturasSchema>;

export const UmbralSchema = z
  .object({
    embalseId: uuid,
    nivel: z.enum(NIVELES_SEMAFORO),
    valorMinM: z.number(),
    valorMaxM: z.number(),
  })
  .refine((u) => u.valorMinM < u.valorMaxM, { message: 'El mínimo debe ser menor al máximo', path: ['valorMaxM'] });

export const CambiarEstadoSensorSchema = z.object({ estado: z.enum(ESTADOS_SENSOR), motivo: texto(5, 300) });

// ── Alertas (RF-13, RN-10) ───────────────────────────────────
export const EmitirAlertaSchema = z.object({
  zonaId: uuid,
  mensaje: texto(20, 400),
  nivel: z.enum(NIVELES_SEMAFORO),
});
export type EmitirAlertaInput = z.infer<typeof EmitirAlertaSchema>;

export const ConfirmarEvacuacionSchema = z.object({ justificacion: texto(10, 500).optional() });
export type ConfirmarEvacuacionInput = z.infer<typeof ConfirmarEvacuacionSchema>;

// ── Auditoría ────────────────────────────────────────────────
export const FiltroAuditoriaSchema = z.object({
  actorId: uuid.optional(),
  accion: z.string().optional(),
  entidad: z.string().optional(),
  desde: z.coerce.date().optional(),
  hasta: z.coerce.date().optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  tamano: z.coerce.number().int().min(1).max(200).default(50),
});
export type FiltroAuditoria = z.infer<typeof FiltroAuditoriaSchema>;

// ── Dispositivos de campo (RF-15) ────────────────────────────
export const CanalDispositivoSchema = z
  .object({
    codigo: z.string().trim().min(3).max(40).regex(/^[A-Za-z0-9._-]+$/, 'Solo letras, números, punto, guion y guion bajo'),
    tipo: z.enum(TIPOS_SENSOR),
    unidad: texto(1, 10),
    rangoMin: z.number().finite(),
    rangoMax: z.number().finite(),
    saltoMaximo: z.number().finite().positive(),
  })
  .refine((c) => c.rangoMin < c.rangoMax, { message: 'El mínimo debe ser menor que el máximo', path: ['rangoMax'] });
export type CanalDispositivoInput = z.infer<typeof CanalDispositivoSchema>;

export const RegistrarDispositivoSchema = z.object({
  codigo: z.string().trim().min(3).max(40).regex(/^[A-Za-z0-9._-]+$/, 'Solo letras, números, punto, guion y guion bajo'),
  nombre: texto(3, 120),
  tipo: z.enum(TIPOS_DISPOSITIVO),
  embalseId: uuid,
  canales: z.array(CanalDispositivoSchema).max(12),
});
export type RegistrarDispositivoInput = z.infer<typeof RegistrarDispositivoSchema>;

/** Ajustes que la consola cambia y el equipo descarga solo (firmados) cada vez que consulta. */
export const ConfigDispositivoSchema = z.object({
  intervaloS: z.number().int().min(5, 'Mínimo 5 segundos').max(3600, 'Máximo 3600 segundos (1 hora)'),
  enPausa: z.boolean(),
  /** Cota a la que está instalado el sensor de nivel (m): nivel = cota − distancia medida + ajuste. */
  alturaSensorM: z.number().finite().min(0).max(1000),
  /** Calibración: se suma a la lectura de nivel (m). */
  ajusteM: z.number().finite().min(-50).max(50),
  /** Mediciones por envío; se toma la mediana (filtra ecos falsos). */
  muestras: z.number().int().min(1).max(15),
});
export type ConfigDispositivoInput = z.infer<typeof ConfigDispositivoSchema>;
export const CONFIG_DISPOSITIVO_DEFECTO: ConfigDispositivoInput = { intervaloS: 30, enPausa: false, alturaSensorM: 5, ajusteM: 0, muestras: 5 };
