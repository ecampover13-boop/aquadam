import { Body, Controller, Get, HttpCode, Inject, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { limitePorRuta } from '../../../../platform/config/limite-tasa';
import { z } from 'zod';
import {
  CambiarEstadoSensorSchema,
  LoteLecturasSchema,
  SerieLecturasSchema,
  type EstadoEmbalseDto,
  type LoteLecturasInput,
  type SemaforoPublicoDto,
  type SensorDto,
  type SerieDto,
  type SerieLecturasQuery,
} from '@aquadam/contracts';
import { ActorActual, Publico, RequierePermiso } from '../../../../platform/security/decorators';
import { SensorSignatureGuard } from '../../../../platform/security/device-signature.guard';
import { ZodPipe } from '../../../../platform/http/zod-body.pipe';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import { mensajePublico } from '../../domain/hidrologia';
import {
  CONSULTAS_HIDROLOGIA,
  GESTION_SENSORES,
  INGESTA_LECTURAS,
  type ConsultasHidrologia,
  type EstadoEmbalse,
  type GestionSensores,
  type IngestaLecturas,
} from '../../application/ports/in';
import type { SensorVista } from '../../application/ports/out';

const sensorDto = (s: SensorVista): SensorDto => ({
  id: s.id, codigo: s.codigo, embalseId: s.embalseId, tipo: s.tipo, estado: s.estado, unidad: s.unidad,
  rangoMin: s.rangoMin, rangoMax: s.rangoMax, ultimoHeartbeat: s.ultimoHeartbeat?.toISOString() ?? null, ultimoValor: s.ultimoValor,
});

const estadoDto = (e: EstadoEmbalse): EstadoEmbalseDto => ({
  embalse: e.embalse,
  nivelActualM: e.nivelActualM,
  tendenciaMh: e.tendenciaMh,
  caudalEntradaM3s: e.caudalEntradaM3s,
  caudalSalidaM3s: null,
  precipitacion24hMm: e.precipitacion24hMm,
  semaforo: e.semaforo,
  umbrales: e.umbrales,
  ultimaLectura: e.ultimaLectura?.toISOString() ?? null,
  sensoresOk: e.sensoresOk,
  sensoresTotal: e.sensoresTotal,
});

/** Portal público (rol VISITANTE): sin datos personales, con límite de tasa y caché corta. */
@ApiTags('publico')
@Controller('api/v1/publico')
@Publico()
export class PublicoController {
  constructor(@Inject(CONSULTAS_HIDROLOGIA) private readonly consultas: ConsultasHidrologia) {}

  @Get('semaforo')
  @Throttle({ default: { limit: limitePorRuta(120), ttl: 60_000 } })
  async semaforo(): Promise<SemaforoPublicoDto[]> {
    const estados = await this.consultas.estadoEmbalses();
    return estados.map((e) => {
      const { cotaCoronacionM: max, nivelMinOperacionM: min } = e.embalse;
      return {
        embalseId: e.embalse.id,
        nombre: e.embalse.nombre,
        rio: e.embalse.rio,
        semaforo: e.semaforo,
        nivelActualM: e.nivelActualM,
        porcentajeLlenado: e.nivelActualM === null ? null : Math.round(((e.nivelActualM - min) / (max - min)) * 1000) / 10,
        actualizadoEn: e.ultimaLectura?.toISOString() ?? null,
        mensaje: mensajePublico(e.semaforo, e.sinDatos),
        latitud: e.embalse.latitud,
        longitud: e.embalse.longitud,
      };
    });
  }
}

@ApiTags('hidrologia')
@Controller('api/v1/hidrologia')
export class HidrologiaController {
  constructor(
    @Inject(CONSULTAS_HIDROLOGIA) private readonly consultas: ConsultasHidrologia,
    @Inject(GESTION_SENSORES) private readonly gestion: GestionSensores,
  ) {}

  @Get('embalses')
  @RequierePermiso('LECTURAS_VER')
  async embalses(): Promise<EstadoEmbalseDto[]> {
    return (await this.consultas.estadoEmbalses()).map(estadoDto);
  }

  @Get('sensores')
  @RequierePermiso('LECTURAS_VER')
  async sensores(@Query('embalseId', new ParseUUIDPipe({ optional: true })) embalseId?: string): Promise<SensorDto[]> {
    return (await this.consultas.sensores(embalseId)).map(sensorDto);
  }

  @Get('series')
  @RequierePermiso('LECTURAS_VER')
  async serie(@Query(new ZodPipe(SerieLecturasSchema)) q: SerieLecturasQuery): Promise<SerieDto> {
    const r = await this.consultas.serie(q.sensorId, q.desde, q.hasta, q.agregacion);
    return {
      sensorId: r.sensor.id,
      unidad: r.sensor.unidad,
      puntos: r.puntos.map((p) => ({ ts: p.ts.toISOString(), valor: p.valor, calidad: p.calidad as SerieDto['puntos'][number]['calidad'] })),
    };
  }

  @Patch('sensores/:id/estado')
  @RequierePermiso('SENSORES_GESTIONAR')
  @HttpCode(204)
  async cambiarEstado(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(CambiarEstadoSensorSchema)) b: z.infer<typeof CambiarEstadoSensorSchema>,
    @ActorActual() actor: Actor,
  ) {
    await this.gestion.cambiarEstado(id, b.estado, b.motivo, actor);
  }
}

/** Adaptador de ENTRADA de dispositivos de campo (sensores). Autenticado con HMAC. */
@ApiTags('dispositivos')
@Controller('api/v1/dispositivos/lecturas')
@Publico()
@UseGuards(SensorSignatureGuard)
export class IngestaController {
  constructor(@Inject(INGESTA_LECTURAS) private readonly ingesta: IngestaLecturas) {}

  @Post()
  @HttpCode(202)
  @Throttle({ default: { limit: limitePorRuta(600), ttl: 60_000 } })
  registrar(@Body(new ZodPipe(LoteLecturasSchema)) b: LoteLecturasInput, @ActorActual() actor: Actor) {
    return this.ingesta.registrar(b.lecturas, actor);
  }
}
