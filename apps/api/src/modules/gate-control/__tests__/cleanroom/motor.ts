/**
 * Motor de PRUEBA ESTADÍSTICA DE USO (certificación Cleanroom) del módulo gate-control.
 *
 * Cleanroom no certifica con pruebas escogidas por quien programó: certifica con una MUESTRA ALEATORIA de
 * usos tomada de un modelo de uso (cadena de Markov por estado de la maniobra) y mide la confiabilidad con
 * un intervalo estadístico. Este motor:
 *   1. genera usos aleatorios con semilla (reproducibles) sobre el agregado REAL `Maniobra` + `Compuerta`;
 *   2. calcula el resultado ESPERADO con un oráculo escrito desde la especificación
 *      (docs/04-especificacion/especificacion-formal.md, predicados SUPERA, PASO_OK, VIGENTE, SIN_ACK y tabla de
 *      transiciones), sin importar ninguna política ni la tabla del dominio;
 *   3. cuenta un FALLO cuando el agregado y el oráculo discrepan, cuando una operación rechazada modifica el
 *      estado, o cuando se rompe una invariante.
 *
 * Límite honesto: prueba el agregado (reglas del dominio). RN-03 (una maniobra activa por compuerta) la impone el
 * caso de uso y la base de datos, así que aquí el motor solo crea una maniobra nueva cuando la anterior terminó.
 */
import { Maniobra } from '../../domain/model/maniobra';
import { Compuerta, type EstadoCompuerta } from '../../domain/model/compuerta';
import { AperturaPct } from '../../domain/model/apertura-pct';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import { ING_A, ING_B, OPERADOR } from '../fakes';

// ── Constantes de la especificación (sección 2 del documento de especificación) ─────────────
const LIM = 40;
const PASO = 20;
const VIG_MS = 15 * 60_000;
const ACK_MS = 30_000;
// REQ-C02 (decisiones D-1 a D-3): tope y paso de emergencia
const TOPE_EMERG = 80;
const PASO_EMERG = 80;

/** Tabla de transiciones TRANSCRITA de la especificación (no importada del dominio). */
const TABLA: Record<string, string[]> = {
  SOLICITADA: ['SIMULADA', 'RECHAZADA', 'CANCELADA'],
  SIMULADA: ['SIMULADA', 'AUTORIZADA', 'RECHAZADA', 'CANCELADA'],
  AUTORIZADA: ['EN_EJECUCION', 'CANCELADA'],
  EN_EJECUCION: ['EJECUTADA', 'REQUIERE_MANUAL'],
  REQUIERE_MANUAL: ['CONFIRMADA_MANUAL'],
  EJECUTADA: [], CONFIRMADA_MANUAL: [], RECHAZADA: [], CANCELADA: [],
};
const TERMINALES = Object.keys(TABLA).filter((e) => TABLA[e].length === 0);

/** Defectos que se inyectan en el ORÁCULO para comprobar que el motor los detecta (equivale a probar un código defectuoso). */
export type Mutante = 'vigencia-inclusiva' | 'paso-cero' | 'limite-inclusivo' | 'sin-segregacion' | 'ack-sin-comparar'
  // REQ-C02: defectos inyectados en el oráculo de emergencia
  | 'sin-tope-emergencia' | 'sin-vigencia-emergencia';

export interface Opciones {
  semilla: number;
  corridas: number;
  pasosMaxPorCorrida?: number;
  mutante?: Mutante;
  /** REQ-C02: incluye declarar/levantar emergencias y solicitar maniobras de emergencia. Sin esto el consumo del generador no cambia (reproduce la muestra de LB-1). */
  conEmergencias?: boolean;
  /** Si se da, recibe una línea por operación (para reproducir y entender un fallo). */
  traza?: (linea: string) => void;
}

export interface Fallo {
  corrida: number;
  paso: number;
  operacion: string;
  motivo: string;
}

