import type { AuditTrailPort, ClockPort, EventBusPort, UnitOfWorkPort } from '../../../../shared-kernel/application/ports';
import { exigirPermiso } from '../../../../shared-kernel/application/autorizacion';
import { ejecutarAuditado } from '../../../../shared-kernel/application/ejecutar-auditado';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import type { DomainEvent } from '../../../../shared-kernel/domain/domain-event';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import {
  calcularSemaforo,
  clasificarLectura,
  tendenciaMetrosPorHora,
  type EstadoSensor,
  type NivelSemaforo,
} from '../../domain/hidrologia';
import type { ConsultasHidrologia, EstadoEmbalse, GestionSensores, IngestaLecturas } from '../ports/in';
import type { EmbalseRepository, LecturaRepository, PronosticoPort, SensorRepository, SensorVista } from '../ports/out';

export interface HidrologiaDeps {
  embalses: EmbalseRepository;
  sensores: SensorRepository;
  lecturas: LecturaRepository;
  pronostico: PronosticoPort;
  uow: UnitOfWorkPort;
  audit: AuditTrailPort;
  bus: EventBusPort;
  clock: ClockPort;
  /** RNF-06: vigencia de la foto del estado de los embalses (varias consultas simultáneas comparten una). 0 = sin caché. */
  cacheEstadosMs?: number;
}

/** Ventana de lecturas consideradas "actuales" para el semáforo. */
const VENTANA_ACTUAL_MIN = 15;
const VENTANA_TENDENCIA_MIN = 60;

/**
 * P1 Ingesta y evaluación hidrológica + consultas para paneles y semáforo público.
 * @req RN-07 @req RN-09 @req RF-11 @req RF-14
 */
export class HidrologiaService implements ConsultasHidrologia, IngestaLecturas, GestionSensores {
  /** Último semáforo emitido por embalse, para detectar cambios y avisar a la consola. */
  private readonly ultimoSemaforo = new Map<string, NivelSemaforo>();

  /** Foto reciente del estado de los embalses y su momento (RNF-06). Se comparte aunque aún esté calculándose. */
  private fotoEstados: { en: number; datos: Promise<EstadoEmbalse[]> } | null = null;

  constructor(private readonly d: HidrologiaDeps) {}

  async registrar(lote: { sensorCodigo: string; valor: number; ts: Date }[], actor: Actor) {
    exigirPermiso(actor, 'LECTURAS_INGESTAR');
    const eventos: DomainEvent[] = [];
    const filas: { sensorId: string; ts: Date; valor: number; calidad: 'VALIDA' | 'SOSPECHOSA' | 'DESCARTADA' }[] = [];
    const embalsesTocados = new Set<string>();
    const cache = new Map<string, SensorVista | null>();
    const anterior = new Map<string, number | null>();

    for (const l of [...lote].sort((a, b) => a.ts.getTime() - b.ts.getTime())) {
      if (!cache.has(l.sensorCodigo)) cache.set(l.sensorCodigo, await this.d.sensores.porCodigo(l.sensorCodigo));
      const s = cache.get(l.sensorCodigo);
      if (!s) continue; // sensor desconocido: se ignora (se registra en log del adaptador)
      const prev = anterior.has(s.id) ? anterior.get(s.id)! : s.ultimoValor;
      const calidad = clasificarLectura(l.valor, s, prev);
      filas.push({ sensorId: s.id, ts: l.ts, valor: l.valor, calidad });
      if (calidad !== 'DESCARTADA') anterior.set(s.id, l.valor);
      embalsesTocados.add(s.embalseId);
      eventos.push({
        tipo: 'LecturaRegistrada',
        agregadoId: s.id,
        ocurridoEn: this.d.clock.now(),
        datos: { embalseId: s.embalseId, ts: l.ts.toISOString(), valor: l.valor, calidad },
      });
    }

    await this.d.uow.run(async () => {
      await this.d.lecturas.insertarLote(filas);
      for (const [id, valor] of anterior) {
        const ultima = filas.filter((f) => f.sensorId === id).at(-1)!;
        if (valor !== null) await this.d.sensores.registrarHeartbeat(id, ultima.ts, valor);
      }
    });

    for (const embalseId of embalsesTocados) {
      const estado = await this.estadoDe(embalseId);
      const previo = this.ultimoSemaforo.get(embalseId);
      if (estado && previo && previo !== estado.semaforo) {
        eventos.push({
          tipo: 'SemaforoCambiado',
          agregadoId: embalseId,
          ocurridoEn: this.d.clock.now(),
          datos: { anterior: previo, actual: estado.semaforo, nivelM: estado.nivelActualM },
        });
      }
      if (estado) this.ultimoSemaforo.set(embalseId, estado.semaforo);
    }
    await this.d.bus.publish(eventos);

    return {
      aceptadas: filas.filter((f) => f.calidad === 'VALIDA').length,
      sospechosas: filas.filter((f) => f.calidad === 'SOSPECHOSA').length,
      descartadas: filas.filter((f) => f.calidad === 'DESCARTADA').length,
    };
  }

