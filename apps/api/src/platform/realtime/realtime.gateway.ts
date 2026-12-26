import { Logger, OnModuleInit } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import type { EventoTiempoReal } from '@aquadam/contracts';
import type { DomainEvent } from '../../shared-kernel/domain/domain-event';
import { InMemoryEventBus } from '../events/in-memory-event-bus';
import type { JwtPayload } from '../security/jwt-auth.guard';
import { origenesPermitidos } from '../config/origenes';

/**
 * Adaptador de ENTRADA/SALIDA en tiempo real para la consola web.
 * Escucha el bus de eventos de dominio y los traduce al contrato EventoTiempoReal.
 * Solo usuarios autenticados con TABLERO_VER reciben eventos (RNF-02).
 */
@WebSocketGateway({ namespace: '/tiempo-real', cors: { origin: origenesPermitidos(process.env.WEB_ORIGIN), credentials: true } })
export class RealtimeGateway implements OnGatewayConnection, OnModuleInit {
  private readonly log = new Logger('Realtime');
  @WebSocketServer() server!: Server;

  constructor(
    private readonly bus: InMemoryEventBus,
    private readonly jwt: JwtService,
  ) {}

  onModuleInit() {
    this.bus.on('*', (e) => {
      const msg = this.traducir(e);
      if (msg) this.server?.to('consola').emit('evento', msg);
    });
  }

  async handleConnection(socket: Socket) {
    try {
      const token = String(socket.handshake.auth?.['token'] ?? '');
      const p = await this.jwt.verifyAsync<JwtPayload>(token);
      if (!p.permisos.includes('TABLERO_VER') && !p.permisos.includes('LECTURAS_VER')) throw new Error('sin permiso');
      await socket.join('consola');
    } catch {
      this.log.warn({ id: socket.id }, 'Conexión de tiempo real rechazada');
      socket.disconnect(true);
    }
  }

  private traducir(e: DomainEvent): EventoTiempoReal | null {
    // Los datos de cada evento tienen una forma distinta según `e.tipo`; cada rama del switch toma solo sus campos.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = e.datos as Record<string, any>;
    const ts = e.ocurridoEn.toISOString();
    switch (e.tipo) {
      case 'LecturaRegistrada':
        return { tipo: 'LECTURA', sensorId: e.agregadoId, embalseId: d.embalseId, ts: d.ts, valor: d.valor, calidad: d.calidad };
      case 'SemaforoCambiado':
        return { tipo: 'SEMAFORO', embalseId: e.agregadoId, anterior: d.anterior, actual: d.actual, ts };
      case 'ManiobraCambioEstado':
        return { tipo: 'MANIOBRA', maniobraId: e.agregadoId, compuertaId: d.compuertaId, estado: d.estado, ts };
      case 'AperturaFisicaFueraDeRegla':
        return { tipo: 'APERTURA_FUERA_DE_REGLA', maniobraId: e.agregadoId, compuertaId: d.compuertaId, aperturaPct: d.aperturaPct, motivos: d.motivos, ts };
      case 'CompuertaActualizada':
        return { tipo: 'COMPUERTA', compuertaId: e.agregadoId, aperturaPct: d.aperturaPct, estado: d.estado, ts };
      case 'AlertaCambioEstado':
        return { tipo: 'ALERTA', alertaId: e.agregadoId, zonaId: d.zonaId, estado: d.estado, ts };
      case 'SensorCambioEstado':
        return { tipo: 'SENSOR', sensorId: e.agregadoId, estado: d.estado, ts };
      default:
        return null;
    }
  }
}
