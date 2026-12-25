/**
 * Puertos de SALIDA de gate-control: lo que el módulo necesita del mundo exterior.
 * Cada interfaz tiene un adaptador real en infrastructure/out y un doble en __tests__/fakes.
 */
import type { Actor } from '../../../../shared-kernel/domain/actor';
import type { Maniobra } from '../../domain/model/maniobra';
import type { Compuerta } from '../../domain/model/compuerta';
import type { EmergenciaEstructural } from '../../domain/model/emergencia';
import type { EstadoManiobra } from '../../domain/model/maniobra-estado';

export interface ManiobraRepository {
  porId(id: string): Promise<Maniobra | null>;
  porIdempotencyKey(key: string): Promise<Maniobra | null>;
  /** RN-03: maniobra en estado activo de una compuerta (como máximo una). */
  activaDeCompuerta(compuertaId: string): Promise<Maniobra | null>;
  /** RN-14: maniobras EN_EJECUCION iniciadas antes de `limite`. */
  enEjecucionIniciadasAntesDe(limite: Date): Promise<Maniobra[]>;
  /** Inserta o actualiza con bloqueo optimista: si la versión cambió, lanza CONFLICTO_CONCURRENCIA. */
  guardar(m: Maniobra): Promise<void>;
  listar(filtro: FiltroManiobrasVista): Promise<{ items: ManiobraVista[]; total: number }>;
}

export interface FiltroManiobrasVista {
  id?: string;
  compuertaId?: string;
  embalseId?: string;
  estado?: string;
  desde?: Date;
  hasta?: Date;
  pagina: number;
  tamano: number;
}

/** Modelo de lectura (para listas). No es un agregado: no se modifica. */
export interface ManiobraVista {
  id: string;
  compuertaId: string;
  compuertaCodigo: string;
  aperturaAnteriorPct: number;
  aperturaObjetivoPct: number;
  estado: EstadoManiobra;
  modo: 'REMOTO' | 'MANUAL_RESPALDO';
  justificacion: string;
  solicitadaPor: { id: string; nombre: string };
  autorizadaPor: { id: string; nombre: string } | null;
  caudalSimuladoM3s: number | null;
  simuladaEn: Date | null;
  motivo: string | null;
  creadaEn: Date;
  actualizadaEn: Date;
  version: number;
}

export interface CompuertaRepository {
  porId(id: string): Promise<Compuerta | null>;
  guardar(c: Compuerta): Promise<void>;
  listar(embalseId?: string): Promise<CompuertaVista[]>;
}

export interface CompuertaVista {
  id: string;
  codigo: string;
  embalseId: string;
  embalseNombre: string;
  tipo: string;
  aperturaPct: number;
  estado: 'OPERATIVA' | 'EN_MANIOBRA' | 'FUERA_SERVICIO';
  anchoM: number;
  alturaMaxM: number;
  cotaUmbralM: number;
  coefDescarga: number;
  maniobraActivaId: string | null;
  version: number;
}

/** ← identity-access (RFC-001). Exige que quien opera tenga la verificación en dos pasos activa y reciente. */
export interface MfaPort {
  exigirVerificado(actor: Actor): Promise<void>;
}

/** REQ-C02: emergencias estructurales declaradas. */
export interface EmergenciaRepository {
  porId(id: string): Promise<EmergenciaEstructural | null>;
  /** La emergencia vigente (no levantada y sin caducar) del embalse, si existe. */
  vigenteDelEmbalse(embalseId: string, ahora: Date): Promise<EmergenciaEstructural | null>;
  guardar(e: EmergenciaEstructural): Promise<void>;
}

/** Canal de mando hacia la compuerta física (o el simulador). El ACK llega luego por otro adaptador de entrada. */
export interface CompuertaActuatorPort {
  enviarOrden(orden: { maniobraId: string; compuertaId: string; compuertaCodigo: string; aperturaPct: number }): Promise<void>;
}

/** ← risk-alerting. ¿Están confirmadas las evacuaciones de las zonas de riesgo aguas abajo de este embalse? */
export interface EvacuacionStatusPort {
  confirmadaAguasAbajo(embalseId: string): Promise<boolean>;
}

/** ← hydraulic-simulation. */
export interface SimulacionHidraulicaPort {
  simular(compuerta: Compuerta, aperturaPct: number): Promise<ResultadoSimulacion>;
}

export interface ResultadoSimulacion {
  caudalM3s: number;
  [detalle: string]: unknown;
}

export const MANIOBRA_REPOSITORY = Symbol('ManiobraRepository');
export const COMPUERTA_REPOSITORY = Symbol('CompuertaRepository');
export const COMPUERTA_ACTUATOR = Symbol('CompuertaActuatorPort');
export const EVACUACION_STATUS = Symbol('EvacuacionStatusPort');
export const EMERGENCIA_REPOSITORY = Symbol('EmergenciaRepository');
export const SIMULACION_HIDRAULICA = Symbol('SimulacionHidraulicaPort');
