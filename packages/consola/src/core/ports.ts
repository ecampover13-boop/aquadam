/**
 * PUERTOS del frontend (arquitectura hexagonal en el cliente).
 *
 * Los componentes y servicios de `features/` dependen SOLO de estas clases abstractas.
 * `infrastructure/` aporta dos familias de adaptadores intercambiables:
 *   - http/  → API real (NestJS)
 *   - mock/  → mundo simulado en memoria con el MISMO dominio del backend (demo y e2e)
 * La elección se hace en un solo lugar: infrastructure/providers.ts.
 *
 * Se usan clases abstractas (y no interfaces) porque sirven a la vez de contrato y de token de inyección.
 * Los métodos devuelven Promise: el contrato no depende de RxJS ni de HttpClient.
 */
import type { Observable } from 'rxjs';
import type { Signal } from '@angular/core';
import type {
  AlertaDto,
  AuditEntryDto,
  CompuertaDto,
  ConfirmarManualInput,
  CrearUsuarioInput,
  ActualizarUsuarioInput,
  ConfigDispositivoInput,
  DispositivoConClaveDto,
  DispositivoDto,
  RegistrarDispositivoInput,
  EmitirAlertaInput,
  EstadoEmbalseDto,
  EstadoSensor,
  EventoTiempoReal,
  FiltroAuditoria,
  IndicadoresDto,
  ManiobraDto,
  Pagina,
  RolCodigo,
  SemaforoPublicoDto,
  SensorDto,
  SerieDto,
  MfaEnrolamientoDto,
  MfaEstadoDto,
  SesionDto,
  SimulacionDto,
  SolicitarManiobraInput,
  UsuarioDto,
  VerificacionCadenaDto,
  ZonaRiesgoDto,
} from '@aquadam/contracts';

export abstract class AuthPort {
  abstract login(email: string, password: string): Promise<SesionDto>;
  /** Renueva la sesión con el refresh token (cookie httpOnly que el cliente no puede leer). */
  abstract refrescar(): Promise<SesionDto>;
  abstract logout(): Promise<void>;
}

/** Verificación en dos pasos de la cuenta (RFC-001). */
export abstract class MfaPort {
  abstract estado(): Promise<MfaEstadoDto>;
  abstract enrolar(): Promise<MfaEnrolamientoDto>;
  abstract confirmar(codigo: string): Promise<void>;
  abstract verificar(codigo: string): Promise<{ verificadoHasta: string }>;
}

export abstract class PublicoPort {
  abstract semaforo(): Promise<SemaforoPublicoDto[]>;
  abstract zonas(): Promise<Omit<ZonaRiesgoDto, 'suscritos'>[]>;
}

export abstract class HidrologiaPort {
  abstract embalses(): Promise<EstadoEmbalseDto[]>;
  abstract sensores(embalseId?: string): Promise<SensorDto[]>;
  abstract serie(q: { sensorId: string; desde: Date; hasta: Date; agregacion: 'RAW' | '5M' | '1H' }): Promise<SerieDto>;
  abstract cambiarEstadoSensor(sensorId: string, estado: EstadoSensor, motivo: string): Promise<void>;
}

export abstract class CompuertasPort {
  abstract listar(embalseId?: string): Promise<CompuertaDto[]>;
  abstract simular(compuertaId: string, aperturaPct: number): Promise<SimulacionDto>;
}

export interface FiltroManiobrasUi {
  compuertaId?: string;
  embalseId?: string;
  estado?: string;
  desde?: Date;
  hasta?: Date;
  pagina: number;
  tamano: number;
}

export abstract class ManiobrasPort {
  abstract listar(f: FiltroManiobrasUi): Promise<Pagina<ManiobraDto>>;
  abstract detalle(id: string): Promise<ManiobraDto>;
  abstract solicitar(i: SolicitarManiobraInput): Promise<ManiobraDto>;
  abstract simular(id: string): Promise<{ maniobra: ManiobraDto; simulacion: SimulacionDto }>;
  abstract autorizar(id: string): Promise<ManiobraDto>;
  abstract ejecutar(id: string): Promise<ManiobraDto>;
  abstract rechazar(id: string, motivo: string): Promise<ManiobraDto>;
  abstract cancelar(id: string, motivo: string): Promise<ManiobraDto>;
  abstract confirmarManual(id: string, i: ConfirmarManualInput): Promise<ManiobraDto>;
}

export abstract class AlertasPort {
  abstract listar(estado?: string): Promise<AlertaDto[]>;
  abstract zonas(): Promise<ZonaRiesgoDto[]>;
  abstract emitir(i: EmitirAlertaInput): Promise<AlertaDto>;
  abstract confirmar(id: string, justificacion?: string): Promise<AlertaDto>;
  abstract cerrar(id: string): Promise<AlertaDto>;
}

export abstract class UsuariosPort {
  abstract listar(f: { texto?: string; rol?: RolCodigo; estado?: string; pagina: number; tamano: number }): Promise<Pagina<UsuarioDto>>;
  abstract crear(i: CrearUsuarioInput): Promise<UsuarioDto>;
  abstract actualizar(id: string, i: ActualizarUsuarioInput): Promise<UsuarioDto>;
}

/** Dispositivos de campo (RF-14): Sitio → Dispositivo → Canal. La clave solo se entrega al registrar y al rotar. */
export abstract class DispositivosPort {
  abstract listar(): Promise<DispositivoDto[]>;
  abstract registrar(i: RegistrarDispositivoInput): Promise<DispositivoConClaveDto>;
  abstract rotarClave(id: string): Promise<DispositivoConClaveDto>;
  abstract revocar(id: string): Promise<DispositivoDto>;
  abstract configurar(id: string, c: ConfigDispositivoInput): Promise<DispositivoDto>;
}

export abstract class AuditoriaPort {
  abstract listar(f: Partial<FiltroAuditoria> & { pagina: number; tamano: number }): Promise<Pagina<AuditEntryDto>>;
  abstract verificar(): Promise<VerificacionCadenaDto>;
}

export abstract class IndicadoresPort {
  abstract calcular(desde: Date, hasta: Date): Promise<IndicadoresDto>;
}

export type EstadoConexion = 'CONECTADO' | 'RECONECTANDO' | 'DESCONECTADO';

/** Canal de eventos en vivo para la consola (WebSocket o simulado). */
export abstract class TiempoRealPort {
  abstract readonly eventos$: Observable<EventoTiempoReal>;
  abstract readonly estado: Signal<EstadoConexion>;
  abstract conectar(token: string): void;
  abstract desconectar(): void;
}
