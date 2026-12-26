import { type MotivoAperturaFisica } from '../policies/apertura-fisica.policy';
import { AggregateRoot } from '../../../../shared-kernel/domain/aggregate-root';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import { AperturaPct } from './apertura-pct';
import type { Compuerta } from './compuerta';
import { type EstadoManiobra, ESTADOS_ACTIVOS, puedeTransitar } from './maniobra-estado';
import { exigirAperturaSegura } from '../policies/limite-apertura.policy';
import { REGLAS_MANIOBRA } from './reglas';
import { exigirPasoMaximo } from '../policies/paso-maximo.policy';
import { exigirSimulacionVigente } from '../policies/simulacion-vigente.policy';
import { exigirSegregacion } from '../policies/segregacion.policy';

export type ModoManiobra = 'REMOTO' | 'MANUAL_RESPALDO';
export type AccionManiobra = 'SIMULAR' | 'AUTORIZAR' | 'EJECUTAR' | 'RECHAZAR' | 'CANCELAR' | 'CONFIRMAR_MANUAL';

export interface Persona {
  id: string;
  nombre: string;
}

export interface ManiobraProps {
  id: string;
  compuertaId: string;
  aperturaAnterior: AperturaPct;
  aperturaObjetivo: AperturaPct;
  estado: EstadoManiobra;
  modo: ModoManiobra;
  justificacion: string;
  idempotencyKey: string;
  /** REQ-C02: emergencia a la que pertenece (null = maniobra ordinaria). */
  emergenciaId: string | null;
  solicitadaPor: Persona;
  autorizadaPor: Persona | null;
  autorizadaEn: Date | null;
  caudalSimuladoM3s: number | null;
  simuladaEn: Date | null;
  ejecucionIniciadaEn: Date | null;
  finalizadaEn: Date | null;
  confirmadaManualPor: Persona | null;
  motivo: string | null;
  creadaEn: Date;
  actualizadaEn: Date;
  version: number;
}

/** Contexto que la capa de aplicación obtiene de otros módulos y entrega al dominio. */
export interface ContextoSeguridad {
  evacuacionConfirmada: boolean;
  /** REQ-C02: la emergencia de la maniobra sigue vigente (la aplicación la consulta en cada verificación). */
  emergenciaVigente?: boolean;
  ahora: Date;
}

/**
 * Agregado Maniobra — núcleo del proceso crítico RF-06.
 * Todas las reglas RN-02…RN-06 y las transiciones de estado se imponen AQUÍ y solo aquí.
 * La web y el móvil no replican estas reglas: preguntan a la API qué acciones están permitidas.
 */
export class Maniobra extends AggregateRoot {
  private props: ManiobraProps;

  private constructor(props: ManiobraProps) {
    super(props.id, props.version);
    this.props = props;
  }

  static reconstituir(props: ManiobraProps): Maniobra {
    return new Maniobra(props);
  }

  /**
   * P2 paso 1 — Solicitud.
   * @req RF-06 @req RN-01 @req RN-02 @req RN-04 @req RN-13 @req REQ-C02
   */
  static solicitar(input: {
    id: string;
    compuerta: Compuerta;
    aperturaObjetivoPct: number;
    justificacion: string;
    idempotencyKey: string;
    solicitante: Actor;
    contexto: ContextoSeguridad;
    /** REQ-C02: solicitud de maniobra de emergencia (la aplicación ya verificó que la emergencia está vigente). */
    emergencia?: { id: string } | null;
  }): Maniobra {
    const { compuerta, contexto } = input;
    compuerta.exigirDisponibleParaManiobra();
    const objetivo = AperturaPct.de(input.aperturaObjetivoPct);
    const esEmergencia = !!input.emergencia;
    if (esEmergencia && !objetivo.supera(REGLAS_MANIOBRA.LIMITE_APERTURA_SIN_EVACUACION_PCT)) {
      throw new DomainError('VALIDACION', 'Una maniobra de emergencia solo aplica a una apertura mayor a 40 %', { campo: 'emergencia' });
    }
    exigirPasoMaximo(compuerta.apertura, objetivo, esEmergencia);
    exigirAperturaSegura(objetivo, {
      evacuacionConfirmada: contexto.evacuacionConfirmada,
      esEmergencia,
      emergenciaVigente: contexto.emergenciaVigente ?? false,
    });

    const m = new Maniobra({
      id: input.id,
      compuertaId: compuerta.id,
      aperturaAnterior: compuerta.apertura,
      aperturaObjetivo: objetivo,
      estado: 'SOLICITADA',
      modo: 'REMOTO',
      justificacion: input.justificacion,
      idempotencyKey: input.idempotencyKey,
      emergenciaId: input.emergencia?.id ?? null,
      solicitadaPor: { id: input.solicitante.id, nombre: input.solicitante.nombre },
      autorizadaPor: null,
      autorizadaEn: null,
      caudalSimuladoM3s: null,
      simuladaEn: null,
      ejecucionIniciadaEn: null,
      finalizadaEn: null,
      confirmadaManualPor: null,
      motivo: null,
      creadaEn: contexto.ahora,
      actualizadaEn: contexto.ahora,
      version: 0,
    });
    m.emitirCambio(null, contexto.ahora);
    return m;
  }

