import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import { DomainError } from '../../shared-kernel/domain/domain-error';
import { actorSistema } from '../../shared-kernel/domain/actor';
import { env } from '../config/env';
import { AUTENTICACION_DISPOSITIVOS, type AutenticacionDispositivos } from '../../modules/device-registry/application/ports/in';

/**
 * Autentica dispositivos de campo (sensores y actuador) con HMAC-SHA256 sobre el cuerpo crudo.
 * Cabeceras: X-Device-Id, X-Timestamp (epoch ms), X-Signature = hex(HMAC(secret, `${timestamp}.${body}`)).
 * Rechaza firmas de más de 60 s (protección ante repetición).
 */
abstract class FirmaHmacGuard implements CanActivate {
  protected abstract readonly secretKey: 'INGEST_HMAC_SECRET' | 'ACTUATOR_HMAC_SECRET';
  protected abstract readonly permisos: string[];

  canActivate(ctx: ExecutionContext): boolean | Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<Request & { rawBody?: Buffer; actor?: unknown }>();
    const firma = req.header('x-signature');
    const ts = Number(req.header('x-timestamp'));
    const dispositivo = req.header('x-device-id') ?? 'desconocido';
    if (!firma || !/^[0-9a-f]{64}$/.test(firma) || !Number.isFinite(ts) || Math.abs(Date.now() - ts) > 60_000) {
      throw new DomainError('FIRMA_DISPOSITIVO_INVALIDA', 'Firma ausente, mal formada o vencida', { dispositivo });
    }
    const cuerpo = req.rawBody?.toString('utf8') ?? '';
    const esperada = createHmac('sha256', env()[this.secretKey]).update(`${ts}.${cuerpo}`).digest();
    if (!timingSafeEqual(esperada, Buffer.from(firma, 'hex'))) {
      throw new DomainError('FIRMA_DISPOSITIVO_INVALIDA', 'Firma no coincide', { dispositivo });
    }
    req.actor = actorSistema(`dispositivo:${dispositivo}`, this.permisos);
    return true;
  }
}

/**
 * Sensores que envían lecturas (RF-15). Dos caminos:
 *  1. Dispositivo REGISTRADO (X-Device-Id = su código): clave propia, nonce (X-Nonce), revocable y limitado a sus canales.
 *  2. Camino heredado con el secreto compartido (INGEST_HMAC_SECRET): solo si INGEST_SECRETO_COMPARTIDO=true (por defecto,
 *     para el simulador). Un código de dispositivo registrado NUNCA puede usar el camino heredado.
 */
@Injectable()
export class SensorSignatureGuard extends FirmaHmacGuard {
  protected readonly secretKey = 'INGEST_HMAC_SECRET' as const;
  protected readonly permisos = ['LECTURAS_INGESTAR'];

  constructor(@Inject(AUTENTICACION_DISPOSITIVOS) private readonly dispositivos: AutenticacionDispositivos) {
    super();
  }

  override async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<Request & { rawBody?: Buffer; actor?: unknown }>();
    const actor = await this.dispositivos.autenticar({
      dispositivo: req.header('x-device-id') ?? '',
      ts: Number(req.header('x-timestamp')),
      nonce: req.header('x-nonce') ?? '',
      firma: req.header('x-signature') ?? '',
      cuerpo: req.rawBody?.toString('utf8') ?? '',
    });
    if (actor) {
      req.actor = actor;
      return true;
    }
    if (!env().INGEST_SECRETO_COMPARTIDO) {
      throw new DomainError('FIRMA_DISPOSITIVO_INVALIDA', 'Dispositivo no registrado y el secreto compartido está desactivado', { dispositivo: req.header('x-device-id') ?? 'desconocido' });
    }
    return await super.canActivate(ctx);
  }
}

/** Actuador de compuertas que confirma (ACK) una orden. */
@Injectable()
export class ActuatorSignatureGuard extends FirmaHmacGuard {
  protected readonly secretKey = 'ACTUATOR_HMAC_SECRET' as const;
  protected readonly permisos = ['MANIOBRA_ACK'];
}
