import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import * as L from 'leaflet';
import type { CompuertaDto, EstadoEmbalseDto } from '@aquadam/contracts';
import { ConsolaStore } from '../../application/consola.store';
import { AvisosService } from '../../core/avisos.service';
import { ReqDirective } from '../../core/traza';
import { ETIQUETAS, haceCuanto, num } from '../../shared/formato';
import { IconoComponent } from '../../shared/ui/icono.component';
import { capaBase } from '../../shared/mapa-base';
import { COLOR_SEMAFORO, aLatLng, estadoMapa, filtrarPorEstado, type EstadoMapa, type LatLng } from '../../shared/mapa-sitios';

interface Sitio {
  id: string;
  nombre: string;
  rio: string;
  estado: EstadoMapa;
  pos: LatLng;
  datos: EstadoEmbalseDto;
  compuertas: CompuertaDto[];
}

const ESTADOS: { clave: EstadoMapa; texto: string }[] = [
  { clave: 'VERDE', texto: 'Normal' },
  { clave: 'AMARILLO', texto: 'Vigilancia' },
  { clave: 'NARANJA', texto: 'Alerta' },
  { clave: 'ROJO', texto: 'Emergencia' },
  { clave: 'SIN_DATOS', texto: 'Sin datos' },
];

/**
 * Mapa de sitios monitoreados (RF-11, RF-12). Dibuja cada presa con el color de su semáforo P1 (gris si no hay
 * datos recientes), se actualiza con los eventos en vivo de ConsolaStore y sirve igual a la web y al teléfono.
 * Solo aparecen los sitios que el rol puede ver: el filtro por permisos lo hace la API (y el demo, con el mismo dominio).
 */
