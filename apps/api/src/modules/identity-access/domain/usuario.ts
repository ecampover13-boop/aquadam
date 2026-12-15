import { AggregateRoot } from '../../../shared-kernel/domain/aggregate-root';
import { DomainError } from '../../../shared-kernel/domain/domain-error';
import type { Actor } from '../../../shared-kernel/domain/actor';

/** @req RF-05 (RN-11: el bloqueo de la cuenta es una regla de dominio) */
export type EstadoUsuario = 'ACTIVO' | 'BLOQUEADO' | 'SUSPENDIDO';
export type RolCodigo = 'VISITANTE' | 'CIUDADANO' | 'OPERADOR' | 'INGENIERO' | 'ADMIN';

export interface PoliticaLogin {
  maxIntentos: number;
  bloqueoMinutos: number;
}

export interface UsuarioProps {
  id: string;
  nombre: string;
  email: string;
  passwordHash: string;
  rol: RolCodigo;
  estado: EstadoUsuario;
  intentosFallidos: number;
  bloqueadoHasta: Date | null;
  ultimoAcceso: Date | null;
  refreshTokenHash: string | null;
  refreshExpiraEn: Date | null;
  tokenVersion: number;
  creadoEn: Date;
  version: number;
}

/**
 * Agregado Usuario (RF-01, RF-03).
 * @req RN-11 bloqueo por intentos fallidos · @req RN-12 sin autogestión de rol/estado
 */
export class Usuario extends AggregateRoot {
  private constructor(private props: UsuarioProps) {
    super(props.id, props.version);
  }

  static reconstituir(p: UsuarioProps) {
    return new Usuario(p);
  }

  static crear(p: { id: string; nombre: string; email: string; passwordHash: string; rol: RolCodigo; ahora: Date }) {
    return new Usuario({
      ...p,
      estado: 'ACTIVO',
      intentosFallidos: 0,
      bloqueadoHasta: null,
      ultimoAcceso: null,
      refreshTokenHash: null,
      refreshExpiraEn: null,
      tokenVersion: 0,
      creadoEn: p.ahora,
      version: 0,
    });
  }

  get email() { return this.props.email; }
  get nombre() { return this.props.nombre; }
  get rol() { return this.props.rol; }
  get estado() { return this.props.estado; }
  get passwordHash() { return this.props.passwordHash; }
  get tokenVersion() { return this.props.tokenVersion; }
  snapshot(): Readonly<UsuarioProps> { return { ...this.props }; }

  /** ¿Puede intentar iniciar sesión? Un bloqueo vencido se levanta solo. */
  exigirPuedeIniciarSesion(ahora: Date): void {
    if (this.props.estado === 'SUSPENDIDO') throw new DomainError('CUENTA_SUSPENDIDA', 'Cuenta suspendida');
    this.levantarBloqueoVencido(ahora);
    if (this.props.estado === 'BLOQUEADO') {
      throw new DomainError('CUENTA_BLOQUEADA', 'Cuenta bloqueada', { hasta: this.props.bloqueadoHasta?.toISOString() });
    }
  }

  /** Si el bloqueo ya venció, la cuenta vuelve a ACTIVO con el contador en cero. */
  levantarBloqueoVencido(ahora: Date): void {
    if (this.props.estado === 'BLOQUEADO' && this.props.bloqueadoHasta && this.props.bloqueadoHasta <= ahora) {
      this.props.estado = 'ACTIVO';
      this.props.intentosFallidos = 0;
      this.props.bloqueadoHasta = null;
    }
  }

  /** @req RN-11 — solo cuenta intentos sobre cuentas activas (un bloqueo vigente no se extiende). */
  registrarLoginFallido(ahora: Date, politica: PoliticaLogin): void {
    this.levantarBloqueoVencido(ahora);
    if (this.props.estado !== 'ACTIVO') return;
    this.props.intentosFallidos += 1;
    if (this.props.intentosFallidos >= politica.maxIntentos) {
      this.props.estado = 'BLOQUEADO';
      this.props.bloqueadoHasta = new Date(ahora.getTime() + politica.bloqueoMinutos * 60_000);
    }
  }

  registrarLoginExitoso(ahora: Date, refreshHash: string, refreshExpira: Date): void {
    this.props.intentosFallidos = 0;
    this.props.ultimoAcceso = ahora;
    this.props.refreshTokenHash = refreshHash;
    this.props.refreshExpiraEn = refreshExpira;
  }

  refreshValido(hash: string, ahora: Date): boolean {
    return (
      this.props.estado === 'ACTIVO' &&
      this.props.refreshTokenHash === hash &&
      !!this.props.refreshExpiraEn &&
      this.props.refreshExpiraEn > ahora
    );
  }

  rotarRefresh(hash: string, expira: Date): void {
    this.props.refreshTokenHash = hash;
    this.props.refreshExpiraEn = expira;
  }

  cerrarSesion(): void {
    this.props.refreshTokenHash = null;
    this.props.refreshExpiraEn = null;
    this.props.tokenVersion += 1;
  }

  /** @req RF-03 @req RN-12 */
  cambiarRol(nuevo: RolCodigo, quien: Actor): void {
    exigirNoAutogestion(this.id, quien);
    this.props.rol = nuevo;
    this.cerrarSesion(); // los permisos cambian: invalidar sesiones vigentes
  }

  /** @req RF-03 @req RN-12 */
  cambiarEstado(nuevo: EstadoUsuario, quien: Actor): void {
    exigirNoAutogestion(this.id, quien);
    this.props.estado = nuevo;
    if (nuevo === 'ACTIVO') {
      this.props.intentosFallidos = 0;
      this.props.bloqueadoHasta = null;
    } else {
      this.cerrarSesion();
    }
  }

  renombrar(nombre: string): void {
    this.props.nombre = nombre;
  }
}

/** @req RN-12 */
export function exigirNoAutogestion(usuarioId: string, quien: Actor): void {
  if (usuarioId === quien.id) {
    throw new DomainError('AUTOGESTION_NO_PERMITIDA', 'Intento de modificar el propio rol o estado');
  }
}