  // ── Getters ────────────────────────────────────────────────
  get compuertaId() { return this.props.compuertaId; }
  get estado() { return this.props.estado; }
  get modo() { return this.props.modo; }
  get aperturaObjetivo() { return this.props.aperturaObjetivo; }
  get aperturaAnterior() { return this.props.aperturaAnterior; }
  get solicitadaPor() { return this.props.solicitadaPor; }
  get idempotencyKey() { return this.props.idempotencyKey; }
  get emergenciaId() { return this.props.emergenciaId; }
  get esEmergencia(): boolean { return this.props.emergenciaId !== null; }
  get ejecucionIniciadaEn() { return this.props.ejecucionIniciadaEn; }
  get estaActiva(): boolean { return ESTADOS_ACTIVOS.includes(this.props.estado); }

  snapshot(): Readonly<ManiobraProps> {
    return { ...this.props };
  }

  // ── Transiciones ───────────────────────────────────────────

  /** P2 paso 2 — Simulación hidráulica previa (RN-05 la exige para autorizar). */
  registrarSimulacion(caudalM3s: number, ahora: Date): void {
    this.transitar('SIMULADA', ahora);
    this.props.caudalSimuladoM3s = caudalM3s;
    this.props.simuladaEn = ahora;
  }

  /**
   * P2 paso 3 — Autorización por un segundo ingeniero.
   * @req RN-02 @req RN-05 @req RN-06 @req REQ-C02
   */
  autorizar(autorizador: Actor, ctx: ContextoSeguridad): void {
    this.exigirEstado('SIMULADA');
    exigirSegregacion(this.props.solicitadaPor.id, autorizador.id);
    exigirSimulacionVigente(this.props.simuladaEn, ctx.ahora);
    this.exigirApertura(ctx);
    this.transitar('AUTORIZADA', ctx.ahora);
    this.props.autorizadaPor = { id: autorizador.id, nombre: autorizador.nombre };
    this.props.autorizadaEn = ctx.ahora;
  }

  /**
   * P2 paso 4 — Inicio de ejecución: se reserva la compuerta y se envía la orden al actuador.
   * @req RN-02 (última verificación antes de mover el activo físico) @req RN-13
   */
  iniciarEjecucion(compuerta: Compuerta, ctx: ContextoSeguridad): void {
    this.exigirEstado('AUTORIZADA');
    this.exigirMismaCompuerta(compuerta);
    this.exigirApertura(ctx);
    compuerta.reservarParaManiobra(ctx.ahora);
    this.transitar('EN_EJECUCION', ctx.ahora);
    this.props.ejecucionIniciadaEn = ctx.ahora;
  }

  /**
   * P2 paso 5 — ACK del actuador.
   * Si la apertura reportada no coincide con el objetivo, no se da por buena: pasa a apertura manual.
   */
  confirmarEjecucion(compuerta: Compuerta, aperturaReportadaPct: number, ahora: Date): void {
    this.exigirEstado('EN_EJECUCION');
    this.exigirMismaCompuerta(compuerta);
    const reportada = AperturaPct.de(aperturaReportadaPct);
    if (!reportada.igualA(this.props.aperturaObjetivo)) {
      this.marcarRequiereManual(
        `El actuador reportó ${reportada.valor}% y el objetivo era ${this.props.aperturaObjetivo.valor}%`,
        ahora,
      );
      return;
    }
    compuerta.aplicarApertura(this.props.aperturaObjetivo, ahora);
    this.transitar('EJECUTADA', ahora);
    this.props.finalizadaEn = ahora;
  }

  /**
   * P3 — Fallo del canal remoto: timeout, error del actuador o discrepancia.
   * @req RN-14 @req RNF-12
   */
  marcarRequiereManual(motivo: string, ahora: Date): void {
    this.transitar('REQUIERE_MANUAL', ahora);
    this.props.modo = 'MANUAL_RESPALDO';
    this.props.motivo = motivo;
    this.registrar({
      tipo: 'AperturaManualRequerida',
      agregadoId: this.id,
      ocurridoEn: ahora,
      datos: { compuertaId: this.compuertaId, aperturaObjetivoPct: this.props.aperturaObjetivo.valor, motivo },
    });
  }

  /**
   * P3 — El operador de campo abre la compuerta manualmente y confirma la apertura física verificada.
   * Se registra la apertura REAL observada, aunque difiera del objetivo (la realidad física manda);
   * la discrepancia queda anotada en el motivo.
   */
  confirmarManual(compuerta: Compuerta, operador: Actor, aperturaVerificadaPct: number, observaciones: string, ahora: Date): void {
    this.exigirEstado('REQUIERE_MANUAL');
    this.exigirMismaCompuerta(compuerta);
    const verificada = AperturaPct.de(aperturaVerificadaPct);
    compuerta.aplicarApertura(verificada, ahora);
    this.transitar('CONFIRMADA_MANUAL', ahora);
    this.props.confirmadaManualPor = { id: operador.id, nombre: operador.nombre };
    this.props.finalizadaEn = ahora;
    const discrepancia = verificada.igualA(this.props.aperturaObjetivo)
      ? ''
      : ` · DISCREPANCIA: verificada ${verificada.valor}% vs objetivo ${this.props.aperturaObjetivo.valor}%`;
    this.props.motivo = `${this.props.motivo ?? ''} · Operador: ${observaciones}${discrepancia}`.replace(/^ · /, '');
  }

