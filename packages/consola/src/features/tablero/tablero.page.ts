import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { EstadoEmbalseDto, EventoTiempoReal } from '@aquadam/contracts';
import { HidrologiaPort } from '../../core/ports';
import { ReqDirective } from '../../core/traza';
import { ConsolaStore } from '../../application/consola.store';
import { PanelComponent } from '../../shared/ui/panel.component';
import { KpiComponent } from '../../shared/ui/kpi.component';
import { EstadoComponent } from '../../shared/ui/estado.component';
import { PresaMimicComponent } from '../../shared/ui/presa-mimic.component';
import { TendenciaComponent, type LineaUmbral, type SerieTendencia } from '../../shared/ui/tendencia.component';
import { EtiquetaPipe, HaceCuantoPipe, NumPipe, hora, num } from '../../shared/formato';
import { caudalCompuerta } from '@dominio/hydraulic-simulation/domain/hidraulica';

const SEVERIDAD_SEMAFORO = { VERDE: null, AMARILLO: 'advertencia', NARANJA: 'serio', ROJO: 'critico' } as const;

/**
 * Tablero de operación (RF-12). Una sola pantalla para responder:
 * ¿cómo está cada embalse?, ¿cuánto margen queda?, ¿qué compuertas se mueven?, ¿qué está fallando?
 */
