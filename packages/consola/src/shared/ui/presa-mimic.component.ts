import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { CompuertaDto, EstadoEmbalseDto } from '@aquadam/contracts';
import { num } from '../formato';

const W = 640;
const H = 260;
const PRESA_X = 360; // paramento aguas arriba
const BASE_Y = 236;
const CIMA_Y = 30;

/**
 * Sinóptico de la presa (corte transversal). Es el elemento central de la consola:
 * el ingeniero ve de un vistazo cuánto margen queda hasta cada umbral y cómo están las compuertas.
 * Respeta ISA-101: el agua tiene su color de proceso; el resto es gris; solo una anormalidad colorea.
 */
@Component({
  selector: 'aq-presa-mimic',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg [attr.viewBox]="'0 0 ' + W + ' ' + H" role="group" [attr.aria-label]="descripcion()">
      <defs>
        <pattern id="trama-fs" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="var(--serio)" stroke-width="2" />
        </pattern>
      </defs>

      <!-- terreno -->
      <path class="terreno" [attr.d]="'M0 ' + BASE_Y + ' L' + W + ' ' + BASE_Y" />

      <!-- embalse -->
      @if (yNivel(); as yn) {
        <path class="agua" [attr.d]="'M16 ' + yn + ' L' + PRESA_X + ' ' + yn + ' L' + PRESA_X + ' ' + BASE_Y + ' L40 ' + BASE_Y + ' Z'" />
        <line class="superficie" x1="16" [attr.x2]="PRESA_X" [attr.y1]="yn" [attr.y2]="yn" />
      }

      <!-- umbrales sobre el paramento -->
      @for (u of umbrales(); track u.nivel) {
        <line class="umbral" [class]="'umbral u-' + u.nivel" x1="200" [attr.x2]="PRESA_X" [attr.y1]="u.y" [attr.y2]="u.y" />
        <text class="etq" x="196" [attr.y]="u.y + 4" text-anchor="end">{{ u.texto }}</text>
      }
      <line class="coronacion" x1="200" [attr.x2]="PRESA_X + 60" [attr.y1]="yCoronacion()" [attr.y2]="yCoronacion()" />
      <text class="etq" x="196" [attr.y]="yCoronacion() + 4" text-anchor="end">Coronación {{ fmt(estado().embalse.cotaCoronacionM, 1) }} m</text>

      <!-- cuerpo de la presa -->
      <path class="presa" [attr.d]="cuerpoPresa()" />

      <!-- compuertas -->
      @for (c of compuertasDibujo(); track c.id) {
        <g class="compuerta" [class.en-maniobra]="c.estado === 'EN_MANIOBRA'" [class.fuera]="c.estado === 'FUERA_SERVICIO'"
           tabindex="0" role="button" [attr.aria-label]="c.corto + ' ' + c.aperturaPct + ' %'" [attr.aria-description]="'Compuerta ' + c.codigo + ', apertura ' + c.aperturaPct + ' %'"
           (click)="seleccion.emit(c.id)" (keydown.enter)="seleccion.emit(c.id)">
          <rect class="marco" [attr.x]="c.x" [attr.y]="c.y" width="22" [attr.height]="c.h" />
          <rect class="abertura" [attr.x]="c.x + 2" [attr.y]="c.y + c.h - c.hAbierta" width="18" [attr.height]="c.hAbierta" />
          @if (c.estado === 'FUERA_SERVICIO') { <rect [attr.x]="c.x" [attr.y]="c.y" width="22" [attr.height]="c.h" fill="url(#trama-fs)" /> }
          <!-- Un solo <text> con un espacio real entre código y porcentaje: así el nombre accesible ("CA1 10 %") contiene el texto visible (WCAG 2.5.3) -->
          <text text-anchor="middle"><tspan class="etq-c" [attr.x]="c.x + 11" [attr.y]="c.y - 6">{{ c.corto }}</tspan>{{ ' ' }}<tspan class="pct" [attr.x]="c.x + 11" [attr.y]="c.y + c.h + 14">{{ c.aperturaPct }} %</tspan></text>
        </g>
      }

      <!-- río aguas abajo -->
      <path class="rio" [attr.d]="'M' + (PRESA_X + 150) + ' ' + (BASE_Y - 8) + ' L' + (W - 8) + ' ' + (BASE_Y - 8)" [attr.stroke-width]="grosorRio()" />

      <!-- lectura principal -->
      <g class="lectura" transform="translate(24 30)">
        <text class="nivel">{{ fmt(estado().nivelActualM, 2) }}<tspan class="u"> m</tspan></text>
        <text class="tend" y="22">{{ tendencia() }}</text>
      </g>
    </svg>
  `,
  styles: `
    :host { display:block; }
    svg { width:100%; height:auto; display:block; }
    .terreno { stroke: var(--tinta-3); stroke-width:2; }
    .agua { fill: var(--agua-fondo); }
    .superficie { stroke: var(--agua); stroke-width:2.5; }
    .presa { fill: var(--linea); stroke: var(--tinta-3); stroke-width:1; }
    .umbral { stroke-width:1; stroke-dasharray:4 3; stroke: var(--tinta-3); }
    .u-AMARILLO { stroke: var(--advertencia); } .u-NARANJA { stroke: var(--serio); } .u-ROJO { stroke: var(--critico); }
    .coronacion { stroke: var(--tinta); stroke-width:1; }
    .etq { fill: var(--tinta-2); font: 500 11px var(--fuente-datos); font-variant-numeric: tabular-nums; }
    .compuerta { cursor:pointer; }
    .compuerta:focus-visible .marco { stroke: var(--accion); stroke-width:2.5; }
    .marco { fill: var(--panel-alto); stroke: var(--tinta-2); stroke-width:1.25; }
    .abertura { fill: var(--agua); }
    .en-maniobra .marco { stroke: var(--advertencia); stroke-width:2.5; stroke-dasharray:4 3; animation: correr 0.8s linear infinite; }
    .fuera .marco { stroke: var(--serio); }
    @keyframes correr { to { stroke-dashoffset: -14; } }
    .etq-c { fill: var(--tinta-2); font: 600 10px var(--fuente-datos); }
    .pct { fill: var(--tinta); font: 600 12px var(--fuente-datos); font-variant-numeric: tabular-nums; }
    .rio { stroke: var(--agua); stroke-linecap: round; fill:none; }
    .nivel { fill: var(--tinta); font: 600 34px var(--fuente-datos); font-variant-numeric: tabular-nums; }
    .nivel .u { font-size:16px; fill: var(--tinta-2); }
    .tend { fill: var(--tinta-2); font: 500 13px var(--fuente-datos); }
  `,
})
export class PresaMimicComponent {
  readonly estado = input.required<EstadoEmbalseDto>();
  readonly compuertas = input<CompuertaDto[]>([]);
  readonly caudalSalida = input<number | null>(null);
  readonly seleccion = output<string>();

  protected readonly W = W;
  protected readonly H = H;
  protected readonly PRESA_X = PRESA_X;
  protected readonly BASE_Y = BASE_Y;
  protected readonly fmt = num;

  private readonly escala = computed(() => {
    const e = this.estado().embalse;
    const min = e.nivelMinOperacionM - 4;
    const max = e.cotaCoronacionM + 1;
    return (v: number) => BASE_Y - ((v - min) / (max - min)) * (BASE_Y - CIMA_Y);
  });

  protected readonly yNivel = computed(() => {
    const n = this.estado().nivelActualM;
    return n === null ? null : this.escala()(n);
  });
  protected readonly yCoronacion = computed(() => this.escala()(this.estado().embalse.cotaCoronacionM));

  protected readonly umbrales = computed(() =>
    this.estado()
      .umbrales.filter((u) => u.nivel !== 'VERDE')
      .map((u) => ({ nivel: u.nivel, y: this.escala()(u.valorMinM), texto: `${etq(u.nivel)} ${num(u.valorMinM, 1)} m` })),
  );

  protected readonly cuerpoPresa = computed(() => {
    const yc = this.yCoronacion();
    return `M${PRESA_X} ${yc} L${PRESA_X + 34} ${yc} L${PRESA_X + 150} ${BASE_Y} L${PRESA_X} ${BASE_Y} Z`;
  });

  protected readonly compuertasDibujo = computed(() => {
    const cs = this.compuertas();
    return cs.map((c, i) => {
      const yBase = this.escala()(this.estado().embalse.cotaCoronacionM) + 28 + (c.tipo.includes('fondo') ? 110 : 0);
      const h = c.tipo.includes('fondo') ? 30 : 52;
      return {
        ...c,
        corto: c.codigo.split('-').at(-1) ?? c.codigo,
        x: PRESA_X + 40 + (i % 3) * 30 + (c.tipo.includes('fondo') ? 30 : 0),
        y: Math.min(yBase, BASE_Y - h - 18),
        h,
        hAbierta: (c.aperturaPct / 100) * (h - 4),
      };
    });
  });

  protected readonly grosorRio = computed(() => {
    const q = this.caudalSalida() ?? 0;
    return Math.max(3, Math.min(22, 3 + Math.sqrt(q) * 0.6));
  });

  protected readonly tendencia = computed(() => {
    const t = this.estado().tendenciaMh;
    if (t === null) return 'Tendencia: sin datos suficientes';
    const flecha = t > 0.02 ? '▲' : t < -0.02 ? '▼' : '▶';
    return `${flecha} ${t > 0 ? '+' : ''}${num(t, 2)} m/h`;
  });

  protected readonly descripcion = computed(() => {
    const e = this.estado();
    return `Sinóptico de ${e.embalse.nombre}. Nivel ${num(e.nivelActualM, 2)} metros. ${this.tendencia()}. ` +
      this.compuertas().map((c) => `${c.codigo} al ${c.aperturaPct} %`).join(', ');
  });
}

function etq(n: string) {
  return n === 'AMARILLO' ? 'Vigilancia' : n === 'NARANJA' ? 'Alerta' : n === 'ROJO' ? 'Emergencia' : n;
}
