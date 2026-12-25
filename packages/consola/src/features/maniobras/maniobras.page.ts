import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ESTADOS_MANIOBRA, type ManiobraDto } from '@aquadam/contracts';
import { ManiobrasPort } from '../../core/ports';
import { ConsolaStore } from '../../application/consola.store';
import { comoErrorApp } from '../../core/errores';
import { PanelComponent } from '../../shared/ui/panel.component';
import { EstadoComponent } from '../../shared/ui/estado.component';
import { CeldaDirective, TablaComponent, type Columna } from '../../shared/ui/tabla.component';
import { EtiquetaPipe, FechaHoraPipe, NumPipe, fechaHora } from '../../shared/formato';

/** Historial de maniobras con filtros (RF-11) y detalle con su trazabilidad completa. */
@Component({
  selector: 'aq-maniobras',
  standalone: true,
  imports: [FormsModule, RouterLink, PanelComponent, EstadoComponent, TablaComponent, CeldaDirective, EtiquetaPipe, FechaHoraPipe, NumPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Maniobras</h1>
    <aq-panel titulo="Historial de maniobras" subtitulo="Cada fila es un registro auditado del proceso crítico" req="RF-06 RF-11 RF-10">
      <form class="filtros" (ngSubmit)="buscar()" aria-label="Filtros">
        <div class="campo"><label for="f-c">Compuerta</label>
          <select id="f-c" [(ngModel)]="compuertaId" name="c"><option value="">Todas</option>
            @for (c of consola.compuertas(); track c.id) { <option [value]="c.id">{{ c.codigo }}</option> }</select></div>
        <div class="campo"><label for="f-e">Estado</label>
          <select id="f-e" [(ngModel)]="estado" name="e"><option value="">Todos</option>
            @for (e of estados; track e) { <option [value]="e">{{ e | etiqueta }}</option> }</select></div>
        <div class="campo"><label for="f-d">Desde</label><input id="f-d" type="date" [(ngModel)]="desde" name="d" /></div>
        <div class="campo"><label for="f-h">Hasta</label><input id="f-h" type="date" [(ngModel)]="hasta" name="h" /></div>
        <button class="btn btn-primario" type="submit">Aplicar filtros</button>
      </form>
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      <aq-tabla [filas]="filas()" [columnas]="columnas" [clicable]="true" [seleccionada]="sel()?.id ?? null" (filaClic)="sel.set($event)"
        nombreArchivo="maniobras" vacio="No hay maniobras con esos filtros.">
        <ng-template aqCelda="estado" let-f><aq-estado [valor]="f.estado" /></ng-template>
      </aq-tabla>
    </aq-panel>

    @if (sel(); as m) {
      <aq-panel class="detalle" [titulo]="'Maniobra ' + m.compuertaCodigo + ' · ' + m.aperturaAnteriorPct + ' → ' + m.aperturaObjetivoPct + ' %'" req="RF-06 RF-07 RF-10">
        <a acciones class="btn btn-texto" [routerLink]="['/consola/compuertas']" [queryParams]="{ id: m.compuertaId }">Abrir compuerta</a>
        <dl>
          <div><dt>Estado</dt><dd><aq-estado [valor]="m.estado" /></dd></div>
          <div><dt>Modo</dt><dd>{{ m.modo === 'REMOTO' ? 'Remoto' : 'Manual de respaldo' }}</dd></div>
          <div><dt>Solicitó</dt><dd>{{ m.solicitadaPor.nombre }}</dd></div>
          <div><dt>Autorizó</dt><dd>{{ m.autorizadaPor?.nombre ?? '—' }}</dd></div>
          <div><dt>Creada</dt><dd>{{ m.creadaEn | fechaHora }}</dd></div>
          <div><dt>Última actualización</dt><dd>{{ m.actualizadaEn | fechaHora }}</dd></div>
          <div><dt>Caudal simulado</dt><dd>{{ m.simulacion ? (m.simulacion.caudalM3s | num: 0) + ' m³/s' : '—' }}</dd></div>
          <div><dt>Identificador</dt><dd class="num id">{{ m.id }}</dd></div>
          <div class="ancho"><dt>Justificación</dt><dd>{{ m.justificacion }}</dd></div>
          @if (m.motivo) { <div class="ancho"><dt>Observaciones</dt><dd>{{ m.motivo }}</dd></div> }
        </dl>
      </aq-panel>
    }
  `,
  styles: `
    h1 { margin-bottom:12px; }
    .filtros { display:flex; flex-wrap:wrap; gap:10px; align-items:flex-end; }
    .filtros .campo { margin:0; min-width:150px; }
    .detalle { margin-top:12px; }
    dl { display:grid; grid-template-columns:repeat(4, 1fr); gap:8px 16px; margin:0; font-size:var(--t-sm); }
    dl .ancho { grid-column: span 4; } dt { color:var(--tinta-3); font-size:var(--t-xs); } dd { margin:0; }
    .id { font-size:var(--t-xs); word-break:break-all; }
    .error { color:var(--critico); }
    @media (max-width: 800px) { dl { grid-template-columns:1fr 1fr; } dl .ancho { grid-column: span 2; } }
  `,
})
export class ManiobrasPage implements OnInit {
  private readonly maniobras = inject(ManiobrasPort);
  protected readonly consola = inject(ConsolaStore);
  protected readonly estados = ESTADOS_MANIOBRA;
  protected readonly filas = signal<ManiobraDto[]>([]);
  protected readonly sel = signal<ManiobraDto | null>(null);
  protected readonly error = signal<string | null>(null);
  protected compuertaId = '';
  protected estado = '';
  protected desde = '';
  protected hasta = '';

  protected readonly columnas: Columna<ManiobraDto>[] = [
    { clave: 'creadaEn', titulo: 'Fecha', valor: (m) => fechaHora(m.creadaEn) },
    { clave: 'compuertaCodigo', titulo: 'Compuerta' },
    { clave: 'aperturaAnteriorPct', titulo: 'De %', num: true },
    { clave: 'aperturaObjetivoPct', titulo: 'A %', num: true },
    { clave: 'estado', titulo: 'Estado' },
    { clave: 'solicitadaPor', titulo: 'Solicitó', valor: (m) => m.solicitadaPor.nombre },
    { clave: 'autorizadaPor', titulo: 'Autorizó', valor: (m) => m.autorizadaPor?.nombre ?? '' },
    { clave: 'modo', titulo: 'Modo', valor: (m) => (m.modo === 'REMOTO' ? 'Remoto' : 'Manual') },
  ];

  /** La carga inicial se hace al iniciar el componente, no en el constructor. */
  ngOnInit(): void {
    void this.buscar();
  }

  protected async buscar() {
    try {
      const r = await this.maniobras.listar({
        compuertaId: this.compuertaId || undefined,
        estado: this.estado || undefined,
        desde: this.desde ? new Date(`${this.desde}T00:00:00`) : undefined,
        hasta: this.hasta ? new Date(`${this.hasta}T23:59:59`) : undefined,
        pagina: 1,
        tamano: 100,
      });
      this.filas.set(r.items);
      this.error.set(null);
    } catch (e) {
      this.error.set(comoErrorApp(e).message);
    }
  }
}