@Component({
  selector: 'aq-tablero',
  standalone: true,
  imports: [RouterLink, ReqDirective, PanelComponent, KpiComponent, EstadoComponent, PresaMimicComponent, TendenciaComponent, EtiquetaPipe, HaceCuantoPipe, NumPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="titulo">
      <h1>Tablero de operación</h1>
      <div class="pestanas" role="tablist" aria-label="Embalse">
        @for (e of consola.embalses(); track e.embalse.id) {
          <button role="tab" type="button" [attr.aria-selected]="e.embalse.id === sel()?.embalse?.id" (click)="seleccion.set(e.embalse.id)">
            {{ e.embalse.nombre }} <aq-estado [valor]="e.semaforo" />
          </button>
        }
      </div>
    </div>

    <section class="kpis" appReq="RF-12 RNF-05">
      @for (e of consola.embalses(); track e.embalse.id) {
        <aq-kpi [etiqueta]="'Nivel · ' + e.embalse.codigo" [valor]="fmt(e.nivelActualM, 2)" unidad="m"
          [contexto]="margen(e)" [alarma]="sevSemaforo(e)" />
      }
      <aq-kpi etiqueta="Descarga total estimada" [valor]="fmt(descargaTotal(), 0)" unidad="m³/s" [contexto]="compuertasAbiertas() + ' compuertas abiertas'" />
      <aq-kpi etiqueta="Sensores en servicio" [valor]="sensoresOk() + ' / ' + consola.sensores().length"
        [alarma]="sensoresOk() < consola.sensores().length ? 'advertencia' : null" contexto="Lecturas válidas en 15 min" />
      <aq-kpi etiqueta="Maniobras en curso" [valor]="'' + consola.maniobrasActivas().length"
        [alarma]="manuales() ? 'critico' : null" [contexto]="manuales() ? manuales() + ' esperan apertura manual' : 'Ninguna requiere campo'" />
    </section>

    @if (sel(); as e) {
      <div class="rejilla">
        <aq-panel class="c7" titulo="Sinóptico de la presa" [subtitulo]="e.embalse.nombre + ' · ' + e.embalse.rio" req="RF-06 RF-11"
          [alarma]="sevSemaforo(e)">
          <a acciones class="btn btn-texto" [routerLink]="['/consola/embalses', e.embalse.id]">Ver detalle</a>
          <aq-presa-mimic [estado]="e" [compuertas]="compuertasSel()" [caudalSalida]="descargaSel()" (seleccion)="irACompuerta($event)" />
          <dl class="pie-mimic">
            <div><dt>Entrada</dt><dd class="dato">{{ e.caudalEntradaM3s | num: 0 }} m³/s</dd></div>
            <div><dt>Salida estimada</dt><dd class="dato">{{ descargaSel() | num: 0 }} m³/s</dd></div>
            <div><dt>Lluvia prevista 24 h</dt><dd class="dato">{{ e.precipitacion24hMm | num: 1 }} mm</dd></div>
            <div><dt>Última lectura</dt><dd>{{ e.ultimaLectura | haceCuanto }}</dd></div>
          </dl>
        </aq-panel>

        <aq-panel class="c5" titulo="Nivel del embalse, últimas 24 h" subtitulo="Promedio cada 5 min · anillo = lectura sospechosa" req="RF-11 RN-07 RN-09">
          <aq-tendencia [series]="seriesNivel()" [umbrales]="umbralesSel()" unidad="m" [alto]="300" />
        </aq-panel>

        <aq-panel class="c6" titulo="Compuertas" req="RF-06" [subtitulo]="e.embalse.nombre">
          <a acciones class="btn btn-texto" routerLink="/consola/compuertas">Operar</a>
          <table class="datos">
            <thead><tr><th>Compuerta</th><th>Tipo</th><th class="num">Apertura</th><th class="num">Caudal</th><th>Estado</th></tr></thead>
            <tbody>
              @for (c of compuertasSel(); track c.id) {
                <tr>
                  <td class="dato">{{ c.codigo }}</td><td>{{ c.tipo }}</td>
                  <td class="num"><span class="barra-mini"><span [style.width.%]="c.aperturaPct"></span></span>{{ c.aperturaPct }} %</td>
                  <td class="num">{{ caudalDe(c.id) | num: 0 }} m³/s</td>
                  <td><aq-estado [valor]="c.estado" /></td>
                </tr>
              }
            </tbody>
          </table>
        </aq-panel>

        <aq-panel class="c6" titulo="Maniobras en curso" req="RF-06 RN-14" [alarma]="manuales() ? 'critico' : null">
          <a acciones class="btn btn-texto" routerLink="/consola/maniobras">Historial</a>
          <ul class="lista">
            @for (m of consola.maniobrasActivas(); track m.id) {
              <li>
                <span class="dato">{{ m.compuertaCodigo }}</span>
                <span class="num">{{ m.aperturaAnteriorPct }} → {{ m.aperturaObjetivoPct }} %</span>
                <aq-estado [valor]="m.estado" />
                <small>{{ m.actualizadaEn | haceCuanto }}</small>
              </li>
            } @empty { <li class="vacio">No hay maniobras en curso.</li> }
          </ul>
        </aq-panel>

        <aq-panel class="c4" titulo="Caudal de entrada, 24 h" req="RF-11">
          <aq-tendencia [series]="seriesCaudal()" unidad="m³/s" [decimales]="0" [alto]="200" />
        </aq-panel>

        <aq-panel class="c4" titulo="Salud de sensores" req="RNF-05 RN-07">
          <ul class="lista">
            @for (s of sensoresSel(); track s.id) {
              <li><span class="dato">{{ s.codigo }}</span><span>{{ s.tipo | etiqueta }}</span>
                <aq-estado [valor]="sinSenal(s.ultimoHeartbeat) && s.estado === 'OK' ? 'DEGRADADO' : s.estado"
                  [etiqueta]="sinSenal(s.ultimoHeartbeat) && s.estado === 'OK' ? 'Sin señal' : null" />
                <small>{{ s.ultimoHeartbeat | haceCuanto }}</small></li>
            }
          </ul>
        </aq-panel>

        <aq-panel class="c4" titulo="Eventos en vivo" subtitulo="Cambios de estado recibidos por el canal en tiempo real" req="RF-10 RF-13">
          <ol class="eventos" aria-live="off">
            @for (ev of eventosRelevantes(); track $index) {
              <li><time class="num">{{ horaDe(ev.ts) }}</time><span>{{ describir(ev) }}</span></li>
            } @empty { <li class="vacio">Esperando eventos…</li> }
          </ol>
        </aq-panel>
      </div>
    } @else {
      <p class="cargando">Cargando datos de los embalses…</p>
    }
  `,
  styles: `
    .titulo { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; margin-bottom:12px; }
    .pestanas { display:flex; gap:6px; }
    .pestanas button { all:unset; cursor:pointer; display:flex; gap:8px; align-items:center; padding:6px 10px; border:1px solid var(--linea); border-radius:var(--radio); background:var(--panel); font-size:var(--t-sm); font-weight:500; }
    .pestanas button[aria-selected='true'] { border-color:var(--accion); box-shadow: inset 0 -3px 0 var(--accion); }
    .pestanas button:focus-visible { outline:2px solid var(--accion); }
    .kpis { display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:10px; margin-bottom:12px; }
    .rejilla { display:grid; grid-template-columns:repeat(12, 1fr); gap:12px; }
    .c7 { grid-column: span 7; } .c5 { grid-column: span 5; } .c6 { grid-column: span 6; } .c4 { grid-column: span 4; }
    @media (max-width: 1200px) { .c7, .c5 { grid-column: span 12; } .c4 { grid-column: span 6; } }
    /* Teléfono (ADR-09 paso 5): diseño para menos de 600 px */
    @media (max-width: 600px) { .c4 { grid-column: span 12; } .pie-mimic { grid-template-columns:repeat(2, 1fr); } .lista li { grid-template-columns: 76px 1fr; } }
    @media (max-width: 800px) { .c6, .c4 { grid-column: span 12; } }
    .pie-mimic { display:grid; grid-template-columns:repeat(4, 1fr); gap:8px; margin:8px 0 0; border-top:1px solid var(--linea-suave); padding-top:8px; }
    .pie-mimic dt { font-size:var(--t-xs); color:var(--tinta-3); } .pie-mimic dd { margin:0; }
    .barra-mini { display:inline-block; width:46px; height:6px; background:var(--linea-suave); border-radius:3px; margin-right:6px; vertical-align:middle; overflow:hidden; }
    .barra-mini span { display:block; height:100%; background:var(--agua); }
    .lista { list-style:none; margin:0; padding:0; }
    .lista li { display:grid; grid-template-columns: 90px 1fr auto auto; gap:8px; align-items:center; padding:7px 0; border-bottom:1px solid var(--linea-suave); font-size:var(--t-sm); }
    .lista small { color:var(--tinta-3); }
    .vacio { display:block !important; color:var(--tinta-3); }
    .eventos { list-style:none; margin:0; padding:0; max-height:220px; overflow:auto; font-size:var(--t-sm); }
    .eventos li { display:grid; grid-template-columns:64px 1fr; gap:8px; padding:4px 0; border-bottom:1px solid var(--linea-suave); }
    .eventos time { color:var(--tinta-3); }
    .cargando { color:var(--tinta-3); }
  `,
})
export class TableroPage {
  protected readonly consola = inject(ConsolaStore);
  private readonly hidrologia = inject(HidrologiaPort);
  private readonly router = inject(Router);
  protected readonly fmt = num;
  protected readonly horaDe = hora;

  protected readonly seleccion = signal<string | null>(null);
  protected readonly sel = computed<EstadoEmbalseDto | null>(() => {
    const lista = this.consola.embalses();
    return lista.find((e) => e.embalse.id === this.seleccion()) ?? lista[0] ?? null;
  });
  protected readonly seriesNivel = signal<SerieTendencia[]>([]);
  protected readonly seriesCaudal = signal<SerieTendencia[]>([]);

  constructor() {
    // Recarga las series al cambiar de embalse o cada vez que la consola se refresca (máx. cada 2 s).
    effect(() => {
      const e = this.sel();
      this.consola.actualizadoEn();
      if (e) untracked(() => void this.cargarSeries(e.embalse.id));
    });
  }

  protected readonly compuertasSel = computed(() => this.consola.compuertas().filter((c) => c.embalseId === this.sel()?.embalse.id));
  protected readonly sensoresSel = computed(() => this.consola.sensores().filter((s) => s.embalseId === this.sel()?.embalse.id));
  protected readonly sensoresOk = computed(() => this.consola.sensores().filter((s) => s.estado === 'OK' && !this.sinSenal(s.ultimoHeartbeat)).length);
  protected readonly compuertasAbiertas = computed(() => this.consola.compuertas().filter((c) => c.aperturaPct > 0).length);
  protected readonly manuales = computed(() => this.consola.maniobrasActivas().filter((m) => m.estado === 'REQUIERE_MANUAL').length);

  protected readonly umbralesSel = computed<LineaUmbral[]>(() =>
    (this.sel()?.umbrales ?? [])
      .filter((u) => u.nivel !== 'VERDE')
      .map((u) => ({
        valor: u.valorMinM,
        etiqueta: `${u.nivel === 'AMARILLO' ? 'Vigilancia' : u.nivel === 'NARANJA' ? 'Alerta' : 'Emergencia'} ${num(u.valorMinM, 1)}`,
        severidad: u.nivel === 'AMARILLO' ? 'advertencia' : u.nivel === 'NARANJA' ? 'serio' : 'critico',
      })),
  );

  /** Caudal por compuerta con la MISMA ecuación del backend (dominio hydraulic-simulation). */
  protected caudalDe(compuertaId: string): number {
    const c = this.consola.compuertas().find((x) => x.id === compuertaId);
    const e = this.consola.embalses().find((x) => x.embalse.id === c?.embalseId);
    if (!c || e?.nivelActualM == null) return 0;
    return caudalCompuerta(c, c.aperturaPct, e.nivelActualM).caudalM3s;
  }

  protected readonly descargaSel = computed(() => this.compuertasSel().reduce((s, c) => s + this.caudalDe(c.id), 0));
  protected readonly descargaTotal = computed(() => this.consola.compuertas().reduce((s, c) => s + this.caudalDe(c.id), 0));

  protected margen(e: EstadoEmbalseDto): string {
    if (e.nivelActualM === null) return 'Sin lecturas válidas';
    const siguiente = e.umbrales.filter((u) => u.valorMinM > e.nivelActualM!).sort((a, b) => a.valorMinM - b.valorMinM)[0];
    return siguiente ? `${num(siguiente.valorMinM - e.nivelActualM, 2)} m hasta ${siguiente.nivel === 'AMARILLO' ? 'vigilancia' : siguiente.nivel === 'NARANJA' ? 'alerta' : 'emergencia'}` : 'Sobre el umbral de emergencia';
  }

  protected sevSemaforo(e: EstadoEmbalseDto) {
    return SEVERIDAD_SEMAFORO[e.semaforo];
  }

  protected sinSenal(ts: string | null): boolean {
    return !ts || Date.now() - new Date(ts).getTime() > 10 * 60_000;
  }

  protected readonly eventosRelevantes = computed(() => this.consola.ultimosEventos().filter((e) => e.tipo !== 'LECTURA').slice(0, 25));

  protected describir(e: EventoTiempoReal): string {
    const cod = (id: string) => this.consola.compuertas().find((c) => c.id === id)?.codigo ?? 'Compuerta';
    switch (e.tipo) {
      case 'MANIOBRA': return `${cod(e.compuertaId)}: maniobra ${({ SOLICITADA: 'solicitada', SIMULADA: 'simulada', AUTORIZADA: 'autorizada', EN_EJECUCION: 'en ejecución', EJECUTADA: 'ejecutada', REQUIERE_MANUAL: 'requiere apertura manual', CONFIRMADA_MANUAL: 'confirmada en campo', RECHAZADA: 'rechazada', CANCELADA: 'cancelada' } as Record<string, string>)[e.estado]}`;
      case 'COMPUERTA': return `${cod(e.compuertaId)}: apertura ${e.aperturaPct} %`;
      case 'SEMAFORO': return `Semáforo de ${this.consola.embalses().find((x) => x.embalse.id === e.embalseId)?.embalse.nombre}: ${e.anterior} → ${e.actual}`;
      case 'ALERTA': return `Alerta de evacuación: ${e.estado.toLowerCase()}`;
      case 'APERTURA_FUERA_DE_REGLA': return `${cod(e.compuertaId)}: ALERTA, apertura física ${e.aperturaPct} % fuera de regla (${e.motivos.map((m) => (m === 'SOBRE_LIMITE_SIN_EVACUACION' ? 'sobre 40 % sin evacuación' : 'paso mayor al máximo')).join(' y ')})`;
      case 'SENSOR': return `Sensor cambió a ${e.estado.toLowerCase()}`;
      default: return '';
    }
  }

  protected irACompuerta(id: string) {
    void this.router.navigate(['/consola/compuertas'], { queryParams: { id } });
  }

  private async cargarSeries(embalseId: string) {
    const sensores = this.consola.sensores().filter((s) => s.embalseId === embalseId);
    const hasta = new Date();
    const desde = new Date(hasta.getTime() - 24 * 3.6e6);
    const serie = async (id: string, nombre: string): Promise<SerieTendencia> => {
      const r = await this.hidrologia.serie({ sensorId: id, desde, hasta, agregacion: '5M' });
      return { id, nombre, puntos: r.puntos.map((p) => ({ t: new Date(p.ts).getTime(), v: p.valor, sospechosa: p.calidad === 'SOSPECHOSA' })) };
    };
    try {
      const [nivel, caudal] = await Promise.all([
        Promise.all(sensores.filter((s) => s.tipo === 'NIVEL').map((s) => serie(s.id, s.codigo))),
        Promise.all(sensores.filter((s) => s.tipo === 'CAUDAL').map((s) => serie(s.id, s.codigo))),
      ]);
      this.seriesNivel.set(nivel);
      this.seriesCaudal.set(caudal);
    } catch {
      /* se mantiene la última serie */
    }
  }
}
