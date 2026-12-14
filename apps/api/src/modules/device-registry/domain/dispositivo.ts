import { DomainError } from '../../../shared-kernel/domain/domain-error';

/**
 * Dispositivos de campo (RF-15). Jerarquía de gestión:
 *   Sitio (embalse) → Dispositivo (equipo físico con clave propia) → Canal (sensor que le pertenece).
 * Reglas:
 *   RN-D1  Solo un dispositivo ACTIVO envía datos; REVOCADO es definitivo.
 *   RN-D2  Un dispositivo solo envía lecturas de SUS canales (no puede hablar por otro sensor).
 *   RN-D3  Rotar la clave invalida la anterior de inmediato (sube la versión).
 *   RN-D4  Una petición firmada no se acepta dos veces (nonce) ni fuera de la ventana de tiempo.
 * TS puro: sin dependencias de framework ni de infraestructura.
 */
export type EstadoDispositivo = 'ACTIVO' | 'REVOCADO';

export interface DispositivoEstado {
  readonly estado: EstadoDispositivo;
  readonly claveVersion: number;
}

/** @req RN-D1 */
export function exigirActivo(d: DispositivoEstado & { codigo: string }): void {
  if (d.estado !== 'ACTIVO') throw new DomainError('DISPOSITIVO_REVOCADO', `Dispositivo ${d.codigo} revocado`, { dispositivo: d.codigo });
}

/** @req RN-D3 — la versión nueva invalida la clave anterior. */
export function siguienteVersion(d: DispositivoEstado & { codigo: string }): number {
  exigirActivo(d);
  return d.claveVersion + 1;
}

/** Códigos (de canal) que el dispositivo intentó enviar sin tenerlos asignados. @req RN-D2 */
export function canalesAjenos(enviados: readonly string[], propios: ReadonlySet<string>): string[] {
  return [...new Set(enviados.filter((c) => !propios.has(c)))];
}

/** Los códigos de canal del registro no pueden repetirse entre sí. */
export function validarCanalesUnicos(codigos: readonly string[]): void {
  const vistos = new Set<string>();
  for (const c of codigos) {
    const k = c.toLowerCase();
    if (vistos.has(k)) throw new DomainError('DISPOSITIVO_DUPLICADO', `Canal repetido: ${c}`, { codigo: c });
    vistos.add(k);
  }
}

/**
 * Memoria de nonces recientes: una petición firmada solo vale una vez dentro de la ventana de tiempo.
 * Vive en memoria de la instancia (una sola API por ahora; con varias habría que moverla a Redis o a la BD).
 * @req RN-D4
 */
export class RegistroNonces {
  private readonly vistos = new Map<string, number>();

  constructor(private readonly ttlMs: number) {}

  /** true si el nonce es nuevo (y lo recuerda); false si ya se había usado. */
  usar(dispositivo: string, nonce: string, ahora: number): boolean {
    this.purgar(ahora);
    const k = `${dispositivo}:${nonce}`;
    if (this.vistos.has(k)) return false;
    this.vistos.set(k, ahora + this.ttlMs);
    return true;
  }

  private purgar(ahora: number): void {
    for (const [k, vence] of this.vistos) if (vence <= ahora) this.vistos.delete(k);
  }
}
