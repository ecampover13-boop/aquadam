import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import {
  AUDIT_TRAIL,
  CLOCK,
  EVENT_BUS,
  ID_GENERATOR,
  UNIT_OF_WORK,
} from '../../shared-kernel/application/ports';
import { PrismaService } from '../../platform/persistence/prisma.service';
import { env } from '../../platform/config/env';
import { RiskAlertingModule } from '../risk-alerting/risk-alerting.module';
import { HydraulicSimulationModule } from '../hydraulic-simulation/hydraulic-simulation.module';
import { IdentityAccessModule } from '../identity-access/identity-access.module';
import { EXIGIR_MFA } from '../identity-access/application/ports/in';
import { CONSULTAR_ESTADO_EVACUACION } from '../risk-alerting/application/ports/in';
import { SIMULAR_DESCARGA } from '../hydraulic-simulation/application/ports/in';
import * as IN from './application/ports/in';
import type { GateControlDeps } from './application/use-cases/deps';
import { SolicitarManiobraService } from './application/use-cases/solicitar-maniobra.service';
import { SimularManiobraService } from './application/use-cases/simular-maniobra.service';
import { AutorizarManiobraService } from './application/use-cases/autorizar-maniobra.service';
import { EjecutarManiobraService } from './application/use-cases/ejecutar-maniobra.service';
import { ConfirmarEjecucionService } from './application/use-cases/confirmar-ejecucion.service';
import { ConfirmarAperturaManualService } from './application/use-cases/confirmar-apertura-manual.service';
import { CerrarManiobraService } from './application/use-cases/cerrar-maniobra.service';
import { VigilarManiobrasService } from './application/use-cases/vigilar-maniobras.service';
import { ConsultarCompuertasService, ConsultarManiobrasService } from './application/use-cases/consultas.service';
import { PrismaManiobraRepository } from './infrastructure/out/persistence/prisma-maniobra.repository';
import { PrismaEmergenciaRepository } from './infrastructure/out/persistence/prisma-emergencia.repository';
import { ConsultarEmergenciaService, DeclararEmergenciaService, LevantarEmergenciaService } from './application/use-cases/emergencia.services';
import { EmergenciasController } from './infrastructure/in/http/emergencias.controller';
import { PrismaCompuertaRepository } from './infrastructure/out/persistence/prisma-compuerta.repository';
import { HmacCompuertaActuator } from './infrastructure/out/actuator/hmac-compuerta-actuator';
import { EvacuacionStatusAdapter, MfaAdapter, SimulacionHidraulicaAdapter } from './infrastructure/out/cross-module/adapters';
import { ManiobrasController } from './infrastructure/in/http/maniobras.controller';
import { ActuadorAckController, CompuertasController } from './infrastructure/in/http/compuertas.controller';
import { WatchdogJob } from './infrastructure/in/jobs/watchdog.job';

const DEPS = Symbol('GateControlDeps');

/**
 * Cableado del hexágono gate-control: puerto → adaptador.
 * Es el único archivo del módulo que conoce a la vez el dominio, los casos de uso y la infraestructura.
 */
@Module({
  imports: [ScheduleModule.forRoot(), IdentityAccessModule, RiskAlertingModule, HydraulicSimulationModule],
  controllers: [EmergenciasController, ManiobrasController, CompuertasController, ActuadorAckController],
  providers: [
    {
      provide: DEPS,
      inject: [PrismaService, UNIT_OF_WORK, AUDIT_TRAIL, EVENT_BUS, CLOCK, ID_GENERATOR, CONSULTAR_ESTADO_EVACUACION, SIMULAR_DESCARGA, EXIGIR_MFA],
      useFactory: (prisma, uow, audit, bus, clock, ids, evacuacion, simulador, mfa): GateControlDeps => ({
        maniobras: new PrismaManiobraRepository(prisma),
        compuertas: new PrismaCompuertaRepository(prisma),
        emergencias: new PrismaEmergenciaRepository(prisma),
        mfa: new MfaAdapter(mfa),
        actuador: new HmacCompuertaActuator(env().ACTUATOR_URL, env().ACTUATOR_HMAC_SECRET),
        evacuacion: new EvacuacionStatusAdapter(evacuacion),
        simulacion: new SimulacionHidraulicaAdapter(simulador),
        uow,
        audit,
        bus,
        clock,
        ids,
        config: { ackTimeoutSeg: env().MANIOBRA_ACK_TIMEOUT_SECONDS },
      }),
    },
    { provide: IN.SOLICITAR_MANIOBRA, inject: [DEPS], useFactory: (d: GateControlDeps) => new SolicitarManiobraService(d) },
    { provide: IN.SIMULAR_MANIOBRA, inject: [DEPS], useFactory: (d: GateControlDeps) => new SimularManiobraService(d) },
    { provide: IN.AUTORIZAR_MANIOBRA, inject: [DEPS], useFactory: (d: GateControlDeps) => new AutorizarManiobraService(d) },
    { provide: IN.EJECUTAR_MANIOBRA, inject: [DEPS], useFactory: (d: GateControlDeps) => new EjecutarManiobraService(d) },
    { provide: IN.CONFIRMAR_EJECUCION, inject: [DEPS], useFactory: (d: GateControlDeps) => new ConfirmarEjecucionService(d) },
    { provide: IN.CONFIRMAR_APERTURA_MANUAL, inject: [DEPS], useFactory: (d: GateControlDeps) => new ConfirmarAperturaManualService(d) },
    { provide: IN.CERRAR_MANIOBRA, inject: [DEPS], useFactory: (d: GateControlDeps) => new CerrarManiobraService(d) },
    { provide: IN.VIGILAR_MANIOBRAS, inject: [DEPS], useFactory: (d: GateControlDeps) => new VigilarManiobrasService(d) },
    { provide: IN.CONSULTAR_MANIOBRAS, inject: [DEPS], useFactory: (d: GateControlDeps) => new ConsultarManiobrasService(d) },
    { provide: IN.CONSULTAR_COMPUERTAS, inject: [DEPS], useFactory: (d: GateControlDeps) => new ConsultarCompuertasService(d) },
    { provide: IN.DECLARAR_EMERGENCIA, inject: [DEPS], useFactory: (d: GateControlDeps) => new DeclararEmergenciaService(d) },
    { provide: IN.LEVANTAR_EMERGENCIA, inject: [DEPS], useFactory: (d: GateControlDeps) => new LevantarEmergenciaService(d) },
    { provide: IN.CONSULTAR_EMERGENCIA, inject: [DEPS], useFactory: (d: GateControlDeps) => new ConsultarEmergenciaService(d) },
    WatchdogJob,
  ],
  exports: [IN.CONSULTAR_COMPUERTAS, IN.CONSULTAR_MANIOBRAS],
})
export class GateControlModule {}
