/**
 * Adaptadores HTTP: implementan los puertos contra la API real.
 * Única capa que conoce HttpClient, rutas y formato de query string.
 */
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, type Observable } from 'rxjs';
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
  IndicadoresDto,
  ManiobraDto,
  Pagina,
  SemaforoPublicoDto,
  SensorDto,
  SerieDto,
  SesionDto,
  SimulacionDto,
  SolicitarManiobraInput,
  UsuarioDto,
  VerificacionCadenaDto,
  ZonaRiesgoDto,
  FiltroAuditoria,
  RolCodigo,
  MfaEnrolamientoDto,
  MfaEstadoDto,
} from '@aquadam/contracts';
import { CONFIG_CONSOLA } from '../../core/config';
import {
  AlertasPort,
  AuditoriaPort,
  AuthPort,
  CompuertasPort,
  DispositivosPort,
  HidrologiaPort,
  IndicadoresPort,
  ManiobrasPort,
  PublicoPort,
  UsuariosPort,
  MfaPort,
  type FiltroManiobrasUi,
} from '../../core/ports';

const p = <T>(o: Observable<T>) => firstValueFrom(o);

function params(o: Record<string, string | number | Date | undefined | null>): HttpParams {
  let hp = new HttpParams();
  for (const [k, v] of Object.entries(o)) {
    if (v === undefined || v === null || v === '') continue;
    hp = hp.set(k, v instanceof Date ? v.toISOString() : String(v));
  }
  return hp;
}

@Injectable()
export class HttpAuthAdapter extends AuthPort {
  private readonly API = inject(CONFIG_CONSOLA).apiUrl;
  private readonly http = inject(HttpClient);
  login(email: string, password: string) {
    return p(this.http.post<SesionDto>(`${this.API}/auth/login`, { email, password }));
  }
  refrescar() {
    return p(this.http.post<SesionDto>(`${this.API}/auth/refresh`, {}));
  }
  async logout() {
    await p(this.http.post<void>(`${this.API}/auth/logout`, {}));
  }
}

@Injectable()
export class HttpPublicoAdapter extends PublicoPort {
  private readonly API = inject(CONFIG_CONSOLA).apiUrl;
  private readonly http = inject(HttpClient);
  semaforo() {
    return p(this.http.get<SemaforoPublicoDto[]>(`${this.API}/publico/semaforo`));
  }
  zonas() {
    return p(this.http.get<Omit<ZonaRiesgoDto, 'suscritos'>[]>(`${this.API}/publico/zonas`));
  }
}

@Injectable()
export class HttpHidrologiaAdapter extends HidrologiaPort {
  private readonly API = inject(CONFIG_CONSOLA).apiUrl;
  private readonly http = inject(HttpClient);
  embalses() {
    return p(this.http.get<EstadoEmbalseDto[]>(`${this.API}/hidrologia/embalses`));
  }
  sensores(embalseId?: string) {
    return p(this.http.get<SensorDto[]>(`${this.API}/hidrologia/sensores`, { params: params({ embalseId }) }));
  }
  serie(q: { sensorId: string; desde: Date; hasta: Date; agregacion: 'RAW' | '5M' | '1H' }) {
    return p(this.http.get<SerieDto>(`${this.API}/hidrologia/series`, { params: params(q) }));
  }
  async cambiarEstadoSensor(sensorId: string, estado: EstadoSensor, motivo: string) {
    await p(this.http.patch<void>(`${this.API}/hidrologia/sensores/${sensorId}/estado`, { estado, motivo }));
  }
}

@Injectable()
export class HttpCompuertasAdapter extends CompuertasPort {
  private readonly API = inject(CONFIG_CONSOLA).apiUrl;
  private readonly http = inject(HttpClient);
  listar(embalseId?: string) {
    return p(this.http.get<CompuertaDto[]>(`${this.API}/compuertas`, { params: params({ embalseId }) }));
  }
  simular(compuertaId: string, aperturaPct: number) {
    return p(this.http.get<SimulacionDto>(`${this.API}/compuertas/${compuertaId}/simulacion`, { params: params({ aperturaPct }) }));
  }
}

@Injectable()
export class HttpManiobrasAdapter extends ManiobrasPort {
  private readonly API = inject(CONFIG_CONSOLA).apiUrl;
  private readonly http = inject(HttpClient);
  private readonly base = `${this.API}/maniobras`;
  listar(f: FiltroManiobrasUi) {
    return p(this.http.get<Pagina<ManiobraDto>>(this.base, { params: params({ ...f }) }));
  }
  detalle(id: string) {
    return p(this.http.get<ManiobraDto>(`${this.base}/${id}`));
  }
  solicitar(i: SolicitarManiobraInput) {
    return p(this.http.post<ManiobraDto>(this.base, i));
  }
  simular(id: string) {
    return p(this.http.post<{ maniobra: ManiobraDto; simulacion: SimulacionDto }>(`${this.base}/${id}/simular`, {}));
  }
  autorizar(id: string) {
    return p(this.http.post<ManiobraDto>(`${this.base}/${id}/autorizar`, {}));
  }
  ejecutar(id: string) {
    return p(this.http.post<ManiobraDto>(`${this.base}/${id}/ejecutar`, {}));
  }
  rechazar(id: string, motivo: string) {
    return p(this.http.post<ManiobraDto>(`${this.base}/${id}/rechazar`, { motivo }));
  }
  cancelar(id: string, motivo: string) {
    return p(this.http.post<ManiobraDto>(`${this.base}/${id}/cancelar`, { motivo }));
  }
  confirmarManual(id: string, i: ConfirmarManualInput) {
    return p(this.http.post<ManiobraDto>(`${this.base}/${id}/confirmar-manual`, i));
  }
}

