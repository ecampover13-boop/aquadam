import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { filter } from 'rxjs';
import { z } from 'zod';
import {
  MotivoSchema,
  SolicitarManiobraSchema,
  type AccionManiobra,
  type CompuertaDto,
  type ManiobraDto,
  type SimulacionDto,
  type SolicitarManiobraInput,
} from '@aquadam/contracts';
import { ManiobrasPort, TiempoRealPort } from '../../core/ports';
import { AvisosService } from '../../core/avisos.service';
import { ErrorApp, comoErrorApp } from '../../core/errores';
import { ReqDirective } from '../../core/traza';
import { EstadoComponent } from '../../shared/ui/estado.component';
import { DialogoComponent } from '../../shared/ui/dialogo.component';
import { FechaHoraPipe, NumPipe } from '../../shared/formato';
import { aplicarErroresApi, errorDe, validarFormulario } from '../../shared/zod-form';

/** El deslizador entrega texto: se coerciona a número y luego aplica la MISMA regla RN-01 del contrato. */
const FormularioSolicitud = SolicitarManiobraSchema.omit({ compuertaId: true, idempotencyKey: true }).extend({
  aperturaObjetivoPct: z.coerce.number().pipe(SolicitarManiobraSchema.shape.aperturaObjetivoPct),
});

const PASOS = [
  { clave: 'SOLICITADA', texto: 'Solicitar' },
  { clave: 'SIMULADA', texto: 'Simular' },
  { clave: 'AUTORIZADA', texto: 'Autorizar' },
  { clave: 'EN_EJECUCION', texto: 'Ejecutar' },
  { clave: 'FIN', texto: 'Resultado' },
] as const;

const ORDEN: Record<string, number> = {
  SOLICITADA: 0, SIMULADA: 1, AUTORIZADA: 2, EN_EJECUCION: 3, EJECUTADA: 4, REQUIERE_MANUAL: 4, CONFIRMADA_MANUAL: 4, RECHAZADA: 4, CANCELADA: 4,
};

/**
 * Asistente del PROCESO CRÍTICO (RF-06): Solicitar → Simular → Autorizar → Ejecutar.
 * La interfaz NO decide reglas: muestra solo las acciones que la API declara en `accionesPermitidas`
 * y presenta los rechazos del dominio (RN-02, RN-04, RN-05, RN-06) con el mensaje del catálogo.
 */
