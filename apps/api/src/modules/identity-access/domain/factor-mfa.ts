import { AggregateRoot } from '../../../shared-kernel/domain/aggregate-root';
import { DomainError } from '../../../shared-kernel/domain/domain-error';

/** RFC-001: parámetros de la verificación en dos pasos. Cambiarlos exige RFC. */
export const REGLAS_MFA = {
  /** Una verificación correcta habilita operaciones críticas durante estos minutos. */
  VENTANA_VERIFICACION_MIN: 10,
  /** Códigos incorrectos seguidos que bloquean la verificación. */
  MAX_FALLOS: 5,
  BLOQUEO_MIN: 15,
  CODIGOS_RECUPERACION: 8,
} as const;

export interface FactorMfaProps {
  usuarioId: string;
  /** Secreto TOTP ya cifrado (el dominio nunca ve el secreto en claro). */
  secretoCifrado: string;
  confirmadoEn: Date | null;
  /** Último intervalo de 30 s aceptado: un código no se puede reutilizar (anti-repetición). */
  ultimoPaso: number;
  fallos: number;
  bloqueadoHasta: Date | null;
  verificadoHasta: Date | null;
  /** Hashes SHA-256 de los códigos de recuperación que aún no se usaron. */
  codigosRecuperacion: string[];
  creadoEn: Date;
  version: number;
}

/**
 * Agregado FactorMfa (RFC-001): segundo factor TOTP de un usuario.
 * @req RFC-001 @req RN-11 (mismo criterio de bloqueo por intentos que el login)
 */
export class FactorMfa extends AggregateRoot {
  private constructor(private props: FactorMfaProps) {
    super(props.usuarioId, props.version);
  }

  static reconstituir(p: FactorMfaProps): FactorMfa {
    return new FactorMfa({ ...p, codigosRecuperacion: [...p.codigosRecuperacion] });
  }

  /** Enrolamiento pendiente: no cuenta como segundo factor hasta que se confirma con un código válido. */
  static iniciar(i: { usuarioId: string; secretoCifrado: string; codigosRecuperacionHash: string[]; ahora: Date }): FactorMfa {
    return new FactorMfa({
      usuarioId: i.usuarioId,
      secretoCifrado: i.secretoCifrado,
      confirmadoEn: null,
      ultimoPaso: 0,
      fallos: 0,
      bloqueadoHasta: null,
      verificadoHasta: null,
      codigosRecuperacion: [...i.codigosRecuperacionHash],
      creadoEn: i.ahora,
      version: 0,
    });
  }

  get usuarioId() { return this.props.usuarioId; }
  get secretoCifrado() { return this.props.secretoCifrado; }
  get activo(): boolean { return this.props.confirmadoEn !== null; }
  get codigosRestantes(): number { return this.props.codigosRecuperacion.length; }
  get verificadoHasta(): Date | null { return this.props.verificadoHasta; }
  get ultimoPaso(): number { return this.props.ultimoPaso; }

  /** ¿Verificó un código hace menos de la ventana? (frontera estricta, como RN-05). */
  estaVerificado(ahora: Date): boolean {
    return this.activo && this.props.verificadoHasta !== null && ahora.getTime() < this.props.verificadoHasta.getTime();
  }

  estaBloqueado(ahora: Date): boolean {
    return this.props.bloqueadoHasta !== null && ahora.getTime() < this.props.bloqueadoHasta.getTime();
  }

  exigirNoBloqueado(ahora: Date): void {
    if (this.estaBloqueado(ahora)) {
      throw new DomainError('MFA_BLOQUEADO', 'Verificación bloqueada por intentos fallidos', { hasta: this.props.bloqueadoHasta?.toISOString() });
    }
  }

  /** Confirma el enrolamiento con un código TOTP válido (`paso` es el intervalo aceptado). */
  confirmar(paso: number, ahora: Date): void {
    if (this.activo) throw new DomainError('MFA_YA_ACTIVO', 'El factor ya está confirmado');
    this.aceptar(paso, ahora);
    this.props.confirmadoEn = ahora;
  }

  /** Verificación con un código TOTP válido. Un paso igual o anterior al último aceptado es una repetición. */
  verificarCodigo(paso: number, ahora: Date): void {
    if (paso <= this.props.ultimoPaso) {
      throw new DomainError('MFA_CODIGO_INVALIDO', 'Código ya usado');
    }
    this.aceptar(paso, ahora);
  }

  /** Verificación con un código de recuperación (de un solo uso). */
  verificarRecuperacion(hash: string, ahora: Date): void {
    const i = this.props.codigosRecuperacion.indexOf(hash);
    if (i < 0) throw new DomainError('MFA_CODIGO_INVALIDO', 'Código de recuperación inexistente o ya usado');
    this.props.codigosRecuperacion.splice(i, 1);
    this.props.fallos = 0;
    this.props.bloqueadoHasta = null;
    this.props.verificadoHasta = this.vence(ahora);
  }

  /** Cuenta un código incorrecto; al llegar al máximo bloquea la verificación. */
  registrarFallo(ahora: Date): void {
    this.props.fallos += 1;
    if (this.props.fallos >= REGLAS_MFA.MAX_FALLOS) {
      this.props.bloqueadoHasta = new Date(ahora.getTime() + REGLAS_MFA.BLOQUEO_MIN * 60_000);
      this.props.fallos = 0;
    }
  }

  /** Al cerrar o abrir sesión la verificación se pierde: pertenece a la sesión, no a la cuenta. */
  invalidarVerificacion(): void {
    this.props.verificadoHasta = null;
  }

  snapshot(): Readonly<FactorMfaProps> {
    return { ...this.props, codigosRecuperacion: [...this.props.codigosRecuperacion] };
  }

  private aceptar(paso: number, ahora: Date): void {
    this.props.ultimoPaso = paso;
    this.props.fallos = 0;
    this.props.bloqueadoHasta = null;
    this.props.verificadoHasta = this.vence(ahora);
  }

  private vence(ahora: Date): Date {
    return new Date(ahora.getTime() + REGLAS_MFA.VENTANA_VERIFICACION_MIN * 60_000);
  }
}