@Injectable()
export class HttpAlertasAdapter extends AlertasPort {
  private readonly API = inject(CONFIG_CONSOLA).apiUrl;
  private readonly http = inject(HttpClient);
  listar(estado?: string) {
    return p(this.http.get<AlertaDto[]>(`${this.API}/alertas`, { params: params({ estado }) }));
  }
  zonas() {
    return p(this.http.get<ZonaRiesgoDto[]>(`${this.API}/alertas/zonas`));
  }
  emitir(i: EmitirAlertaInput) {
    return p(this.http.post<AlertaDto>(`${this.API}/alertas`, i));
  }
  confirmar(id: string, justificacion?: string) {
    return p(this.http.post<AlertaDto>(`${this.API}/alertas/${id}/confirmar`, justificacion ? { justificacion } : {}));
  }
  cerrar(id: string) {
    return p(this.http.post<AlertaDto>(`${this.API}/alertas/${id}/cerrar`, {}));
  }
}

@Injectable()
export class HttpMfaAdapter extends MfaPort {
  private readonly API = inject(CONFIG_CONSOLA).apiUrl;
  private readonly http = inject(HttpClient);
  estado() {
    return p(this.http.get<MfaEstadoDto>(`${this.API}/auth/mfa`));
  }
  enrolar() {
    return p(this.http.post<MfaEnrolamientoDto>(`${this.API}/auth/mfa/enrolar`, {}));
  }
  async confirmar(codigo: string) {
    await p(this.http.post<void>(`${this.API}/auth/mfa/confirmar`, { codigo }));
  }
  verificar(codigo: string) {
    return p(this.http.post<{ verificadoHasta: string }>(`${this.API}/auth/mfa/verificar`, { codigo }));
  }
}

@Injectable()
export class HttpUsuariosAdapter extends UsuariosPort {
  private readonly API = inject(CONFIG_CONSOLA).apiUrl;
  private readonly http = inject(HttpClient);
  listar(f: { texto?: string; rol?: RolCodigo; estado?: string; pagina: number; tamano: number }) {
    return p(this.http.get<Pagina<UsuarioDto>>(`${this.API}/usuarios`, { params: params(f) }));
  }
  crear(i: CrearUsuarioInput) {
    return p(this.http.post<UsuarioDto>(`${this.API}/usuarios`, i));
  }
  actualizar(id: string, i: ActualizarUsuarioInput) {
    return p(this.http.patch<UsuarioDto>(`${this.API}/usuarios/${id}`, i));
  }
}

@Injectable()
export class HttpDispositivosAdapter extends DispositivosPort {
  private readonly API = inject(CONFIG_CONSOLA).apiUrl;
  private readonly http = inject(HttpClient);
  listar() {
    return p(this.http.get<DispositivoDto[]>(`${this.API}/gestion-dispositivos`));
  }
  registrar(i: RegistrarDispositivoInput) {
    return p(this.http.post<DispositivoConClaveDto>(`${this.API}/gestion-dispositivos`, i));
  }
  rotarClave(id: string) {
    return p(this.http.post<DispositivoConClaveDto>(`${this.API}/gestion-dispositivos/${id}/rotar-clave`, {}));
  }
  revocar(id: string) {
    return p(this.http.post<DispositivoDto>(`${this.API}/gestion-dispositivos/${id}/revocar`, {}));
  }
  configurar(id: string, c: ConfigDispositivoInput) {
    return p(this.http.put<DispositivoDto>(`${this.API}/gestion-dispositivos/${id}/configuracion`, c));
  }
}

@Injectable()
export class HttpAuditoriaAdapter extends AuditoriaPort {
  private readonly API = inject(CONFIG_CONSOLA).apiUrl;
  private readonly http = inject(HttpClient);
  listar(f: Partial<FiltroAuditoria> & { pagina: number; tamano: number }) {
    return p(this.http.get<Pagina<AuditEntryDto>>(`${this.API}/auditoria`, { params: params(f) }));
  }
  verificar() {
    return p(this.http.get<VerificacionCadenaDto>(`${this.API}/auditoria/verificacion`));
  }
}

@Injectable()
export class HttpIndicadoresAdapter extends IndicadoresPort {
  private readonly API = inject(CONFIG_CONSOLA).apiUrl;
  private readonly http = inject(HttpClient);
  calcular(desde: Date, hasta: Date) {
    return p(this.http.get<IndicadoresDto>(`${this.API}/indicadores`, { params: params({ desde, hasta }) }));
  }
}