  /**
   * H-04: deja constancia (evento) de que la apertura física confirmada violó RN-02 o RN-04.
   * @req H-04 @req RN-08
   */
  registrarAperturaFisicaFueraDeRegla(motivos: MotivoAperturaFisica[], aperturaPct: number, ahora: Date): void {
    this.registrar({
      tipo: 'AperturaFisicaFueraDeRegla',
      agregadoId: this.id,
      ocurridoEn: ahora,
      datos: { compuertaId: this.props.compuertaId, aperturaPct, motivos },
    });
  }

  rechazar(motivo: string, ahora: Date): void {
    this.transitar('RECHAZADA', ahora);
    this.props.motivo = motivo;
    this.props.finalizadaEn = ahora;
  }

  cancelar(motivo: string, ahora: Date): void {
    this.transitar('CANCELADA', ahora);
    this.props.motivo = motivo;
    this.props.finalizadaEn = ahora;
  }

  /** ¿La ejecución lleva más de `timeoutSeg` sin ACK? (RN-14) */
  sinAckDesdeHace(ahora: Date, timeoutSeg: number): boolean {
    return (
      this.props.estado === 'EN_EJECUCION' &&
      this.props.ejecucionIniciadaEn !== null &&
      ahora.getTime() - this.props.ejecucionIniciadaEn.getTime() >= timeoutSeg * 1000
    );
  }

  /**
   * Acciones que un actor puede ejecutar sobre una maniobra en un estado dado.
   * La API las envía al cliente (`accionesPermitidas`): la interfaz NO decide reglas.
   * Es una función pura para poder usarla también sobre modelos de lectura.
   */
  static accionesPara(estado: EstadoManiobra, solicitanteId: string, actor: Actor): AccionManiobra[] {
    const p = (permiso: string) => actor.permisos.has(permiso);
    const a: AccionManiobra[] = [];
    if (puedeTransitar(estado, 'SIMULADA') && p('MANIOBRA_SIMULAR')) a.push('SIMULAR');
    if (estado === 'SIMULADA' && p('MANIOBRA_AUTORIZAR') && actor.id !== solicitanteId) a.push('AUTORIZAR');
    if (estado === 'AUTORIZADA' && p('MANIOBRA_EJECUTAR')) a.push('EJECUTAR');
    if (puedeTransitar(estado, 'RECHAZADA') && p('MANIOBRA_AUTORIZAR') && actor.id !== solicitanteId) a.push('RECHAZAR');
    if (puedeTransitar(estado, 'CANCELADA') && p('MANIOBRA_CANCELAR')) a.push('CANCELAR');
    if (estado === 'REQUIERE_MANUAL' && p('MANIOBRA_CONFIRMAR_MANUAL')) a.push('CONFIRMAR_MANUAL');
    return a;
  }

  // ── Internos ───────────────────────────────────────────────
  private transitar(destino: EstadoManiobra, ahora: Date): void {
    if (!puedeTransitar(this.props.estado, destino)) {
      throw new DomainError('TRANSICION_INVALIDA', `${this.props.estado} → ${destino} no permitida`, {
        desde: this.props.estado,
        hacia: destino,
      });
    }
    const anterior = this.props.estado;
    this.props.estado = destino;
    this.props.actualizadaEn = ahora;
    this.emitirCambio(anterior, ahora);
  }

  private exigirEstado(esperado: EstadoManiobra): void {
    if (this.props.estado !== esperado) {
      throw new DomainError('TRANSICION_INVALIDA', `Se esperaba ${esperado} y está ${this.props.estado}`, {
        esperado,
        actual: this.props.estado,
      });
    }
  }

  private exigirApertura(ctx: ContextoSeguridad): void {
    exigirAperturaSegura(this.props.aperturaObjetivo, {
      evacuacionConfirmada: ctx.evacuacionConfirmada,
      esEmergencia: this.esEmergencia,
      emergenciaVigente: ctx.emergenciaVigente ?? false,
    });
  }

  private exigirMismaCompuerta(c: Compuerta): void {
    if (c.id !== this.props.compuertaId) {
      throw new DomainError('VALIDACION', 'La compuerta no corresponde a la maniobra');
    }
  }

  private emitirCambio(anterior: EstadoManiobra | null, ahora: Date): void {
    this.registrar({
      tipo: 'ManiobraCambioEstado',
      agregadoId: this.id,
      ocurridoEn: ahora,
      datos: { compuertaId: this.props.compuertaId, anterior, estado: this.props.estado },
    });
  }
}
