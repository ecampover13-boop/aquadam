import { Body, Controller, Get, HttpCode, Inject, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  DeclararEmergenciaSchema,
  MotivoSchema,
  type DeclararEmergenciaInput,
  type EmergenciaDto,
  type MotivoInput,
} from '@aquadam/contracts';
import { ActorActual, RequierePermiso } from '../../../../../platform/security/decorators';
import { ZodPipe } from '../../../../../platform/http/zod-body.pipe';
import type { Actor } from '../../../../../shared-kernel/domain/actor';
import {
  CONSULTAR_EMERGENCIA,
  DECLARAR_EMERGENCIA,
  LEVANTAR_EMERGENCIA,
  type ConsultarEmergencia,
  type DeclararEmergencia,
  type LevantarEmergencia,
} from '../../../application/ports/in';
import type { EmergenciaEstructural } from '../../../domain/model/emergencia';

function presentar(e: EmergenciaEstructural, ahora: Date): EmergenciaDto {
  const s = e.snapshot();
  return {
    id: s.id,
    embalseId: s.embalseId,
    justificacion: s.justificacion,
    declaradaPor: s.declaradaPor,
    declaradaEn: s.declaradaEn.toISOString(),
    caducaEn: s.caducaEn.toISOString(),
    vigente: e.estaVigente(ahora),
    levantadaPor: s.levantadaPor,
    levantadaEn: s.levantadaEn?.toISOString() ?? null,
    motivoLevantamiento: s.motivoLevantamiento,
  };
}

/** REQ-C02: declarar, consultar y levantar la emergencia estructural de un embalse. Sin reglas: delega en los casos de uso. */
@ApiTags('emergencias')
@ApiBearerAuth()
@Controller('api/v1/emergencias')
export class EmergenciasController {
  constructor(
    @Inject(DECLARAR_EMERGENCIA) private readonly declarar: DeclararEmergencia,
    @Inject(LEVANTAR_EMERGENCIA) private readonly levantar: LevantarEmergencia,
    @Inject(CONSULTAR_EMERGENCIA) private readonly consultar: ConsultarEmergencia,
  ) {}

  @Get('vigente')
  @RequierePermiso('TABLERO_VER')
  async vigente(@Query('embalseId', ParseUUIDPipe) embalseId: string, @ActorActual() actor: Actor): Promise<EmergenciaDto | null> {
    const e = await this.consultar.vigenteDelEmbalse(embalseId, actor);
    return e ? presentar(e, new Date()) : null;
  }

  @Post()
  @RequierePermiso('EMERGENCIA_GESTIONAR')
  async declararEmergencia(@Body(new ZodPipe(DeclararEmergenciaSchema)) b: DeclararEmergenciaInput, @ActorActual() actor: Actor): Promise<EmergenciaDto> {
    return presentar(await this.declarar.ejecutar(b, actor), new Date());
  }

  @Post(':id/levantar')
  @HttpCode(200)
  @RequierePermiso('EMERGENCIA_GESTIONAR')
  async levantarEmergencia(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(MotivoSchema)) b: MotivoInput,
    @ActorActual() actor: Actor,
  ): Promise<EmergenciaDto> {
    return presentar(await this.levantar.ejecutar(id, b.motivo, actor), new Date());
  }
}
