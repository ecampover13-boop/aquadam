import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { EmitirAlertaSchema, NIVELES_SEMAFORO, type AlertaDto, type EmitirAlertaInput, type ZonaRiesgoDto } from '@aquadam/contracts';
import { AlertasPort } from '../../core/ports';
import { SesionStore } from '../../core/sesion.store';
import { AvisosService } from '../../core/avisos.service';
import { comoErrorApp } from '../../core/errores';
import { PanelComponent } from '../../shared/ui/panel.component';
import { EstadoComponent } from '../../shared/ui/estado.component';
import { DialogoComponent } from '../../shared/ui/dialogo.component';
import { MapaZonasComponent } from '../../shared/ui/mapa-zonas.component';
import { CeldaDirective, TablaComponent, type Columna } from '../../shared/ui/tabla.component';
import { EtiquetaPipe, NumPipe, fechaHora } from '../../shared/formato';
import { errorDe, validarFormulario } from '../../shared/zod-form';

/**
 * Alertas de evacuación (P4, RF-13). La confirmación de la evacuación es la que habilita
 * aperturas mayores al 40 % (RN-02): por eso exige ≥ 80 % de entregas o una justificación (RN-10).
 */
@Component({
  selector: 'aq-alertas',
  standalone: true,
  imports: [ReactiveFormsModule, PanelComponent, EstadoComponent, DialogoComponent, MapaZonasComponent, TablaComponent, CeldaDirective, EtiquetaPipe, NumPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Alertas y evacuación</h1>
    <div class="rejilla">
      <aq-panel class="c8" titulo="Zonas de riesgo aguas abajo" subtitulo="Seleccione una zona para ver su estado o emitir una alerta" req="RF-13 RN-02">
        <aq-mapa-zonas [zonas]="zonas()" [alto]="400" [seleccionada]="zonaSel()?.id ?? null" (zonaClic)="zonaId.set($event)" />
      </aq-panel>

      <aq-panel class="c4" [titulo]="zonaSel()?.nombre ?? 'Zona'" req="RF-13 RN-10" [alarma]="zonaSel()?.alertaActiva?.estado === 'EMITIDA' ? 'serio' : null">
        @if (zonaSel(); as z) {
          <dl>
            <div><dt>Riesgo</dt><dd><aq-estado [valor]="z.nivelRiesgo" /></dd></div>
            <div><dt>Población</dt><dd class="dato">{{ z.poblacionEstimada | num: 0 }}</dd></div>
            <div><dt>Distancia a la presa</dt><dd class="dato">{{ z.distanciaPresaKm | num: 1 }} km</dd></div>
            <div><dt>Ciudadanos suscritos</dt><dd class="dato">{{ z.suscritos | num: 0 }}</dd></div>
          </dl>
          <h3>Rutas de evacuación</h3>
          <ol class="rutas">@for (r of z.rutasEvacuacion; track r) { <li>{{ r }}</li> }</ol>

          @if (alertaZona(); as a) {
            <div class="alerta-activa">
              <aq-estado [valor]="a.estado" />
              <p>{{ a.mensaje }}</p>
              <div class="entrega" aria-label="Entrega de notificaciones">
                <div class="barra"><span [style.width.%]="tasa(a)"></span><i class="meta" style="left:80%"></i></div>
                <small class="num">{{ a.entregados }} de {{ a.enviados }} entregadas ({{ tasa(a) | num: 0 }} %) · meta 80 %</small>
              </div>
              <div class="botones">
                @if (a.estado === 'EMITIDA' && sesion.tiene('ALERTA_CONFIRMAR')) { <button class="btn btn-primario" type="button" (click)="abrirConfirmar(a)">Confirmar evacuación</button> }
                @if (sesion.tiene('ALERTA_EMITIR')) { <button class="btn" type="button" (click)="cerrar(a)">Cerrar alerta</button> }
              </div>
            </div>
          } @else if (sesion.tiene('ALERTA_EMITIR')) {
            <form [formGroup]="form" (ngSubmit)="emitir()" novalidate>
              <div class="campo"><label for="nivel-a">Nivel</label>
                <select id="nivel-a" formControlName="nivel">@for (n of niveles; track n) { <option [value]="n">{{ n | etiqueta }}</option> }</select></div>
              <div class="campo"><label for="msg-a">Mensaje para la población</label>
                <textarea id="msg-a" formControlName="mensaje" maxlength="400" [class.invalido]="err('mensaje')"
                  placeholder="Evacúe hacia la loma Santa Ana por la vía principal. No cruce el río."></textarea>
                @if (err('mensaje'); as e) { <span class="error">{{ e }}</span> } @else { <span class="ayuda">{{ form.controls.mensaje.value.length }}/400 · se enviará como notificación push.</span> }</div>
              <button class="btn btn-peligro" type="submit" [disabled]="ocupado()">Emitir alerta a {{ z.suscritos | num: 0 }} suscritos</button>
            </form>
          }
        } @else { <p class="ayuda">Seleccione una zona en el mapa.</p> }
      </aq-panel>

      <aq-panel class="c12" titulo="Registro de alertas" req="RF-13 RF-11 RF-10">
        <aq-tabla [filas]="alertas()" [columnas]="columnas" nombreArchivo="alertas" vacio="Aún no se han emitido alertas.">
          <ng-template aqCelda="estado" let-a><aq-estado [valor]="a.estado" /></ng-template>
          <ng-template aqCelda="nivel" let-a><aq-estado [valor]="a.nivel" /></ng-template>
        </aq-tabla>
      </aq-panel>
    </div>

    <aq-dialogo titulo="Confirmar evacuación" [abierto]="!!confirmando()" (cerrado)="confirmando.set(null)">
      @if (confirmando(); as a) {
        <p>Al confirmar, el sistema considerará evacuada <b>{{ a.zonaNombre }}</b>. Eso habilita maniobras por encima del 40 % aguas arriba.</p>
        @if (tasa(a) < 80) {
          <p class="aviso-tasa">La entrega es del {{ tasa(a) | num: 0 }} %, menor al 80 % exigido. Describa cómo se verificó la evacuación (RN-10).</p>
          <div class="campo"><label for="just">Justificación</label>
            <textarea id="just" [value]="justificacion()" (input)="justificacion.set($any($event.target).value)"></textarea></div>
        }
        @if (errorConfirmar()) { <p class="error" role="alert">{{ errorConfirmar() }}</p> }
      }
      <ng-container ngProjectAs="[pie]">
        <button class="btn" type="button" (click)="confirmando.set(null)">Volver</button>
        <button class="btn btn-primario" type="button" (click)="confirmar()">Confirmar evacuación</button>
      </ng-container>
    </aq-dialogo>
  `,
  styles: `
    h1 { margin-bottom:12px; }
    .rejilla { display:grid; grid-template-columns:repeat(12, 1fr); gap:12px; }
    .c8 { grid-column: span 8; } .c4 { grid-column: span 4; } .c12 { grid-column: span 12; }
    @media (max-width: 1100px) { .c8, .c4 { grid-column: span 12; } }
    dl { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin:0 0 10px; font-size:var(--t-sm); }
    dt { color:var(--tinta-3); font-size:var(--t-xs); } dd { margin:0; }
    .rutas { padding-left:18px; font-size:var(--t-sm); }
    .alerta-activa { border-top:1px solid var(--linea-suave); padding-top:10px; }
    .entrega .barra { position:relative; height:10px; background:var(--linea-suave); border-radius:5px; overflow:visible; margin:6px 0 4px; }
    .entrega .barra span { display:block; height:100%; background:var(--serie-1); border-radius:5px; }
    .entrega .meta { position:absolute; top:-3px; width:2px; height:16px; background:var(--tinta); }
    .entrega small { color:var(--tinta-2); }
    .botones { display:flex; gap:8px; margin-top:10px; flex-wrap:wrap; }
    .aviso-tasa { border-left:4px solid var(--advertencia); padding-left:8px; }
    .ayuda { color:var(--tinta-3); font-size:var(--t-sm); }
    .error { color:var(--critico); font-size:var(--t-sm); }
  `,
})
export class AlertasPage implements OnInit {
  private readonly port = inject(AlertasPort);
  protected readonly sesion = inject(SesionStore);
  private readonly avisos = inject(AvisosService);
  protected readonly niveles = NIVELES_SEMAFORO.filter((n) => n !== 'VERDE');
  protected readonly zonas = signal<ZonaRiesgoDto[]>([]);
  protected readonly alertas = signal<AlertaDto[]>([]);
  protected readonly zonaId = signal<string | null>(null);
  protected readonly ocupado = signal(false);
  protected readonly confirmando = signal<AlertaDto | null>(null);
  protected readonly justificacion = signal('');
  protected readonly errorConfirmar = signal<string | null>(null);
  protected readonly form = inject(FormBuilder).nonNullable.group({ nivel: ['NARANJA' as EmitirAlertaInput['nivel']], mensaje: [''] });

  protected readonly zonaSel = computed(() => this.zonas().find((z) => z.id === this.zonaId()) ?? null);
  protected readonly alertaZona = computed(() => this.alertas().find((a) => a.zonaId === this.zonaId() && (a.estado === 'EMITIDA' || a.estado === 'CONFIRMADA')) ?? null);

  protected readonly columnas: Columna<AlertaDto>[] = [
    { clave: 'emitidaEn', titulo: 'Emitida', valor: (a) => fechaHora(a.emitidaEn) },
    { clave: 'zonaNombre', titulo: 'Zona' },
    { clave: 'nivel', titulo: 'Nivel' },
    { clave: 'estado', titulo: 'Estado' },
    { clave: 'entregados', titulo: 'Entrega', num: true, valor: (a) => `${a.entregados}/${a.enviados}` },
    { clave: 'emitidaPor', titulo: 'Emitió', valor: (a) => a.emitidaPor.nombre },
    { clave: 'confirmadaEn', titulo: 'Confirmada', valor: (a) => fechaHora(a.confirmadaEn) },
  ];

  /** La carga inicial se hace al iniciar el componente, no en el constructor. */
  ngOnInit(): void {
    void this.cargar();
  }

  protected err(c: string) {
    return errorDe(this.form.get(c));
  }

  protected tasa(a: AlertaDto) {
    return a.enviados ? (a.entregados / a.enviados) * 100 : 0;
  }

  protected async emitir() {
    const z = this.zonaSel();
    if (!z) return;
    const d = validarFormulario<Omit<EmitirAlertaInput, 'zonaId'>>(this.form, EmitirAlertaSchema.omit({ zonaId: true }));
    if (!d) return;
    this.ocupado.set(true);
    try {
      const a = await this.port.emitir({ ...d, zonaId: z.id });
      this.avisos.exito(`Alerta emitida: ${a.entregados} de ${a.enviados} notificaciones entregadas.`);
      this.form.reset({ nivel: 'NARANJA', mensaje: '' });
      await this.cargar();
    } catch (e) {
      this.avisos.error(e);
    } finally {
      this.ocupado.set(false);
    }
  }

  protected abrirConfirmar(a: AlertaDto) {
    this.justificacion.set('');
    this.errorConfirmar.set(null);
    this.confirmando.set(a);
  }

  protected async confirmar() {
    const a = this.confirmando()!;
    try {
      await this.port.confirmar(a.id, this.justificacion().trim() || undefined);
      this.confirmando.set(null);
      this.avisos.exito(`Evacuación confirmada en ${a.zonaNombre}.`);
      await this.cargar();
    } catch (e) {
      this.errorConfirmar.set(comoErrorApp(e).message);
    }
  }

  protected async cerrar(a: AlertaDto) {
    try {
      await this.port.cerrar(a.id);
      this.avisos.exito('Alerta cerrada.');
      await this.cargar();
    } catch (e) {
      this.avisos.error(e);
    }
  }

  private async cargar() {
    try {
      const [z, a] = await Promise.all([this.port.zonas(), this.port.listar()]);
      this.zonas.set(z);
      this.alertas.set(a);
      if (!this.zonaId() && z.length) this.zonaId.set(z[0]!.id);
    } catch (e) {
      this.avisos.error(e);
    }
  }
}
