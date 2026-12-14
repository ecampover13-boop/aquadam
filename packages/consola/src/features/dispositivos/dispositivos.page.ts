import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  RegistrarDispositivoSchema,
  TIPOS_DISPOSITIVO,
  TIPOS_SENSOR,
  type CanalDispositivoInput,
  type DispositivoDto,
  type TipoDispositivo,
  type TipoSensor,
} from '@aquadam/contracts';
import { DispositivosPort } from '../../core/ports';
import { SesionStore } from '../../core/sesion.store';
import { AvisosService } from '../../core/avisos.service';
import { ReqDirective } from '../../core/traza';
import { ConsolaStore } from '../../application/consola.store';
import { DialogoComponent } from '../../shared/ui/dialogo.component';
import { EstadoComponent } from '../../shared/ui/estado.component';
import { EtiquetaPipe, HaceCuantoPipe, NumPipe } from '../../shared/formato';

interface CanalEdit { codigo: string; tipo: TipoSensor; unidad: string; rangoMin: string; rangoMax: string; saltoMaximo: string }

const PLANTILLAS: { clave: string; texto: string; tipo: TipoDispositivo; canales: CanalEdit[] }[] = [
  { clave: 'nivel', texto: 'Sensor de nivel (p. ej. ESP32 + HC-SR04)', tipo: 'SENSOR', canales: [{ codigo: '', tipo: 'NIVEL', unidad: 'm', rangoMin: '0', rangoMax: '20', saltoMaximo: '2' }] },
  { clave: 'lluvia', texto: 'Pluviómetro', tipo: 'SENSOR', canales: [{ codigo: '', tipo: 'PRECIPITACION', unidad: 'mm', rangoMin: '0', rangoMax: '300', saltoMaximo: '50' }] },
  { clave: 'estacion', texto: 'Estación (nivel + lluvia)', tipo: 'ESTACION', canales: [
    { codigo: '', tipo: 'NIVEL', unidad: 'm', rangoMin: '0', rangoMax: '20', saltoMaximo: '2' },
    { codigo: '', tipo: 'PRECIPITACION', unidad: 'mm', rangoMin: '0', rangoMax: '300', saltoMaximo: '50' },
  ] },
  { clave: 'otro', texto: 'Otro (definir canales a mano)', tipo: 'GENERICO', canales: [] },
];

/**
 * Dispositivos de campo (RF-15). Jerarquía de gestión: Sitio → Dispositivo → Canal.
 * ADMIN e INGENIERO registran, rotan la clave y revocan; los demás roles con acceso a lecturas solo ven el estado.
 */
