/**
 * Configuración validada al arrancar (14.4: gestión segura de configuración y secretos).
 * Si falta un secreto o tiene un valor débil, la API NO arranca y dice qué variable revisar
 * (sin imprimir su valor).
 */
import { z } from 'zod';
import { esOrigenValida, origenesPermitidos } from './origenes';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'evaluation', 'production']).default('development'),
  API_PORT: z.coerce.number().int().default(3000),
  // Uno o varios orígenes separados por coma (web local, app Capacitor, túnel…). Ver origenes.ts.
  WEB_ORIGIN: z
    .string()
    .refine((v) => origenesPermitidos(v).length > 0 && origenesPermitidos(v).every(esOrigenValida), 'WEB_ORIGIN debe ser uno o varios orígenes http(s) exactos separados por coma, p. ej. http://localhost:4200,https://localhost'),
  DATABASE_URL: z.string().startsWith('postgresql://'),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET debe tener al menos 32 caracteres'),
  /** RFC-001: clave para cifrar los secretos TOTP. Si falta se deriva de JWT_ACCESS_SECRET (rotar el JWT obligaría a re-enrolar). */
  MFA_CLAVE_CIFRADO: z.string().min(32, 'MFA_CLAVE_CIFRADO debe tener al menos 32 caracteres').optional(),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(30).default(7),
  LOGIN_MAX_INTENTOS: z.coerce.number().int().min(3).max(10).default(5),
  LOGIN_BLOQUEO_MINUTOS: z.coerce.number().int().min(1).default(15),
  INGEST_HMAC_SECRET: z.string().min(8),
  // true: además de los dispositivos registrados (clave propia) se acepta el secreto compartido heredado (simulador).
  INGEST_SECRETO_COMPARTIDO: z.enum(['true', 'false']).default('true').transform((v) => v === 'true'),
  ACTUATOR_HMAC_SECRET: z.string().min(8),
  ACTUATOR_URL: z.string().url(),
  MANIOBRA_ACK_TIMEOUT_SECONDS: z.coerce.number().int().min(5).default(30),
  OPEN_METEO_URL: z.string().url().default('https://api.open-meteo.com/v1/forecast'),
  OPEN_METEO_TIMEOUT_MS: z.coerce.number().int().default(4000),
  /** RNF-06: límite de peticiones por minuto y por IP. 300 en producción; se sube solo para medir carga. */
  RATE_LIMIT_POR_MIN: z.coerce.number().int().min(1).default(300),
  /** Proxies de confianza delante de la API (0 = ninguno; 2 = nginx + túnel). Ver platform/config/proxy.ts. */
  TRUST_PROXY_SALTOS: z.coerce.number().int().min(0).max(5).default(0),
  PUSH_PROVIDER: z.enum(['fake', 'expo']).default('fake'),
  EXPO_ACCESS_TOKEN: z.string().optional(),
  APP_VERSION: z.string().default('0.0.0-dev'),
  GIT_COMMIT: z.string().default('local'),
});

export type Env = z.infer<typeof EnvSchema>;

let cache: Env | null = null;

export function env(): Env {
  if (cache) return cache;
  const r = EnvSchema.safeParse(process.env);
  if (!r.success) {
    const problemas = r.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Configuración inválida. Revise su archivo .env:\n${problemas}`);
  }
  cache = r.data;
  return cache;
}

export const ENV = Symbol('Env');