  /**
   * @req RNF-06 Con muchas consultas a la vez (semáforo público) se calcula UNA vez por ventana de `cacheEstadosMs`;
   * las demás esperan esa misma consulta. Si falla, no se guarda: la siguiente consulta reintenta.
   */
  async estadoEmbalses(): Promise<EstadoEmbalse[]> {
    const vigenciaMs = this.d.cacheEstadosMs ?? 0;
    if (vigenciaMs <= 0) return this.calcularEstados();
    const ahora = this.d.clock.now().getTime();
    if (this.fotoEstados && ahora - this.fotoEstados.en < vigenciaMs) return this.fotoEstados.datos;
    const datos = this.calcularEstados();
    const foto = { en: ahora, datos };
    this.fotoEstados = foto;
    datos.catch(() => { if (this.fotoEstados === foto) this.fotoEstados = null; });
    return datos;
  }

  private async calcularEstados(): Promise<EstadoEmbalse[]> {
    const embalses = await this.d.embalses.listar();
    const estados = await Promise.all(embalses.map((e) => this.estadoDe(e.id)));
    return estados.filter((e): e is EstadoEmbalse => e !== null);
  }

  async nivelActualM(embalseId: string) {
    return (await this.estadoDe(embalseId))?.nivelActualM ?? null;
  }

  sensores(embalseId?: string) {
    return embalseId ? this.d.sensores.deEmbalse(embalseId) : this.d.sensores.todos();
  }

  async serie(sensorId: string, desde: Date, hasta: Date, agregacion: 'RAW' | '5M' | '1H') {
    const sensor = await this.d.sensores.porId(sensorId);
    if (!sensor) throw new DomainError('NO_ENCONTRADO', `Sensor ${sensorId}`);
    return { sensor, puntos: await this.d.lecturas.serie(sensorId, desde, hasta, agregacion) };
  }

  async cambiarEstado(sensorId: string, estado: EstadoSensor, motivo: string, actor: Actor) {
    exigirPermiso(actor, 'SENSORES_GESTIONAR');
    const ctx = { actor, accion: 'SENSOR_CAMBIAR_ESTADO', entidad: 'Sensor', entidadId: sensorId };
    const anterior = await ejecutarAuditado(this.d, ctx, async () => {
      const s = await this.d.sensores.porId(sensorId);
      if (!s) throw new DomainError('NO_ENCONTRADO', `Sensor ${sensorId}`);
      await this.d.sensores.cambiarEstado(sensorId, estado);
      await this.d.audit.registrar({ ...ctx, resultado: 'OK', detalle: { anterior: s.estado, nuevo: estado, motivo } });
      return s.estado;
    });
    await this.d.bus.publish([
      { tipo: 'SensorCambioEstado', agregadoId: sensorId, ocurridoEn: this.d.clock.now(), datos: { estado, anterior } },
    ]);
  }

  private async estadoDe(embalseId: string): Promise<EstadoEmbalse | null> {
    const embalse = await this.d.embalses.porId(embalseId);
    if (!embalse) return null;
    const ahora = this.d.clock.now();
    const [sensores, umbrales] = await Promise.all([
      this.d.sensores.deEmbalse(embalseId),
      this.d.embalses.umbralesVigentes(embalseId, ahora),
    ]);
    const porId = new Map(sensores.map((s) => [s.id, s]));
    const lecturas = await this.d.lecturas.ultimas(
      sensores.map((s) => s.id),
      new Date(ahora.getTime() - VENTANA_TENDENCIA_MIN * 60_000),
    );
    const recientes = lecturas.filter((l) => l.ts.getTime() >= ahora.getTime() - VENTANA_ACTUAL_MIN * 60_000);

    const deTipo = (tipo: SensorVista['tipo']) => (l: { sensorId: string }) => porId.get(l.sensorId)?.tipo === tipo;
    const ultimaPorSensor = new Map<string, (typeof recientes)[number]>();
    for (const l of recientes) {
      const prev = ultimaPorSensor.get(l.sensorId);
      if (!prev || prev.ts < l.ts) ultimaPorSensor.set(l.sensorId, l);
    }
    const ultimasNivel = [...ultimaPorSensor.values()].filter(deTipo('NIVEL'));
    const sem = calcularSemaforo(
      ultimasNivel.map((l) => ({ sensorEstado: porId.get(l.sensorId)!.estado, calidad: l.calidad, valor: l.valor })),
      umbrales,
    );

    const nivelValido = lecturas.filter(
      (l) => deTipo('NIVEL')(l) && l.calidad === 'VALIDA' && ['OK', 'DEGRADADO'].includes(porId.get(l.sensorId)!.estado),
    );
    const caudal = [...ultimaPorSensor.values()].find((l) => deTipo('CAUDAL')(l) && l.calidad === 'VALIDA');
    const pron = await this.d.pronostico.precipitacion24hMm(embalse.latitud, embalse.longitud).catch(() => null);

    return {
      embalse,
      nivelActualM: sem.nivelM,
      tendenciaMh: tendenciaMetrosPorHora(nivelValido.map((l) => ({ ts: l.ts, valor: l.valor }))),
      caudalEntradaM3s: caudal?.valor ?? null,
      precipitacion24hMm: pron?.mm ?? null,
      semaforo: sem.semaforo,
      sinDatos: sem.sinDatos,
      umbrales,
      ultimaLectura: recientes.length ? new Date(Math.max(...recientes.map((l) => l.ts.getTime()))) : null,
      sensoresOk: sensores.filter((s) => s.estado === 'OK').length,
      sensoresTotal: sensores.length,
    };
  }
}
