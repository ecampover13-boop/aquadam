import { Body, Controller, Get, HttpCode, Inject, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { AperturaSchema, type CompuertaDto } from '@aquadam/contracts';
import { ActorActual, Publico, RequierePermiso } from '../../../../../platform/security/decorators';
import { ActuatorSignatureGuard } from '../../../../../platform/security/device-signature.guard';
import { ZodPipe } from '../../../../../platform/http/zod-body.pipe';
import type { Actor } from '../../../../../shared-kernel/domain/actor';
import {
  CONFIRMAR_EJECUCION,
  CONSULTAR_COMPUERTAS,
  type ConfirmarEjecucion,
  type ConsultarCompuertas,
} from '../../../application/ports/in';

const AckSchema = z.object({
  maniobraId: z.string().uuid(),
  exito: z.boolean(),
  aperturaReportadaPct: AperturaSchema,
  mensaje: z.string().max(300).optional(),
});

@ApiTags('compuertas')
@Controller('api/v1/compuertas')
export class CompuertasController {
  constructor(@Inject(CONSULTAR_COMPUERTAS) private readonly consultar: ConsultarCompuertas) {}

  @Get()
  @RequierePermiso('LECTURAS_VER')
  async listar(@Query('embalseId', new ParseUUIDPipe({ optional: true })) embalseId: string | undefined, @ActorActual() actor: Actor): Promise<CompuertaDto[]> {
    return this.consultar.listar(actor, embalseId);
  }

  /** Simulación exploratoria (pantalla "Simulación de caudales"): no crea maniobra. */
  @Get(':id/simulacion')
  @RequierePermiso('MANIOBRA_SIMULAR')
  simular(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('aperturaPct', new ZodPipe(z.coerce.number().pipe(AperturaSchema))) aperturaPct: number,
    @ActorActual() actor: Actor,
  ) {
    return this.consultar.simularApertura(id, aperturaPct, actor);
  }
}

/**
 * Adaptador de ENTRADA para el actuador de campo: recibe la confirmación (ACK) de una orden.
 * Autenticado por firma HMAC del dispositivo, no por JWT de usuario.
 */
@ApiTags('dispositivos')
@Controller('api/v1/dispositivos/actuador')
@Publico()
@UseGuards(ActuatorSignatureGuard)
export class ActuadorAckController {
  constructor(@Inject(CONFIRMAR_EJECUCION) private readonly ack: ConfirmarEjecucion) {}

  @Post('ack')
  @HttpCode(204)
  async recibirAck(@Body(new ZodPipe(AckSchema)) body: z.infer<typeof AckSchema>, @ActorActual() actor: Actor) {
    await this.ack.ejecutar(body, actor);
  }
}
