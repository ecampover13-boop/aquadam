import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { SemaforoPublicoDto, ZonaRiesgoDto } from '@aquadam/contracts';
import { PublicoPort } from '../../core/ports';
import { ReqDirective } from '../../core/traza';
import { MapaZonasComponent } from '../../shared/ui/mapa-zonas.component';
import { EtiquetaPipe, HaceCuantoPipe, NumPipe } from '../../shared/formato';

/**
 * Portal público (rol VISITANTE). Aquí SÍ se usa el semáforo a color completo: el ciudadano necesita
 * leer el riesgo de un vistazo, en la calle y desde el móvil. Cada color va siempre con su palabra.
 */
@Component({
  selector: 'aq-publico',
  standalone: true,
  imports: [RouterLink, ReqDirective, MapaZonasComponent, EtiquetaPipe, HaceCuantoPipe, NumPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="cabecera">
      <div class="contenedor fila">
        <strong class="marca">AquaDam <span>Control</span></strong>
        <a routerLink="/acceso" class="btn">Acceso del personal</a>
      </div>
    </header>

    <main class="contenedor">
      <section class="intro">
        <h1>Estado de los embalses</h1>
        <p>Nivel de agua de las represas y avisos para la población que vive aguas abajo. Se actualiza cada minuto.</p>
      </section>

      @if (error()) { <p class="fallo" role="alert">{{ error() }}</p> }

      <section class="semaforos" appReq="RF-11 RNF-08" aria-label="Semáforo por embalse">
        @for (s of semaforos(); track s.embalseId) {
          <article class="semaforo" [class]="'semaforo n-' + s.semaforo" [attr.data-embalse]="s.nombre">
            <div class="luz" aria-hidden="true"></div>
            <div class="info">
              <h2>{{ s.nombre }}</h2>
              <p class="rio">{{ s.rio }}</p>
              <p class="nivel-texto"><b>{{ s.semaforo | etiqueta }}</b> · {{ s.mensaje }}</p>
              <dl>
                <div><dt>Nivel</dt><dd class="dato">{{ s.nivelActualM | num: 2 }} m</dd></div>
                <div><dt>Llenado</dt><dd class="dato">{{ s.porcentajeLlenado | num: 1 }} %</dd></div>
                <div><dt>Actualizado</dt><dd>{{ s.actualizadoEn | haceCuanto }}</dd></div>
              </dl>
            </div>
          </article>
        } @empty {
          @if (!error()) { <p class="cargando">Cargando el estado de los embalses…</p> }
        }
      </section>

      <section class="mapa" appReq="RF-11 RF-13">
        <h2>Zonas de riesgo y rutas de evacuación</h2>
        <p>Toque una zona para ver por dónde evacuar.</p>
        <div class="mapa-grid">
          <aq-mapa-zonas [zonas]="zonas()" [embalses]="semaforos()" [alto]="380" [seleccionada]="zonaSel()?.id ?? null" (zonaClic)="seleccionar($event)" />
          <aside class="detalle-zona">
            @if (zonaSel(); as z) {
              <h3>{{ z.nombre }}</h3>
              <p>{{ z.nivelRiesgo | etiqueta }} · {{ z.distanciaPresaKm }} km de la presa</p>
              @if (z.alertaActiva) { <p class="alerta-activa"><b>Alerta activa:</b> {{ z.alertaActiva.estado | etiqueta }}</p> }
              <h4>Rutas y puntos de encuentro</h4>
              <ol>@for (r of z.rutasEvacuacion; track r) { <li>{{ r }}</li> }</ol>
            } @else {
              <p class="ayuda">Seleccione una zona en el mapa.</p>
            }
          </aside>
        </div>
      </section>

      <section class="boletin" appReq="RF-12">
        <h2>Qué significa cada color</h2>
        <ul class="claves">
          <li class="n-VERDE"><b>Normal</b> El embalse opera con normalidad.</li>
          <li class="n-AMARILLO"><b>Vigilancia</b> El nivel sube. Revise sus rutas de evacuación.</li>
          <li class="n-NARANJA"><b>Alerta</b> Prepárese para evacuar si vive en zona de riesgo.</li>
          <li class="n-ROJO"><b>Emergencia</b> Siga las instrucciones de evacuación de su zona.</li>
        </ul>
        <p class="ayuda">Descargue la app AquaDam para recibir avisos en su teléfono según su ubicación y reportar desbordamientos.</p>
      </section>
    </main>
  `,
  styles: `
    :host { display:block; background:var(--planta); min-height:100vh; }
    .contenedor { max-width:1120px; margin:0 auto; padding:0 20px; }
    .cabecera { background:var(--panel); border-bottom:1px solid var(--linea); }
    .fila { display:flex; justify-content:space-between; align-items:center; padding-block:12px; }
    .marca { font:600 var(--t-md) var(--fuente-datos); } .marca span { color:var(--tinta-3); font-weight:500; }
    .intro { padding:28px 0 12px; } .intro h1 { font-size:var(--t-xxl); }
    .intro p { color:var(--tinta-2); }
    .fallo { background:var(--panel); border-left:4px solid var(--critico); padding:10px 12px; }
    .semaforos { display:grid; grid-template-columns:repeat(auto-fit, minmax(min(320px, 100%), 1fr)); gap:16px; }
    .semaforo { display:flex; gap:16px; background:var(--panel); border:1px solid var(--linea); border-radius:var(--radio); padding:18px; }
    .luz { width:56px; height:56px; border-radius:50%; flex:none; border:3px solid var(--linea); }
    .n-VERDE .luz { background:var(--normal-ok); } .n-AMARILLO .luz { background:var(--advertencia); }
    .n-NARANJA .luz { background:var(--serio); } .n-ROJO .luz { background:var(--critico); }
    .semaforo h2 { font-size:var(--t-lg); } .rio { color:var(--tinta-3); margin:0 0 6px; }
    .nivel-texto { font-size:var(--t-sm); }
    dl { display:flex; gap:20px; margin:8px 0 0; }
    dt { font-size:var(--t-xs); color:var(--tinta-3); } dd { margin:0; font-size:var(--t-md); }
    .cargando { color:var(--tinta-3); }
    .mapa, .boletin { margin-top:28px; }
    .mapa > p { color:var(--tinta-2); }
    .mapa-grid { display:grid; grid-template-columns: 1fr 280px; gap:16px; }
    .detalle-zona { background:var(--panel); border:1px solid var(--linea); border-radius:var(--radio); padding:14px; }
    .alerta-activa { border-left:4px solid var(--serio); padding-left:8px; }
    .claves { list-style:none; padding:0; display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:8px; }
    .claves li { background:var(--panel); padding:10px 12px; border-radius:var(--radio); border-left:8px solid; font-size:var(--t-sm); }
    .claves b { display:block; }
    .claves .n-VERDE { border-color:var(--normal-ok); } .claves .n-AMARILLO { border-color:var(--advertencia); }
    .claves .n-NARANJA { border-color:var(--serio); } .claves .n-ROJO { border-color:var(--critico); }
    .ayuda { color:var(--tinta-3); font-size:var(--t-sm); }
    @media (max-width: 760px) { .mapa-grid { grid-template-columns:1fr; } .intro h1 { font-size:var(--t-xl); } }
  `,
})
export class PublicoPage {
  private readonly publico = inject(PublicoPort);
  protected readonly semaforos = signal<SemaforoPublicoDto[]>([]);
  protected readonly zonas = signal<Omit<ZonaRiesgoDto, 'suscritos'>[]>([]);
  protected readonly zonaSel = signal<Omit<ZonaRiesgoDto, 'suscritos'> | null>(null);
  protected readonly error = signal<string | null>(null);

  constructor() {
    void this.cargar();
    const t = setInterval(() => void this.cargar(), 60_000);
    inject(DestroyRef).onDestroy(() => clearInterval(t));
  }

  protected seleccionar(id: string) {
    this.zonaSel.set(this.zonas().find((z) => z.id === id) ?? null);
  }

  private async cargar() {
    try {
      const [s, z] = await Promise.all([this.publico.semaforo(), this.publico.zonas()]);
      this.semaforos.set(s);
      this.zonas.set(z);
      this.error.set(null);
    } catch {
      this.error.set('No se pudo actualizar el estado. Se muestran los últimos datos disponibles; intente de nuevo en un momento.');
    }
  }
}
