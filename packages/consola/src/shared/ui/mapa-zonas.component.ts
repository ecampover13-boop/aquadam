import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import * as L from 'leaflet';
import { capaBase } from '../mapa-base';
import type { ZonaRiesgoDto } from '@aquadam/contracts';

type Zona = Omit<ZonaRiesgoDto, 'suscritos'> & { suscritos?: number };

/**
 * Mapa de zonas de riesgo (OpenStreetMap, sin API key).
 * Relleno por estado de alerta (sin alerta: gris; emitida: naranja; evacuación confirmada: contorno grueso).
 * El riesgo de la zona se codifica con el GROSOR del borde, no con otro color, para no competir con la alerta.
 */
@Component({
  selector: 'aq-mapa-zonas',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div #mapa class="mapa" [style.height.px]="alto()" role="region" aria-label="Mapa de zonas de riesgo"></div>
    <ul class="leyenda">
      <li><span class="m gris"></span>Sin alerta</li>
      <li><span class="m serio"></span>Alerta emitida</li>
      <li><span class="m conf"></span>Evacuación confirmada</li>
      <li><span class="m grueso"></span>Borde grueso: riesgo alto</li>
    </ul>`,
  styles: `
    :host { display:block; }
    .mapa { width:100%; border-radius:var(--radio); border:1px solid var(--linea); }
    .leyenda { list-style:none; display:flex; flex-wrap:wrap; gap:12px; padding:6px 0 0; margin:0; font-size:var(--t-xs); color:var(--tinta-2); }
    .m { display:inline-block; width:14px; height:10px; margin-right:5px; vertical-align:middle; border:1px solid var(--tinta-3); }
    .gris { background:#9aa3a1; } .serio { background: var(--serio); } .conf { background:#9aa3a1; border:2px solid var(--critico); }
    .grueso { background:transparent; border:3px solid var(--tinta-2); }
  `,
})
export class MapaZonasComponent {
  readonly zonas = input.required<Zona[]>();
  readonly alto = input(360);
  readonly seleccionada = input<string | null>(null);
  readonly zonaClic = output<string>();

  private readonly contenedor = viewChild.required<ElementRef<HTMLDivElement>>('mapa');
  private mapa: L.Map | null = null;
  private capa: L.GeoJSON | null = null;
  private encuadrado = false;
  private observador: ResizeObserver | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.observador?.disconnect();
      this.mapa?.remove();
    });
    effect(() => {
      const zonas = this.zonas();
      const sel = this.seleccionada();
      this.asegurarMapa();
      this.dibujar(zonas, sel);
    });
  }

  private asegurarMapa() {
    if (this.mapa) return;
    this.mapa = L.map(this.contenedor().nativeElement, { zoomControl: true, attributionControl: true }).setView([-1.6, -79.8], 10);
    capaBase().addTo(this.mapa);
    // @req RF-11: en el teléfono (Ionic, barras del sistema) el contenedor cambia de tamaño después de crear el mapa;
    // sin recalcular, Leaflet solo pinta los mosaicos del tamaño inicial y el resto queda vacío.
    if (typeof ResizeObserver !== 'undefined') {
      this.observador = new ResizeObserver(() => this.mapa?.invalidateSize());
      this.observador.observe(this.contenedor().nativeElement);
    }
    setTimeout(() => this.mapa?.invalidateSize(), 0);
  }

  private dibujar(zonas: Zona[], sel: string | null) {
    this.capa?.remove();
    const fc = {
      type: 'FeatureCollection' as const,
      features: zonas.map((z) => ({ type: 'Feature' as const, properties: z, geometry: z.geometria })),
    };
    this.capa = L.geoJSON(fc as never, {
      style: (f) => {
        const z = f?.properties as Zona;
        const estado = z.alertaActiva?.estado;
        return {
          color: estado === 'CONFIRMADA' ? '#dc3c3d' : z.id === sel ? '#2f5e73' : '#56625f',
          weight: z.nivelRiesgo === 'ALTO' ? 4 : z.nivelRiesgo === 'MEDIO' ? 2.5 : 1.5,
          fillColor: estado === 'EMITIDA' ? '#f18a59' : '#9aa3a1',
          fillOpacity: z.id === sel ? 0.6 : 0.4,
        };
      },
      onEachFeature: (f, layer) => {
        const z = f.properties as Zona;
        layer.bindTooltip(`<b>${z.nombre}</b><br>${z.poblacionEstimada.toLocaleString('es-EC')} habitantes · ${z.distanciaPresaKm} km de la presa`);
        layer.on('click', () => this.zonaClic.emit(z.id));
      },
    }).addTo(this.mapa!);
    if (!this.encuadrado && zonas.length) {
      this.mapa!.fitBounds(this.capa.getBounds(), { padding: [20, 20] });
      this.encuadrado = true;
    }
  }
}
