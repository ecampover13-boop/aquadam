import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { ESTADOS_MANIOBRA, type IndicadoresDto } from '@aquadam/contracts';
import { IndicadoresPort } from '../../core/ports';
import { AvisosService } from '../../core/avisos.service';
import { ConsolaStore } from '../../application/consola.store';
import { PanelComponent } from '../../shared/ui/panel.component';
import { BarrasComponent, KpiComponent } from '../../shared/ui/kpi.component';
import { ETIQUETAS, num } from '../../shared/formato';

const PERIODOS = [
  { clave: '7d', texto: '7 días', dias: 7 },
  { clave: '30d', texto: '30 días', dias: 30 },
  { clave: '90d', texto: '90 días', dias: 90 },
];

/**
 * Indicadores del producto (RF-12, Fase 9). Cada tarjeta indica su meta: un indicador sin umbral
 * no lleva a ninguna decisión. Las fórmulas están en docs/09-metricas/catalogo-metricas.md.
 */
@Component({
  selector: 'aq-indicadores',
  standalone: true,
  imports: [PanelComponent, KpiComponent, BarrasComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="titulo">
      <h1>Indicadores</h1>
      <div class="seg" role="group" aria-label="Periodo">
        @for (p of periodos; track p.clave) {
          <button type="button" [attr.aria-pressed]="p.clave === periodo()" (click)="cambiar(p.clave)">{{ p.texto }}</button>
        }
      </div>
    </div>

    @if (datos(); as d) {
      <section class="kpis" data-req="RNF-04 RNF-05 RF-12">
        <aq-kpi etiqueta="Disponibilidad de la API" [valor]="fmt(d.disponibilidadApiPct, 2)" unidad="%" contexto="Meta ≥ 99,50 %"
          [alarma]="d.disponibilidadApiPct < 99.5 ? 'critico' : null" />
        <aq-kpi etiqueta="Sensores operativos" [valor]="fmt(d.disponibilidadSensoresPct, 1)" unidad="%" contexto="Meta ≥ 90 %"
          [alarma]="d.disponibilidadSensoresPct < 90 ? 'serio' : null" />
        <aq-kpi etiqueta="MTBF de sensores" [valor]="fmt(d.mtbfSensoresH, 1)" unidad="h" contexto="Tiempo medio entre fallos" />
        <aq-kpi etiqueta="MTTR de sensores" [valor]="fmt(d.mttrSensoresMin, 0)" unidad="min" contexto="Meta ≤ 60 min"
          [alarma]="(d.mttrSensoresMin ?? 0) > 60 ? 'advertencia' : null" />
        <aq-kpi etiqueta="Maniobras con respaldo manual" [valor]="fmt(d.maniobrasConFallbackManualPct, 1)" unidad="%" contexto="Meta ≤ 10 % · confiabilidad del canal remoto"
          [alarma]="d.maniobrasConFallbackManualPct > 10 ? 'serio' : null" />
        <aq-kpi etiqueta="Confirmación de evacuación (p95)" [valor]="d.latenciaAlertaP95s === null ? '—' : fmt(d.latenciaAlertaP95s / 60, 1)" unidad="min"
          [contexto]="d.alertasEmitidas + ' alertas emitidas'" />
      </section>

      <div class="dos">
        <aq-panel titulo="Maniobras por estado" [subtitulo]="'Total ' + totalManiobras() + ' en el periodo'" req="RF-06 RF-12">
          @if (totalManiobras()) { <aq-barras [items]="barras()" /> }
          @else { <p class="ayuda">No hay maniobras en el periodo. Opere una compuerta para generar datos.</p> }
        </aq-panel>
        <aq-panel titulo="Cómo leer estos indicadores" req="RF-12">
          <ul class="lectura">
            <li><b>Disponibilidad</b> = tiempo con /health en OK ÷ tiempo observado. Por debajo de la meta, revise el MTTR antes de añadir capacidad.</li>
            <li><b>Respaldo manual</b> alto indica que el canal remoto con el actuador es poco confiable: priorice su redundancia.</li>
            <li><b>MTBF y MTTR</b> se calculan con los registros de fallo del simulador de campo (fallos.csv) y del monitor de salud.</li>
            <li>Ningún indicador por sí solo demuestra confiabilidad: se leen juntos.</li>
          </ul>
        </aq-panel>
      </div>
    } @else { <p class="ayuda">Calculando indicadores…</p> }
  `,
  styles: `
    .titulo { display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; margin-bottom:12px; }
    .seg { display:flex; gap:6px; }
    .seg button { all:unset; cursor:pointer; padding:6px 10px; border:1px solid var(--linea); border-radius:var(--radio); background:var(--panel); font-size:var(--t-sm); }
    .seg button[aria-pressed='true'] { border-color:var(--accion); box-shadow: inset 0 -3px 0 var(--accion); }
    .seg button:focus-visible { outline:2px solid var(--accion); }
    .kpis { display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:10px; margin-bottom:12px; }
    .dos { display:grid; grid-template-columns: 3fr 2fr; gap:12px; }
    @media (max-width: 1000px) { .dos { grid-template-columns:1fr; } }
    .lectura { margin:0; padding-left:18px; font-size:var(--t-sm); color:var(--tinta-2); display:grid; gap:6px; }
    .ayuda { color:var(--tinta-3); }
  `,
})
export class IndicadoresPage implements OnInit {
  private readonly port = inject(IndicadoresPort);
  private readonly avisos = inject(AvisosService);
  protected readonly consola = inject(ConsolaStore);
  protected readonly periodos = PERIODOS;
  protected readonly periodo = signal('30d');
  protected readonly datos = signal<IndicadoresDto | null>(null);
  protected readonly fmt = (v: number | null, d: number) => num(v, d);

  protected readonly totalManiobras = computed(() => Object.values(this.datos()?.maniobrasPorEstado ?? {}).reduce((a, b) => a + b, 0));
  protected readonly barras = computed(() =>
    ESTADOS_MANIOBRA.map((e) => ({
      etiqueta: ETIQUETAS[e] ?? e,
      valor: this.datos()?.maniobrasPorEstado[e] ?? 0,
      severidad: e === 'REQUIERE_MANUAL' ? ('critico' as const) : undefined,
    })),
  );

  /** La carga inicial se hace al iniciar el componente, no en el constructor. */
  ngOnInit(): void {
    void this.cargar();
  }

  protected cambiar(p: string) {
    this.periodo.set(p);
    void this.cargar();
  }

  private async cargar() {
    const dias = PERIODOS.find((p) => p.clave === this.periodo())!.dias;
    const hasta = new Date();
    try {
      this.datos.set(await this.port.calcular(new Date(hasta.getTime() - dias * 86_400_000), hasta));
    } catch (e) {
      this.avisos.error(e);
    }
  }
}