@Component({
  selector: 'aq-mapa',
  standalone: true,
  imports: [IconoComponent, ReqDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="titulo">
      <h1>Mapa de sitios</h1>
      <div class="acciones">
        <button type="button" class="btn" (click)="centrar()" data-testid="centrar"><aq-icono nombre="mapa" [tam]="16" /> Centrar</button>
        @if (puedeUbicar) {
          <button type="button" class="btn" (click)="miUbicacion()" data-testid="mi-ubicacion">Mi ubicación</button>
        }
        <button type="button" class="btn" [attr.aria-expanded]="listaAbierta()" (click)="listaAbierta.set(!listaAbierta())" data-testid="lista-toggle">
          Lista de sitios ({{ visibles().length }})
        </button>
      </div>
    </div>

    <div class="filtros" role="group" aria-label="Leyenda y filtro por estado" appReq="RF-12">
      @for (e of estados; track e.clave) {
        <button type="button" class="chip" [attr.aria-pressed]="filtro().has(e.clave)" [attr.data-estado]="e.clave" (click)="alternar(e.clave)">
          <span class="swatch" [style.background]="colores[e.clave]"></span>{{ e.texto }} <b>{{ cuenta()[e.clave] }}</b>
        </button>
      }
      <span class="ayuda">Toque un estado para filtrar; sin ninguno marcado se ven todos.</span>
    </div>

    @if (!hayCoordenadas()) {
      <p class="vacio" role="status" data-testid="sin-sitios">
        No hay sitios para mostrar. Puede que aún se estén cargando o que su rol no tenga acceso a ninguno. Espere unos segundos o recargue la página.
      </p>
    }
    @if (sinFondo()) {
      <p class="aviso" role="status">No se pudo cargar el mapa de fondo (¿sin Internet?). Los sitios siguen en la lista; vuelva a intentarlo cuando tenga conexión.</p>
    }

    <div class="cuerpo" [class.con-lista]="listaAbierta()" appReq="RF-11 RF-12">
      <div #mapa class="mapa" role="region" aria-label="Mapa de sitios monitoreados"></div>
      @if (listaAbierta()) {
        <aside class="lista" aria-label="Lista de sitios">
          <ul>
            @for (s of visibles(); track s.id) {
              <li>
                <button type="button" (click)="irA(s)" [attr.data-sitio]="s.id">
                  <span class="swatch" [style.background]="colores[s.estado]"></span>
                  <span class="t"><b>{{ s.nombre }}</b><small>{{ textoEstado(s.estado) }} · {{ s.datos.nivelActualM === null ? 'sin nivel' : fmt(s.datos.nivelActualM, 2) + ' m' }}</small></span>
                </button>
              </li>
            } @empty {
              <li class="ayuda">Ningún sitio coincide con el filtro.</li>
            }
          </ul>
        </aside>
      }
    </div>
  `,
  styles: `
    :host { display:block; }
    .titulo { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px; }
    .acciones { display:flex; flex-wrap:wrap; gap:6px; }
    .filtros { display:flex; flex-wrap:wrap; align-items:center; gap:6px; margin-bottom:10px; }
    .chip { all:unset; cursor:pointer; display:inline-flex; align-items:center; gap:6px; padding:5px 10px; border:1px solid var(--linea); border-radius:999px; background:var(--panel); font-size:var(--t-sm); }
    .chip[aria-pressed='true'] { border-color:var(--accion); box-shadow: inset 0 -3px 0 var(--accion); }
    .chip:focus-visible, .lista button:focus-visible { outline:2px solid var(--accion); }
    .swatch { display:inline-block; width:12px; height:12px; border-radius:50%; border:1px solid rgba(0,0,0,.35); flex:none; }
    .ayuda { color:var(--tinta-3); font-size:var(--t-xs); }
    .cuerpo { display:grid; grid-template-columns: 1fr; gap:10px; }
    .cuerpo.con-lista { grid-template-columns: 1fr 280px; }
    .mapa { width:100%; height:64vh; min-height:340px; border-radius:var(--radio); border:1px solid var(--linea); }
    .lista { border:1px solid var(--linea); border-radius:var(--radio); background:var(--panel); max-height:64vh; overflow:auto; }
    .lista ul { list-style:none; margin:0; padding:4px; }
    .lista button { all:unset; box-sizing:border-box; width:100%; cursor:pointer; display:flex; gap:8px; align-items:center; padding:8px; border-radius:var(--radio); }
    .lista button:hover { background:var(--panel-alto); }
    .t { display:flex; flex-direction:column; } .t small { color:var(--tinta-3); }
    .vacio, .aviso { padding:10px 12px; border:1px solid var(--linea); border-radius:var(--radio); background:var(--panel); font-size:var(--t-sm); }
    /* Teléfono (ADR-09 paso 5): la lista pasa debajo del mapa */
    @media (max-width: 900px) {
      .cuerpo.con-lista { grid-template-columns: 1fr; }
      .mapa { height:56vh; }
      .lista { max-height:240px; }
    }
  `,
})
export class MapaPage {
  protected readonly consola = inject(ConsolaStore);
  private readonly router = inject(Router);
  private readonly avisos = inject(AvisosService);

  protected readonly estados = ESTADOS;
  protected readonly colores = COLOR_SEMAFORO;
  protected readonly fmt = num;
  protected readonly filtro = signal<ReadonlySet<EstadoMapa>>(new Set());
  protected readonly listaAbierta = signal(typeof window === 'undefined' || window.innerWidth >= 900);
  protected readonly sinFondo = signal(false);
  protected readonly puedeUbicar = typeof navigator !== 'undefined' && 'geolocation' in navigator && typeof matchMedia === 'function' && matchMedia('(max-width: 600px)').matches;

  /** Reloj propio: un sitio pasa a gris cuando vence el plazo aunque no llegue ningún evento. */
  private readonly ahora = signal(Date.now());

  protected readonly sitios = computed<Sitio[]>(() => {
    const ahora = this.ahora();
    const compuertas = this.consola.compuertas();
    const out: Sitio[] = [];
    for (const d of this.consola.embalses()) {
      const pos = aLatLng(d.embalse.latitud, d.embalse.longitud);
      if (!pos) continue; // coordenada inválida: no se dibuja (queda fuera también de la lista)
      out.push({ id: d.embalse.id, nombre: d.embalse.nombre, rio: d.embalse.rio, estado: estadoMapa(d, ahora), pos, datos: d, compuertas: compuertas.filter((c) => c.embalseId === d.embalse.id) });
    }
    return out;
  });
  protected readonly visibles = computed(() => filtrarPorEstado(this.sitios(), this.filtro()));
  protected readonly hayCoordenadas = computed(() => this.sitios().length > 0);
  protected readonly cuenta = computed(() => {
    const c: Record<EstadoMapa, number> = { VERDE: 0, AMARILLO: 0, NARANJA: 0, ROJO: 0, SIN_DATOS: 0 };
    for (const s of this.sitios()) c[s.estado]++;
    return c;
  });

  private readonly contenedor = viewChild.required<ElementRef<HTMLDivElement>>('mapa');
  private mapa: L.Map | null = null;
  private readonly marcadores = new Map<string, L.Marker>();
  private yo: L.CircleMarker | null = null;
  private claveEncuadre = '';

  constructor() {
    const destroy = inject(DestroyRef);
    const reloj = setInterval(() => this.ahora.set(Date.now()), 30_000);
    destroy.onDestroy(() => {
      clearInterval(reloj);
      this.observador?.disconnect();
      this.mapa?.remove();
    });
    effect(() => {
      const visibles = this.visibles();
      this.asegurarMapa();
      this.dibujar(visibles);
    });
  }

  private observador: ResizeObserver | null = null;

  private asegurarMapa() {
    if (this.mapa) return;
    const el = this.contenedor().nativeElement;
    this.mapa = L.map(el, { zoomControl: true, attributionControl: true }).setView([-1.7, -79.7], 9);
    capaBase()
      .on('tileerror', () => this.sinFondo.set(true))
      .on('tileload', () => this.sinFondo.set(false))
      .addTo(this.mapa);
    // En Ionic (y al abrir o cerrar la lista) el contenedor cambia de tamaño después de crear el mapa.
    if (typeof ResizeObserver !== 'undefined') {
      this.observador = new ResizeObserver(() => this.mapa?.invalidateSize());
      this.observador.observe(el);
    }
    setTimeout(() => this.mapa?.invalidateSize(), 0);
  }

  private dibujar(sitios: Sitio[]) {
    const mapa = this.mapa!;
    const vigentes = new Set(sitios.map((s) => s.id));
    for (const [id, m] of this.marcadores) {
      if (!vigentes.has(id)) {
        m.remove();
        this.marcadores.delete(id);
      }
    }
    for (const s of sitios) {
      const icono = this.icono(s);
      let m = this.marcadores.get(s.id);
      if (!m) {
        m = L.marker(s.pos, { icon: icono, title: s.nombre, alt: `${s.nombre}: ${this.textoEstado(s.estado)}`, keyboard: true }).addTo(mapa);
        m.bindPopup(this.contenido(s), { minWidth: 230 });
        this.marcadores.set(s.id, m);
      } else {
        m.setLatLng(s.pos).setIcon(icono);
        m.getPopup()?.setContent(this.contenido(s)); // cambia el color y los datos sin cerrar la ventanita
      }
    }
    // Encuadre automático solo cuando cambia el conjunto de sitios visibles (no en cada lectura en vivo).
    const clave = [...vigentes].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)).join('|'); // orden por código, estable
    if (clave !== this.claveEncuadre && sitios.length) {
      this.claveEncuadre = clave;
      this.centrar();
    }
  }

  private icono(s: Sitio): L.DivIcon {
    const sin = s.estado === 'SIN_DATOS';
    return L.divIcon({
      className: 'aq-pin-wrap',
      html: `<span class="aq-pin" data-estado="${s.estado}" style="background:${COLOR_SEMAFORO[s.estado]}"></span>${sin ? '<span class="aq-pin-etq">Sin datos</span>' : ''}`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
      popupAnchor: [0, -14],
    });
  }

  protected textoEstado(e: EstadoMapa): string {
    return ESTADOS.find((x) => x.clave === e)?.texto ?? e;
  }

  /** Ventanita del marcador, construida con nodos de texto (nada de HTML dinámico). */
  private contenido(s: Sitio): HTMLElement {
    const raiz = document.createElement('div');
    raiz.className = 'aq-popup';
    raiz.dataset['sitio'] = s.id;
    const fila = (k: string, v: string) => {
      const p = document.createElement('div');
      const b = document.createElement('b');
      b.textContent = `${k}: `;
      p.append(b, document.createTextNode(v));
      raiz.append(p);
    };
    const t = document.createElement('strong');
    t.className = 'aq-popup-t';
    t.textContent = s.nombre;
    raiz.append(t);
    const d = s.datos;
    fila('Estado', s.estado === 'SIN_DATOS' ? 'Sin datos recientes' : `${ETIQUETAS[d.semaforo] ?? d.semaforo}`);
    fila('Nivel', d.nivelActualM === null ? '—' : `${num(d.nivelActualM, 2)} m`);
    fila('Caudal', `entra ${d.caudalEntradaM3s === null ? '—' : num(d.caudalEntradaM3s, 1)} · sale ${d.caudalSalidaM3s === null ? '—' : num(d.caudalSalidaM3s, 1)} m³/s`);
    fila('Compuertas', s.compuertas.length ? s.compuertas.map((c) => `${c.codigo} ${num(c.aperturaPct, 0)} % (${(ETIQUETAS[c.estado] ?? c.estado).toLowerCase()})`).join('; ') : 'sin compuertas');
    fila('Última lectura', haceCuanto(d.ultimaLectura));
    fila('Sensores', `${d.sensoresOk} de ${d.sensoresTotal} en servicio`);
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'btn btn-primario aq-popup-ver';
    boton.textContent = 'Ver detalle';
    boton.addEventListener('click', () => void this.router.navigate(['/consola/embalses', s.id]));
    raiz.append(boton);
    return raiz;
  }

  protected alternar(e: EstadoMapa) {
    this.filtro.update((f) => {
      const n = new Set(f);
      if (!n.delete(e)) n.add(e);
      return n;
    });
  }

  protected centrar() {
    const pts = this.visibles().map((s) => s.pos);
    if (!this.mapa || !pts.length) return;
    this.mapa.invalidateSize();
    if (pts.length === 1) this.mapa.setView(pts[0], 12);
    else this.mapa.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 13 });
  }

  protected irA(s: Sitio) {
    this.mapa?.flyTo(s.pos, 13, { duration: 0.6 });
    this.marcadores.get(s.id)?.openPopup();
  }

  protected miUbicacion() {
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const pos: LatLng = [p.coords.latitude, p.coords.longitude];
        this.yo?.remove();
        this.yo = L.circleMarker(pos, { radius: 8, color: '#2f5e73', fillColor: '#4aa3ff', fillOpacity: 0.9 }).addTo(this.mapa!).bindTooltip('Usted está aquí');
        this.mapa?.flyTo(pos, 13);
      },
      () => this.avisos.info('No pudimos obtener su ubicación. El mapa sigue funcionando; si desea verla, permita la ubicación para esta app en los ajustes del teléfono.'),
      { enableHighAccuracy: false, timeout: 10_000 },
    );
  }
}