export interface Resultado {
  semilla: number;
  corridas: number;
  operaciones: number;
  aceptadas: number;
  rechazadas: number;
  fallos: number;
  corridasConFallo: number;
  porOperacion: Record<string, number>;
  estadosVisitados: string[];
  transicionesCubiertas: string[];
  transicionesPosibles: number;
  primerosFallos: Fallo[];
}

/** Generador pseudoaleatorio con semilla (mulberry32): mismo número → misma muestra. */
export function prng(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Op =
  | 'solicitar' | 'simular' | 'autorizar' | 'iniciar' | 'confirmarEjecucion'
  | 'vigilar' | 'fallo-envio' | 'confirmarManual' | 'rechazar' | 'cancelar';
const TODAS: Op[] = ['solicitar', 'simular', 'autorizar', 'iniciar', 'confirmarEjecucion', 'vigilar', 'fallo-envio', 'confirmarManual', 'rechazar', 'cancelar'];

/** Modelo de uso: probabilidad de la siguiente operación «normal» según el estado de la maniobra. */
const USO: Record<string, [Op | 'tiempo', number][]> = {
  SOLICITADA: [['simular', 0.7], ['cancelar', 0.08], ['rechazar', 0.08], ['autorizar', 0.06], ['tiempo', 0.08]],
  SIMULADA: [['autorizar', 0.6], ['simular', 0.1], ['rechazar', 0.08], ['cancelar', 0.07], ['tiempo', 0.15]],
  AUTORIZADA: [['iniciar', 0.8], ['cancelar', 0.1], ['tiempo', 0.1]],
  EN_EJECUCION: [['confirmarEjecucion', 0.7], ['vigilar', 0.15], ['fallo-envio', 0.08], ['tiempo', 0.07]],
  REQUIERE_MANUAL: [['confirmarManual', 0.9], ['tiempo', 0.1]],
};
const SALTOS_MS = [1_000, 10_000, 29_000, 30_000, 60_000, 300_000, 14 * 60_000 + 59_000, 15 * 60_000, 15 * 60_000 + 1_000, 20 * 60_000];
const APERTURAS = [0, 10, 20, 30, 40, 50, 60, 80, 100];
/** Objetivos «de frontera»: alrededor de 40, de ±20 y valores inválidos. */
const OBJETIVOS_RAROS = [-1, 101, 50.5];

function elegir<T>(r: () => number, pesos: [T, number][]): T {
  let x = r();
  for (const [v, p] of pesos) { if ((x -= p) < 0) return v; }
  return pesos[pesos.length - 1][0];
}

// ── ORÁCULO ───────────────────────────────────────────────────────────────────────────────────
interface Esperado { ok: true; }
interface Rechazo { ok: false; codigos: string[]; }

class Oraculo {
  estado: string | null = null; // null = no hay maniobra
  apertura: number;
  estadoC: EstadoCompuerta;
  objetivo = 0;
  anterior = 0;
  solicitante = '';
  autorizador: string | null = null;
  simuladaMs: number | null = null;
  ejecucionMs: number | null = null;

  constructor(apertura: number, estadoC: EstadoCompuerta, private readonly mutante?: Mutante) {
    this.apertura = apertura;
    this.estadoC = estadoC;
  }

  private supera(o: number): boolean { return this.mutante === 'limite-inclusivo' ? o >= LIM : o > LIM; }
  esEmerg = false;
  private seguro(o: number, evac: boolean): boolean { return this.codigoSeguridad(o, evac, false) === null; }
  /** Código que debe lanzar la regla de apertura (RN-02 y su excepción REQ-C02), o null si la apertura es segura. */
  private codigoSeguridad(o: number, evac: boolean, emV: boolean, esEm = this.esEmerg): string | null {
    if (!this.supera(o) || evac) return null;
    if (!esEm) return 'APERTURA_EXCEDE_LIMITE_SIN_EVACUACION';
    if (!emV && this.mutante !== 'sin-vigencia-emergencia') return 'EMERGENCIA_NO_VIGENTE';
    if (o > TOPE_EMERG && this.mutante !== 'sin-tope-emergencia') return 'APERTURA_EXCEDE_TOPE_EMERGENCIA';
    return null;
  }
  private vigente(ahora: number): boolean {
    if (this.simuladaMs === null) return false;
    const edad = ahora - this.simuladaMs;
    return this.mutante === 'vigencia-inclusiva' ? edad <= VIG_MS : edad < VIG_MS;
  }
  private transicion(destino: string): boolean { return this.estado !== null && TABLA[this.estado].includes(destino); }
  private invalida(destino: string): Rechazo | null { return this.transicion(destino) ? null : { ok: false, codigos: ['TRANSICION_INVALIDA'] }; }

  solicitar(objetivo: number, evac: boolean, esEm = false, emV = false): Esperado | Rechazo {
    const codigos: string[] = [];
    if (this.estadoC === 'FUERA_SERVICIO') codigos.push('COMPUERTA_FUERA_DE_SERVICIO');
    if (!Number.isInteger(objetivo) || objetivo < 0 || objetivo > 100) codigos.push('APERTURA_FUERA_DE_RANGO');
    else {
      if (objetivo === this.apertura && this.mutante !== 'paso-cero') codigos.push('SIN_CAMBIO_DE_APERTURA');
      if (esEm && objetivo <= LIM) codigos.push('VALIDACION');
      if (Math.abs(objetivo - this.apertura) > (esEm ? PASO_EMERG : PASO)) codigos.push('PASO_MAXIMO_EXCEDIDO');
      const cs = this.codigoSeguridad(objetivo, evac, emV, esEm);
      if (cs) codigos.push(cs);
    }
    return codigos.length ? { ok: false, codigos } : { ok: true };
  }
  aplicarSolicitar(objetivo: number, usuario: string, esEm = false): void {
    this.esEmerg = esEm;
    this.estado = 'SOLICITADA'; this.objetivo = objetivo; this.anterior = this.apertura;
    this.solicitante = usuario; this.autorizador = null; this.simuladaMs = null; this.ejecucionMs = null;
  }

  simular(): Esperado | Rechazo { return this.invalida('SIMULADA') ?? { ok: true }; }
  aplicarSimular(ahora: number): void { this.estado = 'SIMULADA'; this.simuladaMs = ahora; }

  autorizar(usuario: string, ahora: number, evac: boolean, emV = false): Esperado | Rechazo {
    const inv = this.invalida('AUTORIZADA');
    if (inv) return inv;
    const codigos: string[] = [];
    if (usuario === this.solicitante && this.mutante !== 'sin-segregacion') codigos.push('SEGREGACION_FUNCIONES');
    if (!this.vigente(ahora)) codigos.push('SIMULACION_REQUERIDA');
    const cs = this.codigoSeguridad(this.objetivo, evac, emV);
    if (cs) codigos.push(cs);
    return codigos.length ? { ok: false, codigos } : { ok: true };
  }
  aplicarAutorizar(usuario: string): void { this.estado = 'AUTORIZADA'; this.autorizador = usuario; }

  iniciar(evac: boolean, emV = false): Esperado | Rechazo {
    const inv = this.invalida('EN_EJECUCION');
    if (inv) return inv;
    const codigos: string[] = [];
    const cs = this.codigoSeguridad(this.objetivo, evac, emV);
    if (cs) codigos.push(cs);
    if (this.estadoC === 'FUERA_SERVICIO') codigos.push('COMPUERTA_FUERA_DE_SERVICIO');
    return codigos.length ? { ok: false, codigos } : { ok: true };
  }
  aplicarIniciar(ahora: number): void { this.estado = 'EN_EJECUCION'; this.estadoC = 'EN_MANIOBRA'; this.ejecucionMs = ahora; }

  confirmarEjecucion(reportada: number): Esperado | Rechazo {
    const inv = this.invalida('EJECUTADA');
    if (inv) return inv;
    if (!Number.isInteger(reportada) || reportada < 0 || reportada > 100) return { ok: false, codigos: ['APERTURA_FUERA_DE_RANGO'] };
    return { ok: true };
  }
  aplicarConfirmarEjecucion(reportada: number): void {
    if (reportada === this.objetivo || this.mutante === 'ack-sin-comparar') {
      this.estado = 'EJECUTADA'; this.apertura = this.objetivo; this.estadoC = 'OPERATIVA';
    } else {
      this.estado = 'REQUIERE_MANUAL'; // la discrepancia NO se da por buena: la compuerta sigue EN_MANIOBRA
    }
  }

  /** Fallo de envío o vigilante: ambos son «marcarRequiereManual» sobre una ejecución en curso. */
  aManual(): Esperado | Rechazo { return this.invalida('REQUIERE_MANUAL') ?? { ok: true }; }
  aplicarAManual(): void { this.estado = 'REQUIERE_MANUAL'; }
  sinAck(ahora: number): boolean { return this.estado === 'EN_EJECUCION' && this.ejecucionMs !== null && ahora - this.ejecucionMs >= ACK_MS; }

  confirmarManual(verificada: number): Esperado | Rechazo {
    const inv = this.invalida('CONFIRMADA_MANUAL');
    if (inv) return inv;
    if (!Number.isInteger(verificada) || verificada < 0 || verificada > 100) return { ok: false, codigos: ['APERTURA_FUERA_DE_RANGO'] };
    return { ok: true };
  }
  aplicarConfirmarManual(verificada: number): void { this.estado = 'CONFIRMADA_MANUAL'; this.apertura = verificada; this.estadoC = 'OPERATIVA'; }

  cerrar(destino: 'RECHAZADA' | 'CANCELADA'): Esperado | Rechazo { return this.invalida(destino) ?? { ok: true }; }
  aplicarCerrar(destino: string): void { this.estado = destino; }
  get terminada(): boolean { return this.estado === null || TERMINALES.includes(this.estado); }
}

// ── EJECUCIÓN ─────────────────────────────────────────────────────────────────────────────────
const T0 = Date.parse('2026-12-06T10:00:00Z');
const USUARIOS = [ING_A, ING_B];

function codigoDe(fn: () => void): string | null {
  try { fn(); return null; } catch (e) {
    if (e instanceof DomainError) return e.codigo;
    return `EXCEPCION_NO_PREVISTA: ${String(e)}`;
  }
}

export function ejecutarUsoEstadistico(op: Opciones): Resultado {
  const r = prng(op.semilla);
  const pasosMax = op.pasosMaxPorCorrida ?? 40;
  const res: Resultado = {
    semilla: op.semilla, corridas: op.corridas, operaciones: 0, aceptadas: 0, rechazadas: 0, fallos: 0, corridasConFallo: 0,
    porOperacion: {}, estadosVisitados: [], transicionesCubiertas: [], transicionesPosibles: 0, primerosFallos: [],
  };
  const visitados = new Set<string>();
  const cubiertas = new Set<string>();
  res.transicionesPosibles = Object.values(TABLA).reduce((n, d) => n + d.length, 0);

  for (let corrida = 0; corrida < op.corridas; corrida++) {
    const aperturaInicial = APERTURAS[Math.floor(r() * APERTURAS.length)];
    const estadoC: EstadoCompuerta = r() < 0.03 ? 'FUERA_SERVICIO' : 'OPERATIVA';
    const compuerta = Compuerta.reconstituir({
      id: 'cmp-1', codigo: 'RC-CA1', embalseId: 'emb-1', apertura: AperturaPct.de(aperturaInicial), estado: estadoC,
      anchoM: 12, alturaMaxM: 8, cotaUmbralM: 100, coefDescarga: 0.61, version: 0,
    });
    const orac = new Oraculo(aperturaInicial, estadoC, op.mutante);
    let evac = r() < 0.5;
    let emV = false; // REQ-C02: emergencia declarada y vigente
    let ahora = T0;
    let man: Maniobra | null = null;
    let maniobrasCreadas = 0;
    let fallosCorrida = 0;
    const fallar = (paso: number, operacion: string, motivo: string) => {
      res.fallos += 1; fallosCorrida += 1;
      if (res.primerosFallos.length < 5) res.primerosFallos.push({ corrida, paso, operacion, motivo });
    };

    for (let paso = 0; paso < pasosMax; paso++) {
      if (r() < 0.08) evac = !evac; // el entorno cambia la evacuación en cualquier momento
      if (op.conEmergencias && r() < 0.1) emV = !emV; // se declara o caduca/levanta una emergencia
      const ctx = () => ({ evacuacionConfirmada: evac, emergenciaVigente: emV, ahora: new Date(ahora) });

      // Elección de la operación según el modelo de uso (80 %) o ruido uniforme (20 %: uso erróneo)
      let operacion: Op | 'tiempo';
      if (orac.terminada) {
        if (maniobrasCreadas >= 3 || (maniobrasCreadas > 0 && r() < 0.4)) break;
        operacion = 'solicitar';
      } else if (r() < 0.2) { const ruido = TODAS.filter((x) => x !== 'solicitar'); operacion = ruido[Math.floor(r() * ruido.length)]; } // RN-03 (una activa por compuerta) la impone el caso de uso, no el agregado
      else operacion = elegir(r, USO[orac.estado as string]);

      if (operacion === 'tiempo') { ahora += SALTOS_MS[Math.floor(r() * SALTOS_MS.length)]; continue; }
      if (r() < 0.25) ahora += SALTOS_MS[Math.floor(r() * SALTOS_MS.length)]; // el tiempo pasa también entre operaciones

      const antesM = man ? JSON.stringify(man.snapshot()) : '';
      const antesC = JSON.stringify(compuerta.snapshot());
      const estadoAntes = orac.estado;
      let esperado: Esperado | Rechazo;
      let real: string | null;
      let aplicar: () => void = () => undefined;
      const usuarioAleatorio = () => USUARIOS[r() < 0.5 ? 0 : 1];

      switch (operacion) {
        case 'solicitar': {
          const raro = r() < 0.04;
          const esEm = !!op.conEmergencias && r() < 0.4;
          const obj = raro
            ? OBJETIVOS_RAROS[Math.floor(r() * OBJETIVOS_RAROS.length)]
            : r() < 0.5
              ? Math.max(0, Math.min(100, orac.apertura + [-20, -19, -1, 1, 19, 20, 21, 25, 0][Math.floor(r() * 9)]))
              : [30, 40, 41, 60, 80, 100][Math.floor(r() * 6)];
          const u = usuarioAleatorio();
          esperado = orac.solicitar(obj, evac, esEm, emV);
          let creada: Maniobra | null = null;
          real = codigoDe(() => {
            creada = Maniobra.solicitar({ id: `man-${corrida}-${maniobrasCreadas}`, compuerta, aperturaObjetivoPct: obj, justificacion: 'uso estadístico', idempotencyKey: `k-${corrida}-${maniobrasCreadas}`, solicitante: u, contexto: ctx(), emergencia: esEm ? { id: 'em-1' } : null });
          });
          aplicar = () => { man = creada; maniobrasCreadas += 1; orac.aplicarSolicitar(obj, u.id, esEm); };
          break;
        }
        case 'simular':
          esperado = orac.simular();
          real = man ? codigoDe(() => man!.registrarSimulacion(120, new Date(ahora))) : 'SIN_MANIOBRA';
          aplicar = () => orac.aplicarSimular(ahora);
          break;
        case 'autorizar': {
          const u = r() < 0.3 && orac.solicitante ? (USUARIOS.find((x) => x.id === orac.solicitante) ?? ING_A) : (USUARIOS.find((x) => x.id !== orac.solicitante) ?? ING_B);
          esperado = orac.autorizar(u.id, ahora, evac, emV);
          real = man ? codigoDe(() => man!.autorizar(u, ctx())) : 'SIN_MANIOBRA';
          aplicar = () => orac.aplicarAutorizar(u.id);
          break;
        }
        case 'iniciar':
          esperado = orac.iniciar(evac, emV);
          real = man ? codigoDe(() => man!.iniciarEjecucion(compuerta, ctx())) : 'SIN_MANIOBRA';
          aplicar = () => orac.aplicarIniciar(ahora);
          break;
        case 'confirmarEjecucion': {
          const rep = r() < 0.8 ? orac.objetivo : [0, 20, 40, 60, 100, -5, 150][Math.floor(r() * 7)];
          esperado = orac.confirmarEjecucion(rep);
          real = man ? codigoDe(() => man!.confirmarEjecucion(compuerta, rep, new Date(ahora))) : 'SIN_MANIOBRA';
          aplicar = () => orac.aplicarConfirmarEjecucion(rep);
          break;
        }
        case 'vigilar': {
          // El vigilante (RN-14) solo actúa si venció la espera del ACK.
          const debe = orac.sinAck(ahora);
          const realDebe = man ? man.sinAckDesdeHace(new Date(ahora), 30) : false;
          if (debe !== realDebe) fallar(paso, 'vigilar', `sinAckDesdeHace real=${realDebe} esperado=${debe}`);
          esperado = debe ? orac.aManual() : { ok: true };
          real = debe && man ? codigoDe(() => man!.marcarRequiereManual('sin ACK', new Date(ahora))) : null;
          if (debe) aplicar = () => orac.aplicarAManual();
          else esperado = { ok: false, codigos: ['(sin acción)'] };
          break;
        }
        case 'fallo-envio':
          esperado = orac.aManual();
          real = man ? codigoDe(() => man!.marcarRequiereManual('actuador caído', new Date(ahora))) : 'SIN_MANIOBRA';
          aplicar = () => orac.aplicarAManual();
          break;
        case 'confirmarManual': {
          const v = r() < 0.7 ? orac.objetivo : [0, 20, 40, 60, 100, 101][Math.floor(r() * 6)];
          esperado = orac.confirmarManual(v);
          real = man ? codigoDe(() => man!.confirmarManual(compuerta, OPERADOR, v, 'verificada en campo', new Date(ahora))) : 'SIN_MANIOBRA';
          aplicar = () => orac.aplicarConfirmarManual(v);
          break;
        }
        case 'rechazar':
        case 'cancelar': {
          const dest = operacion === 'rechazar' ? 'RECHAZADA' : 'CANCELADA';
          esperado = orac.cerrar(dest);
          real = man ? codigoDe(() => (operacion === 'rechazar' ? man!.rechazar('uso', new Date(ahora)) : man!.cancelar('uso', new Date(ahora)))) : 'SIN_MANIOBRA';
          aplicar = () => orac.aplicarCerrar(dest);
          break;
        }
      }

      res.operaciones += 1;
      res.porOperacion[operacion] = (res.porOperacion[operacion] ?? 0) + 1;
      op.traza?.(`corrida ${corrida} paso ${paso} ${operacion} evac=${evac} oráculo=${orac.estado}/${orac.apertura}/${orac.estadoC} real=${man?.estado}/${compuerta.apertura.valor}/${compuerta.estado} resultado=${real ?? 'aceptada'}`);
      const accion = operacion === 'vigilar' && !(esperado!.ok) && (esperado as Rechazo).codigos[0] === '(sin acción)';
      if (!accion) {
        if (esperado!.ok) {
          res.aceptadas += 1;
          if (real !== null) fallar(paso, operacion, `se esperaba aceptar y el dominio rechazó con ${real}`);
          else { aplicar(); cubiertas.add(operacion === 'solicitar' ? `NINGUNA>${orac.estado}` : `${estadoAntes}>${orac.estado}`); }
        } else {
          res.rechazadas += 1;
          const codigos = (esperado as Rechazo).codigos;
          if (real === null) fallar(paso, operacion, `se esperaba rechazar (${codigos.join(' o ')}) y el dominio aceptó`);
          else if (!codigos.includes(real)) fallar(paso, operacion, `código ${real} no está entre los esperados (${codigos.join(', ')})`);
          // I2: una operación rechazada no cambia nada
          const despuesM = man ? JSON.stringify(man.snapshot()) : '';
          if (operacion !== 'solicitar' && despuesM !== antesM) fallar(paso, operacion, 'una operación rechazada modificó la maniobra');
          if (JSON.stringify(compuerta.snapshot()) !== antesC) fallar(paso, operacion, 'una operación rechazada modificó la compuerta');
        }
      }

      // Comparación de estado y invariantes
      if (man) {
        const s = man.snapshot();
        if (man.estado !== orac.estado) fallar(paso, operacion, `estado ${man.estado} ≠ esperado ${orac.estado}`);
        if (compuerta.apertura.valor !== orac.apertura) fallar(paso, operacion, `apertura ${compuerta.apertura.valor} ≠ esperada ${orac.apertura}`);
        if (compuerta.estado !== orac.estadoC) fallar(paso, operacion, `estado de compuerta ${compuerta.estado} ≠ esperado ${orac.estadoC}`);
        const enMan = man.estado === 'EN_EJECUCION' || man.estado === 'REQUIERE_MANUAL';
        if ((compuerta.estado === 'EN_MANIOBRA') !== enMan) fallar(paso, operacion, 'INV-06: estado de compuerta incoherente con la maniobra');
        if (s.autorizadaPor && s.autorizadaPor.id === s.solicitadaPor.id) fallar(paso, operacion, 'INV-04: autorizó quien solicitó');
        if (Math.abs(s.aperturaObjetivo.valor - s.aperturaAnterior.valor) > (man.esEmergencia ? PASO_EMERG : PASO) || s.aperturaObjetivo.valor === s.aperturaAnterior.valor) fallar(paso, operacion, 'INV-08: paso fuera de regla');
        if (estadoAntes !== 'EN_EJECUCION' && man.estado === 'EN_EJECUCION' && s.aperturaObjetivo.valor > LIM && !evac && !(man.esEmergencia && emV && s.aperturaObjetivo.valor <= TOPE_EMERG)) fallar(paso, operacion, 'P-01: inició sobre 40 % sin evacuación ni emergencia vigente dentro del tope');
        visitados.add(man.estado);
      }
    }
    if (fallosCorrida > 0) res.corridasConFallo += 1;
  }
  res.estadosVisitados = [...visitados].sort();
  res.transicionesCubiertas = [...cubiertas].sort();
  return res;
}

// ── ESTADÍSTICA DE CERTIFICACIÓN ──────────────────────────────────────────────────────────────
/** P(X ≤ f) con X ~ Binomial(n, p), en escala logarítmica para que no se desborde con n grande. */
function cdfBinomial(f: number, n: number, p: number): number {
  if (p <= 0) return 1;
  if (p >= 1) return f >= n ? 1 : 0;
  let total = 0;
  for (let k = 0; k <= f; k++) {
    let lnC = 0;
    for (let i = 1; i <= k; i++) lnC += Math.log((n - k + i) / i);
    total += Math.exp(lnC + k * Math.log(p) + (n - k) * Math.log(1 - p));
  }
  return total;
}

/**
 * Cota superior EXACTA (Clopper-Pearson, unilateral) de la probabilidad de fallo por unidad de muestra,
 * dados f fallos en n unidades, con la confianza indicada. Con f = 0 vale 1 − (1 − confianza)^(1/n).
 */
export function cotaSuperiorFallo(f: number, n: number, confianza = 0.95): number {
  const alfa = 1 - confianza;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if (cdfBinomial(f, n, mid) > alfa) lo = mid; else hi = mid;
  }
  return hi;
}

/** Confiabilidad certificada (cota inferior) de una unidad de muestra. */
export const confiabilidadCertificada = (f: number, n: number, confianza = 0.95): number => 1 - cotaSuperiorFallo(f, n, confianza);
