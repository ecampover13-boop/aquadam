/**
 * Puertos de ENTRADA de gate-control: la API pública del módulo.
 * Los adaptadores de entrada (HTTP, jobs, ACK del actuador) y otros módulos SOLO pueden usar esto.
 */
import type { Actor } from '../../../../shared-kernel/domain/actor';
import type { Maniobra } from '../../domain/model/maniobra';
import type { EmergenciaEstructural } from '../../domain/model/emergencia';
import type { CompuertaVista, FiltroManiobrasVista, ManiobraVista, ResultadoSimulacion } from './out';

export interface SolicitarManiobraCmd {
  compuertaId: string;
  aperturaObjetivoPct: number;
  justificacion: string;
  idempotencyKey: string;
  /** REQ-C02 */
  emergencia?: boolean;
}

export interface ConfirmarEjecucionCmd {
  maniobraId: string;
  exito: boolean;
  aperturaReportadaPct: number;
  mensaje?: string;
}

export interface ConfirmarManualCmd {
  maniobraId: string;
  aperturaVerificadaPct: number;
  observaciones: string;
}

export interface SolicitarManiobra {
  ejecutar(cmd: SolicitarManiobraCmd, actor: Actor): Promise<Maniobra>;
}
export interface SimularManiobra {
  ejecutar(maniobraId: string, actor: Actor): Promise<{ maniobra: Maniobra; simulacion: ResultadoSimulacion }>;
}
export interface AutorizarManiobra {
  ejecutar(maniobraId: string, actor: Actor): Promise<Maniobra>;
}
export interface EjecutarManiobra {
  ejecutar(maniobraId: string, actor: Actor): Promise<Maniobra>;
}
export interface ConfirmarEjecucion {
  ejecutar(cmd: ConfirmarEjecucionCmd, actor: Actor): Promise<Maniobra>;
}
export interface ConfirmarAperturaManual {
  ejecutar(cmd: ConfirmarManualCmd, actor: Actor): Promise<Maniobra>;
}
export interface CerrarManiobra {
  ejecutar(maniobraId: string, accion: 'RECHAZAR' | 'CANCELAR', motivo: string, actor: Actor): Promise<Maniobra>;
}
/** REQ-C02 */
export interface DeclararEmergencia {
  ejecutar(cmd: { embalseId: string; justificacion: string }, actor: Actor): Promise<EmergenciaEstructural>;
}
export interface LevantarEmergencia {
  ejecutar(emergenciaId: string, motivo: string, actor: Actor): Promise<EmergenciaEstructural>;
}
export interface ConsultarEmergencia {
  vigenteDelEmbalse(embalseId: string, actor: Actor): Promise<EmergenciaEstructural | null>;
}
export interface VigilarManiobras {
  ejecutar(): Promise<{ revisadas: number; pasadasAManual: string[] }>;
}
export interface ConsultarManiobras {
  listar(filtro: FiltroManiobrasVista, actor: Actor): Promise<{ items: (ManiobraVista & { accionesPermitidas: string[] })[]; total: number }>;
  porId(id: string, actor: Actor): Promise<ManiobraVista & { accionesPermitidas: string[] }>;
}
export interface ConsultarCompuertas {
  listar(actor: Actor, embalseId?: string): Promise<CompuertaVista[]>;
  /** Simulación exploratoria sin crear maniobra (pantalla de simulación). */
  simularApertura(compuertaId: string, aperturaPct: number, actor: Actor): Promise<ResultadoSimulacion>;
}

export const SOLICITAR_MANIOBRA = Symbol('SolicitarManiobra');
export const SIMULAR_MANIOBRA = Symbol('SimularManiobra');
export const AUTORIZAR_MANIOBRA = Symbol('AutorizarManiobra');
export const EJECUTAR_MANIOBRA = Symbol('EjecutarManiobra');
export const CONFIRMAR_EJECUCION = Symbol('ConfirmarEjecucion');
export const CONFIRMAR_APERTURA_MANUAL = Symbol('ConfirmarAperturaManual');
export const CERRAR_MANIOBRA = Symbol('CerrarManiobra');
export const DECLARAR_EMERGENCIA = Symbol('DeclararEmergencia');
export const LEVANTAR_EMERGENCIA = Symbol('LevantarEmergencia');
export const CONSULTAR_EMERGENCIA = Symbol('ConsultarEmergencia');
export const VIGILAR_MANIOBRAS = Symbol('VigilarManiobras');
export const CONSULTAR_MANIOBRAS = Symbol('ConsultarManiobras');
export const CONSULTAR_COMPUERTAS = Symbol('ConsultarCompuertas');