@Component({
  selector: 'aq-dispositivos',
  standalone: true,
  imports: [ReqDirective, DialogoComponent, EstadoComponent, EtiquetaPipe, HaceCuantoPipe, NumPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="titulo">
      <div>
        <h1>Dispositivos de campo</h1>
        <p class="ayuda">Sitio → Dispositivo (equipo con clave propia) → Canal (sensor que le pertenece). Un equipo solo puede enviar datos de sus canales.</p>
      </div>
      @if (puedeGestionar()) {
        <button class="btn btn-primario" type="button" (click)="abrirRegistro()" data-testid="registrar-dispositivo">Registrar dispositivo</button>
      }
    </div>

    @if (cargando()) { <p class="ayuda" role="status">Cargando dispositivos…</p> }
    @else if (grupos().length === 0) {
      <p class="vacio" role="status" data-testid="sin-dispositivos">Todavía no hay dispositivos registrados.{{ puedeGestionar() ? ' Use «Registrar dispositivo» para dar de alta el primero.' : ' Quien administra el sistema puede registrarlos.' }}</p>
    }

    @for (g of grupos(); track g.embalseId) {
      <section class="sitio" appReq="RF-15">
        <h2>{{ g.nombre }}</h2>
        @for (d of g.dispositivos; track d.id) {
          <article class="disp" [attr.data-dispositivo]="d.codigo" [class.revocado]="d.estado === 'REVOCADO'">
            <header>
              <div class="id"><b>{{ d.nombre }}</b><code>{{ d.codigo }}</code></div>
              <aq-estado [valor]="d.estado" />
            </header>
            <dl>
              <div><dt>Tipo</dt><dd>{{ d.tipo | etiqueta }}</dd></div>
              <div><dt>Última señal</dt><dd>{{ d.ultimaSenal | haceCuanto }}</dd></div>
              <div><dt>Versión de clave</dt><dd>{{ d.claveVersion }}</dd></div>
              <div><dt>Registrado por</dt><dd>{{ d.registradoPor }}</dd></div>
            </dl>
            <ul class="canales" aria-label="Canales de {{ d.nombre }}">
              @for (c of d.canales; track c.sensorId) {
                <li><b>{{ c.codigo }}</b> · {{ c.tipo | etiqueta }} · {{ c.ultimoValor === null ? 'sin lecturas' : (c.ultimoValor | num: 2) + ' ' + c.unidad }}</li>
              } @empty { <li class="ayuda">Sin canales.</li> }
            </ul>
            @if (puedeGestionar() && d.estado === 'ACTIVO') {
              <div class="acciones">
                <button class="btn" type="button" (click)="confirmar.set({ tipo: 'rotar', d })">Rotar clave</button>
                <button class="btn" type="button" (click)="confirmar.set({ tipo: 'revocar', d })">Revocar</button>
              </div>
            }
          </article>
        }
      </section>
    }

    <aq-dialogo titulo="Registrar dispositivo" [abierto]="registrando()" (cerrado)="registrando.set(false)">
      <div class="campo"><label for="d-plantilla">¿Qué equipo es?</label>
        <select id="d-plantilla" (change)="aplicarPlantilla($any($event.target).value)">
          @for (p of plantillas; track p.clave) { <option [value]="p.clave">{{ p.texto }}</option> }
        </select></div>
      <div class="campo"><label for="d-sitio">Sitio (embalse)</label>
        <select id="d-sitio" [value]="embalseId()" (change)="embalseId.set($any($event.target).value)">
          @for (e of consola.embalses(); track e.embalse.id) { <option [value]="e.embalse.id">{{ e.embalse.nombre }}</option> }
        </select></div>
      <div class="campo"><label for="d-codigo">Código del dispositivo</label>
        <input id="d-codigo" autocomplete="off" placeholder="ESP32-RC-01" [value]="codigo()" (input)="codigo.set($any($event.target).value)" />
        <span class="ayuda">Es el identificador que el equipo envía (X-Device-Id). Letras, números, punto y guiones.</span></div>
      <div class="campo"><label for="d-nombre">Nombre</label>
        <input id="d-nombre" autocomplete="off" placeholder="Nivel aguas arriba" [value]="nombre()" (input)="nombre.set($any($event.target).value)" /></div>
      <div class="campo"><label for="d-tipo">Tipo</label>
        <select id="d-tipo" [value]="tipo()" (change)="tipo.set($any($event.target).value)">
          @for (t of tipos; track t) { <option [value]="t">{{ t | etiqueta }}</option> }
        </select></div>

      <fieldset class="canales-edit">
        <legend>Canales (sensores del equipo)</legend>
        @for (c of canales(); track $index) {
          <div class="canal">
            <input aria-label="Código del canal" placeholder="NV-RC-02" [value]="c.codigo" (input)="cambiarCanal($index, 'codigo', $any($event.target).value)" />
            <select aria-label="Tipo de canal" [value]="c.tipo" (change)="cambiarCanal($index, 'tipo', $any($event.target).value)">
              @for (t of tiposSensor; track t) { <option [value]="t">{{ t | etiqueta }}</option> }
            </select>
            <input aria-label="Unidad" placeholder="m" [value]="c.unidad" (input)="cambiarCanal($index, 'unidad', $any($event.target).value)" />
            <input aria-label="Mínimo" inputmode="decimal" placeholder="mín" [value]="c.rangoMin" (input)="cambiarCanal($index, 'rangoMin', $any($event.target).value)" />
            <input aria-label="Máximo" inputmode="decimal" placeholder="máx" [value]="c.rangoMax" (input)="cambiarCanal($index, 'rangoMax', $any($event.target).value)" />
            <input aria-label="Salto máximo entre lecturas" inputmode="decimal" placeholder="salto" [value]="c.saltoMaximo" (input)="cambiarCanal($index, 'saltoMaximo', $any($event.target).value)" />
            <button class="btn btn-texto" type="button" (click)="quitarCanal($index)" aria-label="Quitar canal">✕</button>
          </div>
        }
        <button class="btn btn-texto" type="button" (click)="agregarCanal()">+ Agregar canal</button>
        <span class="ayuda">Mínimo y máximo definen el rango válido; «salto» es el cambio máximo aceptado entre dos lecturas seguidas (RN-09).</span>
      </fieldset>
      @if (errorForm()) { <p class="error" role="alert">{{ errorForm() }}</p> }
      <ng-container ngProjectAs="[pie]">
        <button class="btn" type="button" (click)="registrando.set(false)">Volver</button>
        <button class="btn btn-primario" type="button" [disabled]="guardando()" (click)="registrar()" data-testid="confirmar-registro">Registrar</button>
      </ng-container>
    </aq-dialogo>

    <aq-dialogo [titulo]="'Clave de ' + (entrega()?.dispositivo?.codigo ?? '')" [abierto]="!!entrega()" (cerrado)="entrega.set(null)">
      @if (entrega(); as e) {
        <p><b>Cópiela ahora.</b> Por seguridad no se guarda ni se puede volver a ver; si la pierde, rote la clave.</p>
        <code class="clave" data-testid="clave-dispositivo">{{ e.clave }}</code>
        <p class="ayuda">En el equipo configure: servidor <code>{{ origen }}</code>, código <code>{{ e.dispositivo.codigo }}</code> y esta clave. Las lecturas se firman con HMAC-SHA256 (ver docs/dispositivos).</p>
      }
      <ng-container ngProjectAs="[pie]">
        <button class="btn" type="button" (click)="copiar()">Copiar clave</button>
        <button class="btn btn-primario" type="button" (click)="entrega.set(null)">Ya la guardé</button>
      </ng-container>
    </aq-dialogo>

    <aq-dialogo [titulo]="confirmar()?.tipo === 'rotar' ? 'Rotar clave' : 'Revocar dispositivo'" [abierto]="!!confirmar()" (cerrado)="confirmar.set(null)">
      @if (confirmar(); as c) {
        @if (c.tipo === 'rotar') {
          <p>Se generará una clave nueva para <b>{{ c.d.codigo }}</b> y la actual dejará de valer de inmediato. Tendrá que cargar la nueva en el equipo.</p>
        } @else {
          <p>El dispositivo <b>{{ c.d.codigo }}</b> dejará de poder enviar datos y <b>no se puede deshacer</b>. Para volver a usar el equipo hay que registrar uno nuevo. Sus lecturas anteriores se conservan.</p>
        }
      }
      <ng-container ngProjectAs="[pie]">
        <button class="btn" type="button" (click)="confirmar.set(null)">Volver</button>
        <button class="btn btn-primario" type="button" [disabled]="guardando()" (click)="ejecutar()" data-testid="confirmar-accion">{{ confirmar()?.tipo === 'rotar' ? 'Rotar clave' : 'Revocar' }}</button>
      </ng-container>
    </aq-dialogo>
  `,
  styles: `
    .titulo { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-start; gap:12px; margin-bottom:12px; }
    .ayuda { color:var(--tinta-3); font-size:var(--t-sm); margin:4px 0 0; }
    .vacio { padding:12px; border:1px solid var(--linea); border-radius:var(--radio); background:var(--panel); }
    .sitio { margin-bottom:18px; }
    .sitio h2 { font-size:var(--t-lg, 1.1rem); margin:0 0 8px; }
    .disp { border:1px solid var(--linea); border-radius:var(--radio); background:var(--panel); padding:12px; margin-bottom:8px; }
    .disp.revocado { opacity:.7; }
    .disp header { display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; }
    .id { display:flex; flex-direction:column; } .id code { color:var(--tinta-3); }
    dl { display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:6px 12px; margin:10px 0; }
    dt { color:var(--tinta-3); font-size:var(--t-xs); } dd { margin:0; }
    .canales { list-style:none; margin:0 0 8px; padding:0; font-size:var(--t-sm); display:flex; flex-direction:column; gap:2px; }
    .acciones { display:flex; gap:8px; flex-wrap:wrap; }
    .campo { display:flex; flex-direction:column; gap:4px; margin-bottom:10px; }
    .campo input, .campo select, .canal input, .canal select { font:inherit; padding:6px 8px; border:1px solid var(--linea); border-radius:var(--radio); background:var(--panel-alto); color:var(--tinta); min-width:0; }
    .canales-edit { border:1px solid var(--linea-suave); border-radius:var(--radio); padding:8px; }
    .canal { display:grid; grid-template-columns: 1.4fr 1.2fr .7fr .7fr .7fr .7fr auto; gap:4px; margin-bottom:6px; }
    .clave { display:block; padding:10px; border:1px solid var(--linea); border-radius:var(--radio); background:var(--panel-alto); overflow-wrap:anywhere; user-select:all; margin:8px 0; }
    .error { color:var(--critico); }
    /* Teléfono (ADR-09 paso 5): los canales pasan a dos filas */
    @media (max-width: 600px) { .canal { grid-template-columns: 1fr 1fr 1fr; } .canal input:first-child { grid-column: 1 / -1; } }
  `,
})
export class DispositivosPage {
  protected readonly consola = inject(ConsolaStore);
  private readonly puerto = inject(DispositivosPort);
  private readonly sesion = inject(SesionStore);
  private readonly avisos = inject(AvisosService);

  protected readonly plantillas = PLANTILLAS;
  protected readonly tipos = TIPOS_DISPOSITIVO;
  protected readonly tiposSensor = TIPOS_SENSOR;
  protected readonly origen = location.origin;

  protected readonly lista = signal<DispositivoDto[]>([]);
  protected readonly cargando = signal(true);
  protected readonly guardando = signal(false);
  protected readonly puedeGestionar = computed(() => this.sesion.tiene('DISPOSITIVOS_GESTIONAR'));

  protected readonly registrando = signal(false);
  protected readonly entrega = signal<{ dispositivo: DispositivoDto; clave: string } | null>(null);
  protected readonly confirmar = signal<{ tipo: 'rotar' | 'revocar'; d: DispositivoDto } | null>(null);
  protected readonly errorForm = signal('');

  protected readonly embalseId = signal('');
  protected readonly codigo = signal('');
  protected readonly nombre = signal('');
  protected readonly tipo = signal<TipoDispositivo>('SENSOR');
  protected readonly canales = signal<CanalEdit[]>([]);

  protected readonly grupos = computed(() => {
    const m = new Map<string, { embalseId: string; nombre: string; dispositivos: DispositivoDto[] }>();
    for (const d of this.lista()) {
      const g = m.get(d.embalseId) ?? { embalseId: d.embalseId, nombre: d.embalseNombre, dispositivos: [] };
      g.dispositivos.push(d);
      m.set(d.embalseId, g);
    }
    return [...m.values()];
  });

  constructor() {
    void this.recargar();
  }

  private async recargar() {
    try {
      this.lista.set(await this.puerto.listar());
    } catch (e) {
      this.avisos.error(e);
    } finally {
      this.cargando.set(false);
    }
  }

  protected abrirRegistro() {
    this.errorForm.set('');
    this.embalseId.set(this.consola.embalses().at(0)?.embalse.id ?? '');
    this.codigo.set('');
    this.nombre.set('');
    this.aplicarPlantilla(PLANTILLAS[0].clave);
    this.registrando.set(true);
  }

  protected aplicarPlantilla(clave: string) {
    const p = PLANTILLAS.find((x) => x.clave === clave) ?? PLANTILLAS[0];
    this.tipo.set(p.tipo);
    this.canales.set(p.canales.map((c) => ({ ...c })));
  }

  protected cambiarCanal(i: number, campo: keyof CanalEdit, valor: string) {
    this.canales.update((l) => l.map((c, k) => (k === i ? { ...c, [campo]: valor } : c)));
  }
  protected agregarCanal() {
    this.canales.update((l) => [...l, { codigo: '', tipo: 'NIVEL', unidad: 'm', rangoMin: '0', rangoMax: '20', saltoMaximo: '2' }]);
  }
  protected quitarCanal(i: number) {
    this.canales.update((l) => l.filter((_, k) => k !== i));
  }

  protected async registrar() {
    const num = (v: string) => (v.trim() === '' ? NaN : Number(v.replace(',', '.')));
    const canales = this.canales().map<CanalDispositivoInput>((c) => ({
      codigo: c.codigo, tipo: c.tipo, unidad: c.unidad, rangoMin: num(c.rangoMin), rangoMax: num(c.rangoMax), saltoMaximo: num(c.saltoMaximo),
    }));
    const r = RegistrarDispositivoSchema.safeParse({ codigo: this.codigo(), nombre: this.nombre(), tipo: this.tipo(), embalseId: this.embalseId(), canales });
    if (!r.success) {
      const i = r.error.issues[0];
      const donde = i.path[0] === 'canales' ? `Canal ${Number(i.path[1]) + 1}` : String(i.path[0] ?? '');
      this.errorForm.set(`Revise ${donde}: ${i.message}. Corrija el dato y vuelva a intentarlo.`);
      return;
    }
    this.errorForm.set('');
    this.guardando.set(true);
    try {
      const res = await this.puerto.registrar(r.data);
      this.registrando.set(false);
      this.entrega.set(res);
      await this.recargar();
    } catch (e) {
      this.avisos.error(e);
    } finally {
      this.guardando.set(false);
    }
  }

  protected async ejecutar() {
    const c = this.confirmar();
    if (!c) return;
    this.guardando.set(true);
    try {
      if (c.tipo === 'rotar') {
        this.entrega.set(await this.puerto.rotarClave(c.d.id));
        this.avisos.exito(`Clave de ${c.d.codigo} rotada. La anterior ya no vale.`);
      } else {
        await this.puerto.revocar(c.d.id);
        this.avisos.exito(`Dispositivo ${c.d.codigo} revocado.`);
      }
      this.confirmar.set(null);
      await this.recargar();
    } catch (e) {
      this.avisos.error(e);
    } finally {
      this.guardando.set(false);
    }
  }

  protected async copiar() {
    const e = this.entrega();
    if (!e) return;
    try {
      await navigator.clipboard.writeText(e.clave);
      this.avisos.exito('Clave copiada.');
    } catch {
      this.avisos.info('No se pudo copiar automáticamente. Seleccione la clave y cópiela a mano.');
    }
  }
}
