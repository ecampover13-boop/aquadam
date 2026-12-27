import { Body, Controller, Get, HttpCode, Inject, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  ConfirmarEvacuacionSchema,
  ESTADOS_ALERTA,
  EmitirAlertaSchema,
  type AlertaDto,
  type ConfirmarEvacuacionInput,
  type EmitirAlertaInput,
  type ZonaRiesgoDto,
} from '@aquadam/contracts';
import { ActorActual, Publico, RequierePermiso } from '../../../../platform/security/decorators';
import { ZodPipe } from '../../../../platform/http/zod-body.pipe';
import { z } from 'zod';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import { actorSistema } from '../../../../shared-kernel/domain/actor';
import type { AlertaEvacuacion } from '../../domain/alerta-evacuacion';
import { GESTION_ALERTAS, type GestionAlertas } from '../../application/ports/in';
import type { ZonaVista } from '../../application/ports/out';

const aDto = (a: AlertaEvacuacion, zona?: ZonaVista): AlertaDto => {
  const s = a.snapshot();
  return {
    id: s.id, zonaId: s.zonaId, zonaNombre: zona?.nombre ?? '', nivel: s.nivel, mensaje: s.mensaje, estado: s.estado,
    emitidaPor: s.emitidaPor, emitidaEn: s.emitidaEn.toISOString(), confirmadaEn: s.confirmadaEn?.toISOString() ?? null,
    enviados: s.enviados, entregados: s.entregados, justificacion: s.justificacion,
  };
};

@ApiTags('alertas')
@ApiBearerAuth()
@Controller('api/v1/alertas')
export class AlertasController {
  constructor(@Inject(GESTION_ALERTAS) private readonly alertas: GestionAlertas) {}

  @Get()
  @RequierePermiso('ALERTA_VER')
  async listar(@Query('estado', new ZodPipe(z.enum(ESTADOS_ALERTA).optional())) estado: string | undefined, @ActorActual() actor: Actor): Promise<AlertaDto[]> {
    return (await this.alertas.listar(actor, { estado })).map((x) => aDto(x.alerta, x.zona));
  }

  @Get('zonas')
  @RequierePermiso('ALERTA_VER')
  async zonas(@ActorActual() actor: Actor): Promise<ZonaRiesgoDto[]> {
    return (await this.alertas.mapa(actor)) as ZonaRiesgoDto[];
  }

  @Post()
  @RequierePermiso('ALERTA_EMITIR')
  async emitir(@Body(new ZodPipe(EmitirAlertaSchema)) b: EmitirAlertaInput, @ActorActual() actor: Actor) {
    return aDto(await this.alertas.emitir(b, actor));
  }

  @Post(':id/confirmar')
  @HttpCode(200)
  @RequierePermiso('ALERTA_CONFIRMAR')
  async confirmar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(ConfirmarEvacuacionSchema)) b: ConfirmarEvacuacionInput,
    @ActorActual() actor: Actor,
  ) {
    return aDto(await this.alertas.confirmar(id, b.justificacion ?? null, actor));
  }

  @Post(':id/cerrar')
  @HttpCode(200)
  @RequierePermiso('ALERTA_EMITIR')
  async cerrar(@Param('id', ParseUUIDPipe) id: string, @ActorActual() actor: Actor) {
    return aDto(await this.alertas.cerrar(id, actor));
  }
}

/** Mapa público de zonas y rutas de evacuación para el visitante (sin datos de suscriptores). */
@ApiTags('publico')
@Controller('api/v1/publico/zonas')
@Publico()
export class ZonasPublicasController {
  constructor(@Inject(GESTION_ALERTAS) private readonly alertas: GestionAlertas) {}

  @Get()
  async zonas() {
    const lector = actorSistema('portal-publico', ['ALERTA_VER']);
    return (await this.alertas.mapa(lector)).map(({ suscritos: _oculto, ...z }) => z);
  }
}
