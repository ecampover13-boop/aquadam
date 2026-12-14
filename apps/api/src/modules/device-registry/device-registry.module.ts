import { Global, Module } from '@nestjs/common';
import { AUDIT_TRAIL, CLOCK, ID_GENERATOR, UNIT_OF_WORK } from '../../shared-kernel/application/ports';
import { PrismaService } from '../../platform/persistence/prisma.service';
import { env } from '../../platform/config/env';
import { AUTENTICACION_DISPOSITIVOS, CONFIGURACION_REMOTA, GESTION_DISPOSITIVOS } from './application/ports/in';
import { DispositivosService } from './application/use-cases/dispositivos.service';
import { PrismaDispositivoRepository } from './infrastructure/out/prisma-dispositivos.repository';
import { ClaveDerivadaHmac } from './infrastructure/out/clave-derivada.adapter';
import { ConfiguracionDispositivoController, DispositivosController } from './infrastructure/in/dispositivos.controller';

const SERVICIO = Symbol('DispositivosService');

/** @Global: el guard de firma (platform) pide AUTENTICACION_DISPOSITIVOS sin importar este módulo. */
@Global()
@Module({
  controllers: [DispositivosController, ConfiguracionDispositivoController],
  providers: [
    {
      provide: SERVICIO,
      inject: [PrismaService, UNIT_OF_WORK, AUDIT_TRAIL, CLOCK, ID_GENERATOR],
      useFactory: (prisma, uow, audit, clock, ids) =>
        new DispositivosService({ repo: new PrismaDispositivoRepository(prisma), claves: new ClaveDerivadaHmac(env().INGEST_HMAC_SECRET), uow, audit, clock, ids }),
    },
    { provide: GESTION_DISPOSITIVOS, useExisting: SERVICIO },
    { provide: AUTENTICACION_DISPOSITIVOS, useExisting: SERVICIO },
    { provide: CONFIGURACION_REMOTA, useExisting: SERVICIO },
  ],
  exports: [AUTENTICACION_DISPOSITIVOS],
})
export class DeviceRegistryModule {}
