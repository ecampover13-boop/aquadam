import { createHmac } from 'node:crypto';
import type { GeneradorClave } from '../../application/ports/out';

/**
 * clave = HMAC-SHA256(INGEST_HMAC_SECRET, "dispositivo:<id>:<versión>") en hex (64 caracteres).
 * No se guarda nada: la BD no contiene claves de dispositivos y rotar es subir la versión.
 * Quien tenga el secreto del servidor puede derivar cualquier clave: protéjalo como una clave maestra.
 */
export class ClaveDerivadaHmac implements GeneradorClave {
  constructor(private readonly secretoMaestro: string) {}

  derivar(dispositivoId: string, version: number): string {
    return createHmac('sha256', this.secretoMaestro).update(`dispositivo:${dispositivoId}:${version}`).digest('hex');
  }
}
