import type { Actor } from '../../../../shared-kernel/domain/actor';
import type { Usuario, RolCodigo, EstadoUsuario } from '../../domain/usuario';

export interface ResultadoSesion {
  accessToken: string;
  expiraEn: Date;
  refreshToken: string;
  refreshExpiraEn: Date;
  usuario: { id: string; nombre: string; email: string; rol: RolCodigo; permisos: string[] };
}

export interface GestionSesion {
  iniciar(email: string, password: string, ctx: { ip?: string; traceId?: string }): Promise<ResultadoSesion>;
  refrescar(usuarioId: string, refreshToken: string): Promise<ResultadoSesion>;
  cerrar(actor: Actor): Promise<void>;
}

export interface GestionUsuarios {
  crear(i: { nombre: string; email: string; rol: RolCodigo; password: string }, actor: Actor): Promise<Usuario>;
  actualizar(id: string, i: { nombre?: string; rol?: RolCodigo; estado?: EstadoUsuario; version: number }, actor: Actor): Promise<Usuario>;
  listar(f: { texto?: string; rol?: RolCodigo; estado?: string; pagina: number; tamano: number }, actor: Actor): Promise<{ items: Usuario[]; total: number }>;
}

/** RFC-001: gestión del segundo factor por el propio usuario y restablecimiento por un administrador. */
export interface GestionMfa {
  estado(actor: Actor): Promise<{ activo: boolean; pendiente: boolean; verificadoHasta: Date | null; codigosRecuperacionRestantes: number }>;
  /** Inicia el enrolamiento; devuelve el secreto y los códigos de recuperación UNA sola vez. */
  iniciarEnrolamiento(actor: Actor): Promise<{ secreto: string; uriOtpauth: string; codigosRecuperacion: string[] }>;
  confirmarEnrolamiento(codigo: string, actor: Actor): Promise<void>;
  /** Verifica un código TOTP o de recuperación y abre la ventana de operaciones críticas. */
  verificar(codigo: string, actor: Actor): Promise<{ verificadoHasta: Date }>;
  restablecer(usuarioId: string, actor: Actor): Promise<void>;
}

/**
 * Puerto público para OTROS módulos (gate-control): exige que el actor tenga MFA activa y verificada hace poco.
 * @req RFC-001
 */
export interface ExigirMfa {
  exigirVerificado(actor: Actor): Promise<void>;
}

export const GESTION_SESION = Symbol('GestionSesion');
export const GESTION_USUARIOS = Symbol('GestionUsuarios');
export const GESTION_MFA = Symbol('GestionMfa');
export const EXIGIR_MFA = Symbol('ExigirMfa');
