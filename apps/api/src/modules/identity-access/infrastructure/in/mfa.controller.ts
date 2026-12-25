import { Body, Controller, Get, HttpCode, Inject, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CodigoMfaSchema, type CodigoMfaInput, type MfaEnrolamientoDto, type MfaEstadoDto } from '@aquadam/contracts';
import { ActorActual, RequierePermiso } from '../../../../platform/security/decorators';
import { ZodPipe } from '../../../../platform/http/zod-body.pipe';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import { GESTION_MFA, type GestionMfa } from '../../application/ports/in';

/** RFC-001. Sin reglas aquí: valida forma, limita la tasa y delega en MfaService. */
@ApiTags('mfa')
@ApiBearerAuth()
@Controller('api/v1')
export class MfaController {
  constructor(@Inject(GESTION_MFA) private readonly mfa: GestionMfa) {}

  @Get('auth/mfa')
  async estado(@ActorActual() actor: Actor): Promise<MfaEstadoDto> {
    const e = await this.mfa.estado(actor);
    return { ...e, verificadoHasta: e.verificadoHasta?.toISOString() ?? null };
  }

  @Post('auth/mfa/enrolar')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  enrolar(@ActorActual() actor: Actor): Promise<MfaEnrolamientoDto> {
    return this.mfa.iniciarEnrolamiento(actor);
  }

  @Post('auth/mfa/confirmar')
  @HttpCode(204)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async confirmar(@Body(new ZodPipe(CodigoMfaSchema)) b: CodigoMfaInput, @ActorActual() actor: Actor): Promise<void> {
    await this.mfa.confirmarEnrolamiento(b.codigo, actor);
  }

  @Post('auth/mfa/verificar')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async verificar(@Body(new ZodPipe(CodigoMfaSchema)) b: CodigoMfaInput, @ActorActual() actor: Actor): Promise<{ verificadoHasta: string }> {
    const r = await this.mfa.verificar(b.codigo, actor);
    return { verificadoHasta: r.verificadoHasta.toISOString() };
  }

  @Post('usuarios/:id/mfa/restablecer')
  @HttpCode(204)
  @RequierePermiso('MFA_RESTABLECER')
  async restablecer(@Param('id', ParseUUIDPipe) id: string, @ActorActual() actor: Actor): Promise<void> {
    await this.mfa.restablecer(id, actor);
  }
}
