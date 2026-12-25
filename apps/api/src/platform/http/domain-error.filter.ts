import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Inject, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { MENSAJES_ERROR, type CodigoError, type ErrorApi } from '@aquadam/contracts';
import { esDomainError } from '../../shared-kernel/domain/domain-error';
import { AUDIT_TRAIL, type AuditTrailPort } from '../../shared-kernel/application/ports';
import type { Actor } from '../../shared-kernel/domain/actor';

/** Errores que además se auditan como intento DENEGADO (RF-10, 14.6: eventos de seguridad). */
const AUDITABLES = new Set<string>([
  'PERMISO_DENEGADO',
  'SEGREGACION_FUNCIONES',
  'APERTURA_EXCEDE_LIMITE_SIN_EVACUACION',
  'PASO_MAXIMO_EXCEDIDO',
  'EMERGENCIA_NO_VIGENTE',
  'MFA_REQUERIDO',
  'MFA_NO_VERIFICADA',
  'MFA_CODIGO_INVALIDO',
  'MFA_BLOQUEADO',
  'APERTURA_EXCEDE_TOPE_EMERGENCIA',
  'FIRMA_DISPOSITIVO_INVALIDA',
  'AUTOGESTION_NO_PERMITIDA',
]);

/**
 * Filtro global (RF-09, 14.6):
 *  - traduce errores de dominio al catálogo { codigo, mensaje, traceId }
 *  - NUNCA devuelve stack traces, SQL ni mensajes técnicos
 *  - registra el detalle técnico solo en el log del servidor
 */
@Catch()
export class DomainErrorFilter implements ExceptionFilter {
  private readonly log = new Logger('Errores');

  constructor(@Inject(AUDIT_TRAIL) private readonly audit: AuditTrailPort) {}

  async catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<Request & { traceId?: string; actor?: Actor }>();
    const res = ctx.getResponse<Response>();
    const traceId = req.traceId ?? 'sin-trace';

    let codigo: CodigoError = 'ERROR_INTERNO';
    let campos: Record<string, string> | undefined;

    if (esDomainError(exception)) {
      codigo = (exception.codigo in MENSAJES_ERROR ? exception.codigo : 'ERROR_INTERNO') as CodigoError;
      campos = exception.detalle['campos'] as Record<string, string> | undefined;
      this.log.warn({ traceId, codigo, tecnico: exception.message, ruta: req.path });

      if (AUDITABLES.has(codigo) && req.actor && !exception.auditado) {
        await this.audit
          .registrar({
            actor: req.actor,
            accion: `${req.method} ${req.route?.path ?? req.path}`,
            entidad: 'HTTP',
            entidadId: null,
            resultado: 'DENEGADO',
            detalle: { codigo, traceId },
          })
          .catch(() => undefined);
      }
    } else if (exception instanceof HttpException) {
      const s = exception.getStatus();
      codigo = s === 404 ? 'NO_ENCONTRADO' : s === 429 ? 'DEMASIADAS_SOLICITUDES' : s < 500 ? 'VALIDACION' : 'ERROR_INTERNO';
      this.log.warn({ traceId, status: s, ruta: req.path });
    } else {
      this.log.error({ traceId, err: exception instanceof Error ? exception.stack : String(exception) }, 'Error no controlado');
    }

    const cuerpo: ErrorApi = { codigo, mensaje: MENSAJES_ERROR[codigo].mensaje, traceId, ...(campos ? { campos } : {}) };
    res.status(MENSAJES_ERROR[codigo].http).json(cuerpo);
  }
}
