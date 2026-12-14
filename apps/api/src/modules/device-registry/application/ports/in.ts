import type { Actor } from '../../../../shared-kernel/domain/actor';
import type { ConfigDispositivoInput, RegistrarDispositivoInput } from '@aquadam/contracts';
import type { DispositivoVista } from './out';

export interface GestionDispositivos {
  listar(actor: Actor): Promise<DispositivoVista[]>;
  registrar(i: RegistrarDispositivoInput, actor: Actor): Promise<{ dispositivo: DispositivoVista; clave: string }>;
  rotarClave(id: string, actor: Actor): Promise<{ dispositivo: DispositivoVista; clave: string }>;
  revocar(id: string, actor: Actor): Promise<DispositivoVista>;
  /** Cambia los ajustes remotos del equipo (intervalo, pausa, calibración). El equipo los aplica al consultar. */
  configurar(id: string, config: ConfigDispositivoInput, actor: Actor): Promise<DispositivoVista>;
}

/** Lo que el equipo descarga (ya autenticado por firma). */
export interface ConfigRemota extends ConfigDispositivoInput {
  version: number;
  /** Hora del servidor (ms Unix): permite al equipo detectar si su reloj está desfasado. */
  horaServidorMs: number;
}
export interface ConfiguracionRemota {
  paraDispositivo(codigo: string): Promise<ConfigRemota>;
}

export interface PeticionFirmada {
  dispositivo: string; // X-Device-Id = código del dispositivo
  ts: number;
  nonce: string;
  firma: string;
  cuerpo: string;
}

/** Resultado: Actor técnico del dispositivo, o null si el código no es de un dispositivo registrado (camino heredado). */
export interface AutenticacionDispositivos {
  autenticar(p: PeticionFirmada): Promise<Actor | null>;
}

export const GESTION_DISPOSITIVOS = Symbol('GestionDispositivos');
export const CONFIGURACION_REMOTA = Symbol('ConfiguracionRemota');
export const AUTENTICACION_DISPOSITIVOS = Symbol('AutenticacionDispositivos');
