import { Module } from '@nestjs/common';
import { AUDIT_TRAIL, CLOCK, EVENT_BUS, UNIT_OF_WORK } from '../../shared-kernel/application/ports';
import { PrismaService } from '../../platform/persistence/prisma.service';
import { env } from '../../platform/config/env';
import { CONSULTAR_NIVEL_EMBALSE, CONSULTAS_HIDROLOGIA, GESTION_SENSORES, INGESTA_LECTURAS } from './application/ports/in';
import { HidrologiaService } from './application/use-cases/hidrologia.service';
import {
  PrismaEmbalseRepository,
  PrismaLecturaRepository,
  PrismaSensorRepository,
} from './infrastructure/out/prisma-hidrologia.repositories';
import { OpenMeteoAdapter } from './infrastructure/out/open-meteo.adapter';
import { HidrologiaController, IngestaController, PublicoController } from './infrastructure/in/hidrologia.controller';

const SERVICIO = Symbol('HidrologiaService');

@Module({
  controllers: [PublicoController, HidrologiaController, IngestaController],
  providers: [
    {
      provide: SERVICIO,
      inject: [PrismaService, UNIT_OF_WORK, AUDIT_TRAIL, EVENT_BUS, CLOCK],
      useFactory: (prisma, uow, audit, bus, clock) =>
        new HidrologiaService({
          cacheEstadosMs: 3000, // RNF-06: el semáforo público no recalcula por cada visitante
          embalses: new PrismaEmbalseRepository(prisma),
          sensores: new PrismaSensorRepository(prisma),
          lecturas: new PrismaLecturaRepository(prisma),
          pronostico: new OpenMeteoAdapter(env().OPEN_METEO_URL, env().OPEN_METEO_TIMEOUT_MS),
          uow,
          audit,
          bus,
          clock,
        }),
    },
    { provide: CONSULTAS_HIDROLOGIA, useExisting: SERVICIO },
    { provide: CONSULTAR_NIVEL_EMBALSE, useExisting: SERVICIO },
    { provide: INGESTA_LECTURAS, useExisting: SERVICIO },
    { provide: GESTION_SENSORES, useExisting: SERVICIO },
  ],
  exports: [CONSULTAR_NIVEL_EMBALSE, CONSULTAS_HIDROLOGIA],
})
export class HydrologyModule {}