@Component({
  selector: 'aq-asistente-maniobra',
  standalone: true,
  imports: [ReactiveFormsModule, ReqDirective, EstadoComponent, DialogoComponent, FechaHoraPipe, NumPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="pasos" aria-label="Avance de la maniobra" appReq="RF-06 RNF-07">
      @for (p of pasos; track p.clave; let i = $index) {
        <li [class.hecho]="i < pasoActual()" [class.actual]="i === pasoActual()" [attr.aria-current]="i === pasoActual() ? 'step' : null">
          <span class="n">{{ i + 1 }}</span>{{ p.texto }}
        </li>
      }
    </ol>

    @if (!maniobra()) {
      <!-- Paso 1: solicitud -->
      <form [formGroup]="form" (ngSubmit)="solicitar()" novalidate appReq="RF-06 RN-01 RN-02 RN-04 RF-08">
        <div class="objetivo">
          <div class="campo">
            <label for="obj">Apertura objetivo</label>
            <div class="slider">
              <input id="obj-r" type="range" min="0" max="100" step="1" formControlName="aperturaObjetivoPct" aria-label="Apertura objetivo (deslizador)" />
              <input id="obj" type="number" min="0" max="100" step="1" formControlName="aperturaObjetivoPct" class="num" [class.invalido]="err('aperturaObjetivoPct')" />
              <span>%</span>
            </div>
            @if (err('aperturaObjetivoPct'); as e) { <span class="error">{{ e }}</span> }
          </div>
          <div class="comparar">
            <div><small>Actual</small><b class="dato">{{ compuerta().aperturaPct }} %</b></div>
            <div><small>Variación</small><b class="dato">{{ variacion() > 0 ? '+' : '' }}{{ variacion() }} pts</b></div>
          </div>
        </div>
        <ul class="reglas" aria-label="Reglas que verificará el sistema">
          <li [class.incumple]="Math.abs(variacion()) > 20"><b>Paso máximo 20 puntos</b> por maniobra (RN-04).</li>
          <li [class.incumple]="objetivo() > 40"><b>Sobre 40 %</b> se exige evacuación confirmada en las zonas aguas abajo (RN-02).</li>
          <li><b>Otro ingeniero</b> debe autorizar la maniobra (RN-06).</li>
        </ul>
        <div class="campo">
          <label for="just">Justificación técnica</label>
          <textarea id="just" formControlName="justificacion" maxlength="500" placeholder="Ej.: descenso preventivo por crecida prevista de 28 mm/h" [class.invalido]="err('justificacion')"></textarea>
          @if (err('justificacion'); as e) { <span class="error">{{ e }}</span> } @else { <span class="ayuda">Mínimo 10 caracteres. Queda en la auditoría.</span> }
        </div>
        @if (error(); as e) { <p class="error-regla" role="alert" [attr.data-codigo]="e.codigo">{{ e.message }}</p> }
        <button class="btn btn-primario" type="submit" [disabled]="ocupado() || compuerta().estado === 'FUERA_SERVICIO'">Solicitar maniobra</button>
      </form>
    } @else {
      @let m = maniobra()!;
      <section class="resumen" appReq="RF-06 RF-10">
        <div class="fila-resumen">
          <aq-estado [valor]="m.estado" />
          <span class="dato grande">{{ m.aperturaAnteriorPct }} % → {{ m.aperturaObjetivoPct }} %</span>
        </div>
        <dl>
          <div><dt>Solicitó</dt><dd>{{ m.solicitadaPor.nombre }} · {{ m.creadaEn | fechaHora }}</dd></div>
          <div><dt>Autorizó</dt><dd>{{ m.autorizadaPor?.nombre ?? 'Pendiente' }}</dd></div>
          <div class="ancho"><dt>Justificación</dt><dd>{{ m.justificacion }}</dd></div>
          @if (m.motivo) { <div class="ancho"><dt>Observaciones</dt><dd>{{ m.motivo }}</dd></div> }
        </dl>
      </section>

      @if (simulacion(); as s) {
        <section class="simulacion" appReq="RF-04 RN-05">
          <h3>Resultado de la simulación</h3>
          <div class="sim-kpis">
            <div><small>Caudal</small><b class="dato">{{ s.caudalM3s | num: 0 }} m³/s</b></div>
            <div><small>Velocidad</small><b class="dato">{{ s.velocidadMs | num: 1 }} m/s</b></div>
            <div><small>Nivel usado</small><b class="dato">{{ s.nivelEmbalseM | num: 2 }} m</b></div>
          </div>
          <svg class="curva" viewBox="0 0 300 90" role="img" [attr.aria-label]="'Curva apertura-caudal; la apertura objetivo produce ' + s.caudalM3s + ' metros cúbicos por segundo'">
            <path [attr.d]="curva().d" />
            <circle [attr.cx]="curva().x" [attr.cy]="curva().y" r="4" />
            <text x="2" y="88">0 %</text><text x="298" y="88" text-anchor="end">100 %</text>
          </svg>
          @if (s.zonasAfectadas.length) {
            <table class="datos">
              <thead><tr><th>Zona afectada</th><th>Riesgo</th><th class="num">Llegada</th><th class="num">Lámina</th></tr></thead>
              <tbody>@for (z of s.zonasAfectadas; track z.zonaId) {
                <tr><td>{{ z.nombre }}</td><td><aq-estado [valor]="z.nivelRiesgo" /></td><td class="num">{{ z.tiempoLlegadaMin }} min</td><td class="num">{{ z.alturaLaminaM | num: 2 }} m</td></tr>
              }</tbody>
            </table>
          } @else { <p class="ayuda">Con este caudal no se prevé afectación de zonas habitadas (modelo simplificado).</p> }
        </section>
      } @else if (m.simulacion) {
        <p class="ayuda">Simulada: {{ m.simulacion.caudalM3s | num: 0 }} m³/s · {{ m.simulacion.simuladaEn | fechaHora }}</p>
      }

      @if (m.estado === 'SIMULADA' && !puede('AUTORIZAR')) {
        <p class="espera" role="status">Esperando autorización de otro ingeniero. Quien solicita no puede autorizar (RN-06).</p>
      }
      @if (m.estado === 'EN_EJECUCION') {
        <p class="espera" role="status">Orden enviada al actuador. Si no confirma en 30 s, pasará a apertura manual en campo.</p>
      }
      @if (m.estado === 'REQUIERE_MANUAL') {
        <p class="critica" role="alert">El canal remoto no confirmó la maniobra. Se avisó al operador de campo para la apertura manual de respaldo.</p>
      }

      @if (error(); as e) { <p class="error-regla" role="alert" [attr.data-codigo]="e.codigo">{{ e.message }}
        @if (e.traceId) { <small>Código de rastreo: {{ e.traceId }}</small> }</p> }

      <div class="acciones" appReq="RF-02">
        @if (puede('SIMULAR')) { <button class="btn" type="button" (click)="accion('SIMULAR')" [disabled]="ocupado()">{{ m.simulacion ? 'Volver a simular' : 'Simular' }}</button> }
        @if (puede('AUTORIZAR')) { <button class="btn btn-primario" type="button" (click)="accion('AUTORIZAR')" [disabled]="ocupado()">Autorizar</button> }
        @if (puede('EJECUTAR')) { <button class="btn btn-primario" type="button" (click)="confirmarEjecucion.set(true)" [disabled]="ocupado()">Ejecutar</button> }
        @if (puede('RECHAZAR')) { <button class="btn" type="button" (click)="pedirMotivo('RECHAZAR')" [disabled]="ocupado()">Rechazar</button> }
        @if (puede('CANCELAR')) { <button class="btn btn-texto" type="button" (click)="pedirMotivo('CANCELAR')" [disabled]="ocupado()">Cancelar maniobra</button> }
        @if (terminada()) { <button class="btn" type="button" (click)="nueva()">Nueva maniobra</button> }
      </div>
    }

    <aq-dialogo titulo="Confirmar ejecución" [abierto]="confirmarEjecucion()" (cerrado)="confirmarEjecucion.set(false)">
      <p>Se enviará la orden a <b>{{ compuerta().codigo }}</b> para pasar de <b>{{ maniobra()?.aperturaAnteriorPct }} %</b> a
        <b>{{ maniobra()?.aperturaObjetivoPct }} %</b>. El agua liberada no se puede recuperar.</p>
      <p class="ayuda">El sistema verificará una última vez el estado de la evacuación antes de mover la compuerta.</p>
      <ng-container ngProjectAs="[pie]">
        <button class="btn" type="button" (click)="confirmarEjecucion.set(false)">Volver</button>
        <button class="btn btn-peligro" type="button" (click)="confirmarEjecucion.set(false); accion('EJECUTAR')">Ejecutar maniobra</button>
      </ng-container>
    </aq-dialogo>

    <aq-dialogo [titulo]="accionMotivo() === 'RECHAZAR' ? 'Rechazar maniobra' : 'Cancelar maniobra'" [abierto]="!!accionMotivo()" (cerrado)="accionMotivo.set(null)">
      <div class="campo">
        <label for="motivo">Motivo</label>
        <textarea id="motivo" [value]="motivo()" (input)="motivo.set($any($event.target).value)" maxlength="500"></textarea>
        @if (motivoInvalido()) { <span class="error">Escriba al menos 10 caracteres.</span> }
      </div>
      <ng-container ngProjectAs="[pie]">
        <button class="btn" type="button" (click)="accionMotivo.set(null)">Volver</button>
        <button class="btn btn-primario" type="button" (click)="cerrarConMotivo()">{{ accionMotivo() === 'RECHAZAR' ? 'Rechazar' : 'Cancelar maniobra' }}</button>
      </ng-container>
    </aq-dialogo>
  `,
  styles: `
    .pasos { display:flex; list-style:none; padding:0; margin:0 0 14px; gap:4px; }
    .pasos li { flex:1; display:flex; align-items:center; gap:6px; font-size:var(--t-xs); color:var(--tinta-3); padding:6px 4px; border-top:3px solid var(--linea-suave); }
    .pasos .n { display:inline-grid; place-items:center; width:18px; height:18px; border-radius:50%; border:1px solid currentColor; font-size:10px; }
    .pasos .hecho { color:var(--tinta-2); border-top-color:var(--tinta-3); }
    .pasos .actual { color:var(--tinta); font-weight:600; border-top-color:var(--accion); }
    /* Teléfono (ADR-09 paso 5): solo el paso actual muestra su nombre; los demás, su número (el texto sigue para lectores de pantalla). */
    @media (max-width: 600px) { .pasos li:not(.actual) { flex:0 0 auto; font-size:0; padding-inline:6px; } }
    .objetivo { display:flex; gap:16px; align-items:flex-end; flex-wrap:wrap; }
    .slider { display:flex; align-items:center; gap:8px; }
    .slider input[type='range'] { width:200px; accent-color: var(--accion); }
    .slider input[type='number'] { width:72px; }
    .comparar { display:flex; gap:16px; margin-bottom:12px; }
    .comparar small, .sim-kpis small { display:block; font-size:var(--t-xs); color:var(--tinta-3); }
    .reglas { list-style:none; padding:8px 10px; margin:0 0 12px; background:var(--panel-alto); border:1px solid var(--linea-suave); border-radius:var(--radio); font-size:var(--t-sm); }
    .reglas li { padding:2px 0 2px 14px; position:relative; color:var(--tinta-2); }
    .reglas li::before { content:''; position:absolute; left:0; top:9px; width:6px; height:6px; border-radius:50%; background:var(--tinta-3); }
    .reglas li.incumple { color:var(--tinta); } .reglas li.incumple::before { background:var(--advertencia); }
    .error-regla { border-left:4px solid var(--critico); background:var(--panel-alto); padding:8px 10px; font-size:var(--t-sm); }
    .error-regla small { display:block; color:var(--tinta-3); }
    .fila-resumen { display:flex; gap:12px; align-items:center; }
    .grande { font-size:var(--t-lg); }
    dl { display:grid; grid-template-columns:1fr 1fr; gap:6px 16px; margin:10px 0; font-size:var(--t-sm); }
    dl .ancho { grid-column: span 2; } dt { color:var(--tinta-3); font-size:var(--t-xs); } dd { margin:0; }
    .simulacion { border-top:1px solid var(--linea-suave); padding-top:10px; margin-top:6px; }
    .sim-kpis { display:flex; gap:20px; margin:6px 0; }
    .curva { width:100%; max-width:360px; height:90px; }
    .curva path { fill:none; stroke: var(--serie-1); stroke-width:2; }
    .curva circle { fill: var(--serie-1); stroke: var(--panel); stroke-width:2; }
    .curva text { fill: var(--tinta-3); font: 500 10px var(--fuente-datos); }
    .espera { background:var(--accion-suave); padding:8px 10px; border-radius:var(--radio); font-size:var(--t-sm); }
    .critica { border-left:4px solid var(--critico); background:var(--panel-alto); padding:8px 10px; font-size:var(--t-sm); font-weight:500; }
    .acciones { display:flex; flex-wrap:wrap; gap:8px; margin-top:12px; }
    .ayuda { color:var(--tinta-3); font-size:var(--t-sm); }
  `,
})
export class AsistenteManiobraComponent {
  readonly compuerta = input.required<CompuertaDto>();
  readonly maniobraId = input<string | null>(null);
  readonly cambio = output<ManiobraDto>();

  private readonly maniobras = inject(ManiobrasPort);
  private readonly avisos = inject(AvisosService);
  protected readonly Math = Math;
  protected readonly pasos = PASOS;
  protected readonly maniobra = signal<ManiobraDto | null>(null);
  protected readonly simulacion = signal<SimulacionDto | null>(null);
  protected readonly error = signal<ErrorApp | null>(null);
  protected readonly ocupado = signal(false);
  protected readonly confirmarEjecucion = signal(false);
  protected readonly accionMotivo = signal<'RECHAZAR' | 'CANCELAR' | null>(null);
  protected readonly motivo = signal('');
  protected readonly motivoInvalido = signal(false);

  protected readonly form = inject(FormBuilder).nonNullable.group({ aperturaObjetivoPct: [0], justificacion: [''] });
  private readonly valorObjetivo = signal(0);
  protected readonly objetivo = computed(() => this.valorObjetivo());
  protected readonly variacion = computed(() => this.valorObjetivo() - this.compuerta().aperturaPct);

  constructor() {
    this.form.controls.aperturaObjetivoPct.valueChanges.pipe(takeUntilDestroyed()).subscribe((v) => this.valorObjetivo.set(Number(v)));
    // Solo se reinicia al cambiar de COMPUERTA (no cada vez que llegan datos nuevos de la misma),
    // así no se borra lo que el ingeniero está escribiendo.
    const idCompuerta = computed(() => this.compuerta().id);
    effect(() => {
      idCompuerta();
      untracked(() => {
        const c = this.compuerta();
        this.error.set(null);
        this.simulacion.set(null);
        this.form.reset({ aperturaObjetivoPct: c.aperturaPct, justificacion: '' });
        this.valorObjetivo.set(c.aperturaPct);
        const id = this.maniobraId();
        if (id) void this.recargar(id);
        else this.maniobra.set(null);
      });
    });
    // Si aparece otra maniobra activa (p. ej. la creó otro ingeniero), se carga. Si la activa termina,
    // se conserva en pantalla para mostrar el resultado hasta que el usuario pulse "Nueva maniobra".
    effect(() => {
      const id = this.maniobraId();
      untracked(() => {
        if (id && id !== this.maniobra()?.id) void this.recargar(id);
      });
    });
    // Actualización en vivo: cuando el actuador confirma o el watchdog actúa, el asistente avanza solo.
    inject(TiempoRealPort)
      .eventos$.pipe(filter((e) => e.tipo === 'MANIOBRA' && e.maniobraId === this.maniobra()?.id), takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(() => void this.recargar(this.maniobra()!.id));
  }

  protected readonly pasoActual = computed(() => {
    const m = this.maniobra();
    return m ? ORDEN[m.estado]! : 0;
  });
  protected readonly terminada = computed(() => ['EJECUTADA', 'CONFIRMADA_MANUAL', 'RECHAZADA', 'CANCELADA'].includes(this.maniobra()?.estado ?? ''));

  protected readonly curva = computed(() => {
    const s = this.simulacion();
    if (!s) return { d: '', x: 0, y: 0 };
    const max = Math.max(1, ...s.curva.map((p) => p.caudalM3s));
    const px = (a: number) => 4 + (a / 100) * 292;
    const py = (q: number) => 78 - (q / max) * 70;
    return {
      d: s.curva.map((p, i) => `${i ? 'L' : 'M'}${px(p.aperturaPct).toFixed(1)},${py(p.caudalM3s).toFixed(1)}`).join(''),
      x: px(s.aperturaPct),
      y: py(s.caudalM3s),
    };
  });

  protected puede(a: AccionManiobra) {
    return this.maniobra()?.accionesPermitidas.includes(a) ?? false;
  }

  protected err(c: string) {
    return errorDe(this.form.get(c));
  }

  protected async solicitar() {
    this.error.set(null);
    const datos = validarFormulario<Pick<SolicitarManiobraInput, 'aperturaObjetivoPct' | 'justificacion'>>(this.form, FormularioSolicitud);
    if (!datos) return;
    await this.ejecutar(async () => {
      const m = await this.maniobras.solicitar({ ...datos, compuertaId: this.compuerta().id, idempotencyKey: crypto.randomUUID() });
      this.fijar(m);
      this.avisos.exito('Maniobra solicitada. Simúlela antes de pedir la autorización.');
    });
  }

  protected async accion(a: 'SIMULAR' | 'AUTORIZAR' | 'EJECUTAR') {
    const id = this.maniobra()!.id;
    await this.ejecutar(async () => {
      if (a === 'SIMULAR') {
        const r = await this.maniobras.simular(id);
        this.simulacion.set(r.simulacion);
        this.fijar(r.maniobra);
        this.avisos.exito('Simulación registrada.');
      } else if (a === 'AUTORIZAR') {
        this.fijar(await this.maniobras.autorizar(id));
        this.avisos.exito('Maniobra autorizada.');
      } else {
        const m = await this.maniobras.ejecutar(id);
        this.fijar(m);
        if (m.estado === 'REQUIERE_MANUAL') this.avisos.error(ErrorApp.desdeCodigo('SERVICIO_EXTERNO_NO_DISPONIBLE'));
        else this.avisos.info('Orden enviada a la compuerta.');
      }
    });
  }

  protected pedirMotivo(a: 'RECHAZAR' | 'CANCELAR') {
    this.motivo.set('');
    this.motivoInvalido.set(false);
    this.accionMotivo.set(a);
  }

  protected async cerrarConMotivo() {
    if (!MotivoSchema.safeParse({ motivo: this.motivo() }).success) {
      this.motivoInvalido.set(true);
      return;
    }
    const a = this.accionMotivo()!;
    this.accionMotivo.set(null);
    const id = this.maniobra()!.id;
    await this.ejecutar(async () => {
      this.fijar(a === 'RECHAZAR' ? await this.maniobras.rechazar(id, this.motivo()) : await this.maniobras.cancelar(id, this.motivo()));
      this.avisos.exito(a === 'RECHAZAR' ? 'Maniobra rechazada.' : 'Maniobra cancelada.');
    });
  }

  protected nueva() {
    this.maniobra.set(null);
    this.simulacion.set(null);
    this.form.reset({ aperturaObjetivoPct: this.compuerta().aperturaPct, justificacion: '' });
  }

  private async recargar(id: string) {
    try {
      this.fijar(await this.maniobras.detalle(id));
    } catch (e) {
      this.error.set(comoErrorApp(e));
    }
  }

  private fijar(m: ManiobraDto) {
    this.maniobra.set(m);
    this.cambio.emit(m);
  }

  private async ejecutar(fn: () => Promise<void>) {
    this.ocupado.set(true);
    this.error.set(null);
    try {
      await fn();
    } catch (e) {
      const err = comoErrorApp(e);
      this.error.set(err);
      aplicarErroresApi(this.form, err.campos);
    } finally {
      this.ocupado.set(false);
    }
  }
}
