import { Controller, Get, HttpCode, Inject, Param, ParseUUIDPipe, Post, Body } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RegistrarDispositivoSchema, type DispositivoConClaveDto, type DispositivoDto, type RegistrarDispositivoInput } from '@aquadam/contracts';
import { ActorActual, RequierePermiso } from '../../../../platform/security/decorators';
import { ZodPipe } from '../../../../platform/http/zod-body.pipe';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import { GESTION_DISPOSITIVOS, type GestionDispositivos } from '../../application/ports/in';
import type { DispositivoVista } from '../../application/ports/out';

const aDto = (d: DispositivoVista): DispositivoDto => ({
  id: d.id, codigo: d.codigo, nombre: d.nombre, tipo: d.tipo, estado: d.estado, embalseId: d.embalseId,
  embalseNombre: d.embalseNombre, claveVersion: d.claveVersion, ultimaSenal: d.ultimaSenal?.toISOString() ?? null,
  registradoPor: d.registradoPor, creadoEn: d.creadoEn.toISOString(), revocadoEn: d.revocadoEn?.toISOString() ?? null,
  canales: d.canales,
});

/** Gestión de dispositivos desde la consola (RF-15). La clave solo viaja al registrar y al rotar. */
@ApiTags('dispositivos')
@ApiBearerAuth()
@Controller('api/v1/gestion-dispositivos')
export class DispositivosController {
  constructor(@Inject(GESTION_DISPOSITIVOS) private readonly dispositivos: GestionDispositivos) {}

  @Get()
  @RequierePermiso('LECTURAS_VER')
  async listar(@ActorActual() actor: Actor): Promise<DispositivoDto[]> {
    return (await this.dispositivos.listar(actor)).map(aDto);
  }

  @Post()
  @RequierePermiso('DISPOSITIVOS_GESTIONAR')
  async registrar(@Body(new ZodPipe(RegistrarDispositivoSchema)) b: RegistrarDispositivoInput, @ActorActual() actor: Actor): Promise<DispositivoConClaveDto> {
    const r = await this.dispositivos.registrar(b, actor);
    return { dispositivo: aDto(r.dispositivo), clave: r.clave };
  }

  @Post(':id/rotar-clave')
  @HttpCode(200)
  @RequierePermiso('DISPOSITIVOS_GESTIONAR')
  async rotar(@Param('id', ParseUUIDPipe) id: string, @ActorActual() actor: Actor): Promise<DispositivoConClaveDto> {
    const r = await this.dispositivos.rotarClave(id, actor);
    return { dispositivo: aDto(r.dispositivo), clave: r.clave };
  }

  @Post(':id/revocar')
  @HttpCode(200)
  @RequierePermiso('DISPOSITIVOS_GESTIONAR')
  async revocar(@Param('id', ParseUUIDPipe) id: string, @ActorActual() actor: Actor): Promise<DispositivoDto> {
    return aDto(await this.dispositivos.revocar(id, actor));
  }
}
