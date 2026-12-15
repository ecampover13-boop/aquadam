import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { limiteGlobalPorMin } from './platform/config/limite-tasa';
import { LoggerModule } from 'nestjs-pino';
import { PlatformModule } from './platform/platform.module';
import { JwtAuthGuard } from './platform/security/jwt-auth.guard';
import { DomainErrorFilter } from './platform/http/domain-error.filter';
import { TraceIdMiddleware } from './platform/http/trace-id.middleware';
import { AuditModule } from './modules/audit/audit.module';
import { IdentityAccessModule } from './modules/identity-access/identity-access.module';
import { HydrologyModule } from './modules/hydrology/hydrology.module';
import { RiskAlertingModule } from './modules/risk-alerting/risk-alerting.module';
import { HydraulicSimulationModule } from './modules/hydraulic-simulation/hydraulic-simulation.module';
import { GateControlModule } from './modules/gate-control/gate-control.module';
import { DeviceRegistryModule } from './modules/device-registry/device-registry.module';
import { ReportingModule } from './modules/reporting/reporting.module';

/**
 * Raíz de composición. Fase web (LB-1 parcial): sin citizen-reports, field-ops ni emergency,
 * que entran con la fase móvil (sus tablas ya existen en el esquema).
 */
@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
        genReqId: (req) => (req as { traceId?: string }).traceId ?? '',
        // 14.6: nunca registrar credenciales ni tokens
        redact: ['req.headers.authorization', 'req.headers.cookie', 'req.body.password', 'res.headers["set-cookie"]'],
      },
    }),
    // RNF-06: 300 peticiones/min por IP por defecto (anti-abuso). Solo un entorno de EVALUACIÓN de carga debe subirlo.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: limiteGlobalPorMin() }]),
    PlatformModule,
    AuditModule,
    IdentityAccessModule,
    HydrologyModule,
    RiskAlertingModule,
    HydraulicSimulationModule,
    GateControlModule,
    ReportingModule,
    DeviceRegistryModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_FILTER, useClass: DomainErrorFilter },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TraceIdMiddleware).forRoutes('*');
  }
}
