import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { AuditEntryDto, VerificacionCadenaDto } from '@aquadam/contracts';
import { AuditoriaPort } from '../../core/ports';
import { AvisosService } from '../../core/avisos.service';
import { PanelComponent } from '../../shared/ui/panel.component';
import { EstadoComponent } from '../../shared/ui/estado.component';
import { CeldaDirective, TablaComponent, type Columna } from '../../shared/ui/tabla.component';
import { FechaHoraPipe, NumPipe, fechaHora } from '../../shared/formato';

/**
 * Bitácora de auditoría (RF-10). Solo lectura. La verificación recalcula la cadena de hashes:
 * si alguien alteró o borró un registro en la base de datos, se indica el primer registro afectado.
 */
@Component({
  selector: 'aq-auditoria',
  standalone: true,
  imports: [FormsModule, PanelComponent, EstadoComponent, TablaComponent, CeldaDirective, FechaHoraPipe, NumPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Auditoría</h1>
    <aq-panel titulo="Integridad de la bitácora" subtitulo="Cadena SHA-256: cada registro incluye el hash del anterior" req="RF-10 RNF-03"
      [alarma]="verificacion() && !verificacion()!.integra ? 'critico' : null">
      <button acciones class="btn btn-primario" type="button" (click)="verificar()" [disabled]="verificando()">{{ verificando() ? 'Verificando…' : 'Verificar integridad' }}</button>
      @if (verificacion(); as v) {
        @if (v.integra) {
          <p class="ok"><aq-estado valor="EJECUTADA" etiqueta="Íntegra" /> {{ v.registrosVerificados | num: 0 }} registros verificados · {{ v.verificadaEn | fechaHora }}</p>
        } @else {
          <p class="roto" role="alert"><aq-estado valor="FALLA" etiqueta="Alterada" /> La cadena se rompe en el registro {{ v.primerQuiebre?.secuencia }}. Los registros desde ese punto no son confiables.</p>
        }
      } @else { <p class="ayuda">Aún no se ha verificado en esta sesión.</p> }
    </aq-panel>

    <aq-panel class="lista" titulo="Registros" req="RF-10 RF-11">
      <form class="filtros" (ngSubmit)="cargar()">
        <div class="campo"><label for="a-acc">Acción contiene</label><input id="a-acc" [(ngModel)]="accion" name="accion" placeholder="MANIOBRA, LOGIN…" /></div>
        <div class="campo"><label for="a-ent">Entidad</label>
          <select id="a-ent" [(ngModel)]="entidad" name="entidad"><option value="">Todas</option>
            @for (e of ['Maniobra', 'Compuerta', 'Usuario', 'AlertaEvacuacion', 'Sensor', 'Zona', 'HTTP']; track e) { <option [value]="e">{{ e }}</option> }</select></div>
        <button class="btn" type="submit">Filtrar</button>
      </form>
      <aq-tabla [filas]="registros()" [columnas]="columnas" [clicable]="true" [seleccionada]="sel()?.id ?? null" (filaClic)="sel.set($event)" [tamano]="20" nombreArchivo="auditoria">
        <ng-template aqCelda="resultado" let-r><aq-estado [valor]="r.resultado === 'OK' ? 'CONFIRMADA_MANUAL' : r.resultado" [etiqueta]="r.resultado === 'OK' ? 'Correcto' : null" /></ng-template>
      </aq-tabla>
    </aq-panel>

    @if (sel(); as r) {
      <aq-panel class="lista" [titulo]="'Registro #' + r.secuencia" req="RF-10">
        <dl>
          <div><dt>Fecha</dt><dd>{{ r.ts | fechaHora }}</dd></div>
          <div><dt>Actor</dt><dd>{{ r.actor.nombre }} ({{ r.actor.rol }})</dd></div>
          <div><dt>Acción</dt><dd>{{ r.accion }}</dd></div>
          <div><dt>Entidad</dt><dd>{{ r.entidad }} {{ r.entidadId }}</dd></div>
          <div class="ancho"><dt>Detalle</dt><dd><pre>{{ json(r.detalle) }}</pre></dd></div>
          <div class="ancho"><dt>Hash</dt><dd class="hash num">{{ r.hash }}</dd></div>
          <div class="ancho"><dt>Hash previo</dt><dd class="hash num">{{ r.hashPrevio }}</dd></div>
        </dl>
      </aq-panel>
    }
  `,
  styles: `
    h1 { margin-bottom:12px; } .lista { margin-top:12px; }
    .ok, .roto { display:flex; gap:10px; align-items:center; margin:0; }
    .filtros { display:flex; gap:10px; align-items:flex-end; flex-wrap:wrap; } .filtros .campo { margin:0; }
    dl { display:grid; grid-template-columns:repeat(4, 1fr); gap:8px 16px; margin:0; font-size:var(--t-sm); }
    dl .ancho { grid-column: span 4; } dt { color:var(--tinta-3); font-size:var(--t-xs); } dd { margin:0; }
    /* Teléfono (ADR-09 paso 5): diseño para menos de 600 px */
    @media (max-width: 600px) { dl { grid-template-columns:1fr 1fr; } dl .ancho { grid-column: span 2; } }
    pre { margin:0; font-size:var(--t-xs); white-space:pre-wrap; background:var(--panel-alto); padding:8px; border-radius:var(--radio); }
    .hash { font-size:var(--t-xs); word-break:break-all; color:var(--tinta-2); }
    .ayuda { color:var(--tinta-3); }
  `,
})
export class AuditoriaPage implements OnInit {
  private readonly port = inject(AuditoriaPort);
  private readonly avisos = inject(AvisosService);
  protected readonly registros = signal<AuditEntryDto[]>([]);
  protected readonly sel = signal<AuditEntryDto | null>(null);
  protected readonly verificacion = signal<VerificacionCadenaDto | null>(null);
  protected readonly verificando = signal(false);
  protected accion = '';
  protected entidad = '';
  protected readonly json = (o: unknown) => JSON.stringify(o, null, 2);

  protected readonly columnas: Columna<AuditEntryDto>[] = [
    { clave: 'secuencia', titulo: '#', num: true },
    { clave: 'ts', titulo: 'Fecha', valor: (r) => fechaHora(r.ts) },
    { clave: 'actor', titulo: 'Actor', valor: (r) => r.actor.nombre },
    { clave: 'accion', titulo: 'Acción' },
    { clave: 'entidad', titulo: 'Entidad' },
    { clave: 'resultado', titulo: 'Resultado' },
  ];

  /** La carga inicial se hace al iniciar el componente, no en el constructor. */
  ngOnInit(): void {
    void this.cargar();
  }

  protected async cargar() {
    try {
      const r = await this.port.listar({ accion: this.accion || undefined, entidad: this.entidad || undefined, pagina: 1, tamano: 200 });
      this.registros.set(r.items);
    } catch (e) {
      this.avisos.error(e);
    }
  }

  protected async verificar() {
    this.verificando.set(true);
    try {
      this.verificacion.set(await this.port.verificar());
    } catch (e) {
      this.avisos.error(e);
    } finally {
      this.verificando.set(false);
    }
  }
}
