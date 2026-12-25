import type { Usuario, RolCodigo } from '../../domain/usuario';
import type { FactorMfa } from '../../domain/factor-mfa';

export interface UsuarioRepository {
  porId(id: string): Promise<Usuario | null>;
  porEmail(email: string): Promise<Usuario | null>;
  guardar(u: Usuario): Promise<void>;
  listar(f: { texto?: string; rol?: RolCodigo; estado?: string; pagina: number; tamano: number }): Promise<{ items: Usuario[]; total: number }>;
}

export interface RolesRepository {
  permisosDe(rol: RolCodigo): Promise<string[]>;
}

/** Hash de contraseñas (adaptador: Argon2id). */
export interface PasswordHasher {
  hash(plano: string): Promise<string>;
  verificar(hash: string, plano: string): Promise<boolean>;
}

/** Emisión de tokens de acceso (adaptador: JWT HS256). */
export interface TokenEmisor {
  emitirAcceso(p: { sub: string; nombre: string; rol: string; permisos: string[]; tv: number }): Promise<{ token: string; expiraEn: Date }>;
}

/** Secretos aleatorios para refresh tokens y su hash para almacenarlos. */
export interface SecretosPort {
  aleatorio(): string;
  hash(valor: string): string;
}

/** RFC-001: persistencia del segundo factor. */
export interface FactorMfaRepository {
  porUsuario(usuarioId: string): Promise<FactorMfa | null>;
  /** Inserta o actualiza con bloqueo optimista. */
  guardar(f: FactorMfa): Promise<void>;
  eliminar(usuarioId: string): Promise<void>;
}

/** RFC-001: cálculo y verificación de códigos TOTP (RFC 6238) y generación de secretos. */
export interface TotpPort {
  generarSecreto(): string;
  /** Devuelve el intervalo de 30 s que acepta el código (con tolerancia de un intervalo) o null si no coincide. */
  verificar(secreto: string, codigo: string, ahora: Date): number | null;
  uriOtpauth(secreto: string, cuenta: string): string;
  codigosRecuperacion(cantidad: number): string[];
}

/** RFC-001: el secreto TOTP se guarda cifrado. */
export interface CifradoPort {
  cifrar(plano: string): string;
  descifrar(cifrado: string): string;
}

export const USUARIO_REPOSITORY = Symbol('UsuarioRepository');
export const ROLES_REPOSITORY = Symbol('RolesRepository');
export const PASSWORD_HASHER = Symbol('PasswordHasher');
export const TOKEN_EMISOR = Symbol('TokenEmisor');
export const SECRETOS = Symbol('SecretosPort');
export const FACTOR_MFA_REPOSITORY = Symbol('FactorMfaRepository');
export const TOTP = Symbol('TotpPort');
export const CIFRADO = Symbol('CifradoPort');
