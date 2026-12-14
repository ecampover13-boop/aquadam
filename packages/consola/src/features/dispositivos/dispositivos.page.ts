import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ConfigDispositivoSchema, type ConfigDispositivoInput, type DispositivoConClaveDto, type DispositivoDto } from '@aquadam/contracts';
import { DispositivosPort } from '../../core/ports';
import { SesionStore } from '../../core/sesion.store';
import { AvisosService } from '../../core/avisos.service';
import { ReqDirective } from '../../core/traza';
import { DialogoComponent } from '../../shared/ui/dialogo.component';
import { EtiquetaPipe, HaceCuantoPipe, NumPipe } from '../../shared/formato';
import { AsistenteEsp32Component } from './asistente-esp32.component';

type Conexion = 'EN_LINEA' | 'EN_PAUSA' | 'SIN_SENAL' | 'NUNCA' | 'REVOCADO';

/** Un equipo está «en línea» si habló hace menos de 3 ciclos de envío (mínimo 1 minuto). */
export function conexionDe(d: Pick<DispositivoDto, 'estado' | 'ultimaSenal' | 'configuracion'>, ahora = Date.now()): Conexion {
  if (d.estado === 'REVOCADO') return 'REVOCADO';
  if (!d.ultimaSenal) return 'NUNCA';
  const limite = Math.max(60_000, d.configuracion.intervaloS * 3000);
  if (ahora - new Date(d.ultimaSenal).getTime() > limite) return 'SIN_SENAL';
  return d.configuracion.enPausa ? 'EN_PAUSA' : 'EN_LINEA';
}

const ETIQUETA_CONEXION: Record<Conexion, string> = {
  EN_LINEA: 'En línea', EN_PAUSA: 'En pausa', SIN_SENAL: 'Sin señal', NUNCA: 'Esperando primera conexión', REVOCADO: 'Revocado',
};

export const INTERVALOS_RAPIDOS = [10, 30, 60, 300, 900, 3600];

/**
 * Dispositivos de campo (RF-15). Jerarquía de gestión: Sitio → Dispositivo → Canal.
 *  - ADMIN/INGENIERO (DISPOSITIVOS_GESTIONAR): conectan equipos, generan clave nueva y revocan.
 *  - OPERADOR/INGENIERO/ADMIN (DISPOSITIVOS_CONFIGURAR): ajustan intervalo, pausa y calibración a distancia.
 *  - El resto de roles con lecturas: solo ven el estado.
 */
@Component({
  selector: 'aq-dispositivos',
  standalone: true,
  imports: [ReqDirective, DialogoComponent, EtiquetaPipe, HaceCuantoPipe, NumPipe, AsistenteEsp32Component],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="titulo">
      <div>
        <h1>Dispositivos de campo</h1>
        <p class="ayuda">Cada equipo (p. ej. un ESP32) pertenece a un sitio y mide uno o más canales. Desde aquí lo conecta, lo ajusta a distancia y vigila si está en línea.</p>
      </div>
      @if (puedeGestionar()) {
        <button class="btn btn-primario" type="button" (click)="abrirAsistente(null)" data-testid="registrar-dispositivo">+ Conectar un equipo</button>
      }
    </div>

    @if (lista().length) {
      <p class="resumen" role="status">
        <span class="chip ok">{{ cuenta().EN_LINEA }} en línea</span>
        @if (cuenta().EN_PAUSA) { <span class="chip">{{ cuenta().EN_PAUSA }} en pausa</span> }
        @if (cuenta().SIN_SENAL) { <span class="chip mal">{{ cuenta().SIN_SENAL }} sin señal</span> }
        @if (cuenta().NUNCA) { <span class="chip">{{ cuenta().NUNCA }} sin conectar aún</span> }
      </p>
    }

    @if (cargando()) { <p class="ayuda" role="status">Cargando dispositivos…</p> }
    @else if (grupos().length === 0) {
      <div class="vacio" role="status" data-testid="sin-dispositivos">
        <b>Todavía no hay equipos conectados.</b>
        @if (puedeGestionar()) { <p>Pulse «Conectar un equipo»: el asistente lo guía paso a paso y le entrega el programa del ESP32 ya listo.</p> }
        @else { <p>Quien administra el sistema puede conectarlos.</p> }
      </div>
    }

    @for (g of grupos(); track g.embalseId) {
      <section class="sitio" appReq="RF-15">
        <h2>{{ g.nombre }}</h2>
        @for (d of g.dispositivos; track d.id) {
          <article class="disp" [attr.data-dispositivo]="d.codigo" [class.revocado]="d.estado === 'REVOCADO'">
            <header>
              <div class="id"><b>{{ d.nombre }}</b><code>{{ d.codigo }}</code></div>
              <span class="estado" [attr.data-conexion]="conexion(d)">{{ etiquetaConexion(d) }}</span>
            </header>
            <dl>
              <div><dt>Tipo</dt><dd>{{ d.tipo | etiqueta }}</dd></div>
              <div><dt>Última señal</dt><dd>{{ d.ultimaSenal | haceCuanto }}</dd></div>
              <div><dt>Envía cada</dt><dd>{{ duracion(d.configuracion.intervaloS) }}</dd></div>
              <div><dt>Registrado por</dt><dd>{{ d.registradoPor }}</dd></div>
            </dl>
            <ul class="canales" aria-label="Canales de {{ d.nombre }}">
              @for (c of d.canales; track c.sensorId) {
                <li><b>{{ c.codigo }}</b> · {{ c.tipo | etiqueta }} · {{ c.ultimoValor === null ? 'sin lecturas' : (c.ultimoValor | num: 2) + ' ' + c.unidad }}</li>
              } @empty { <li class="ayuda">Sin canales.</li> }
            </ul>
            @if (d.estado === 'ACTIVO') {
              <div class="acciones">
                @if (puedeConfigurar()) { <button class="btn" type="button" (click)="abrirAjustes(d)" data-testid="ajustes">Ajustes del equipo</button> }
                @if (puedeGestionar()) {
                  <button class="btn" type="button" (click)="confirmar.set({ tipo: 'rotar', d })">Nueva clave y programa</button>
                  <button class="btn" type="button" (click)="confirmar.set({ tipo: 'revocar', d })">Revocar</button>
                }
              </div>
            }
          </article>
        }
      </section>
    }

    <aq-asistente-esp32 [abierto]="asistente()" [inicio]="inicioAsistente()" (cerradoAsistente)="asistente.set(false)" (cambio)="recargar()" />

    <aq-dialogo [titulo]="'Ajustes de ' + (editando()?.codigo ?? '')" [abierto]="!!editando()" (cerrado)="editando.set(null)">
      @if (editando(); as d) {
        <p class="ayuda">Los cambios viajan al ESP32 solos: los toma en su próxima consulta (hasta {{ duracion(d.configuracion.intervaloS) }}). No hay que tocar la placa.</p>
        <fieldset class="campo">
          <legend>¿Cada cuánto envía datos?</legend>
          <div class="chips">
            @for (s of intervalos; track s) {
              <button type="button" class="chip-btn" [class.sel]="cfg().intervaloS === s" (click)="poner('intervaloS', s)">{{ duracion(s) }}</button>
            }
          </div>
          <label for="c-int">Otro valor (segundos, de 5 a 3600)</label>
          <input id="c-int" inputmode="numeric" [value]="cfg().intervaloS" (input)="poner('intervaloS', num($any($event.target).value))" />
        </fieldset>
        <label class="check"><input type="checkbox" [checked]="cfg().enPausa" (change)="poner('enPausa', $any($event.target).checked)" /> Pausar el envío de datos (el equipo sigue encendido y consultando)</label>
        @if (tieneNivel(d)) {
          <div class="campo"><label for="c-alt">Cota del sensor de nivel (m)</label>
            <input id="c-alt" inputmode="decimal" [value]="cfg().alturaSensorM" (input)="poner('alturaSensorM', num($any($event.target).value))" />
            <span class="ayuda">Altura a la que está instalado el sensor. Nivel = cota − distancia medida + calibración.</span></div>
          <div class="campo"><label for="c-adj">Calibración (m)</label>
            <input id="c-adj" inputmode="decimal" [value]="cfg().ajusteM" (input)="poner('ajusteM', num($any($event.target).value))" />
            <span class="ayuda">Si el equipo marca 0,10 m de más, escriba −0,10.</span></div>
        }
        <div class="campo"><label for="c-mue">Mediciones por envío (1 a 15)</label>
          <input id="c-mue" inputmode="numeric" [value]="cfg().muestras" (input)="poner('muestras', num($any($event.target).value))" />
          <span class="ayuda">Más mediciones = lectura más estable, pero el ciclo dura un poco más.</span></div>
        @if (errorCfg()) { <p class="error" role="alert">{{ errorCfg() }}</p> }
      }
      <ng-container ngProjectAs="[pie]">
        <button class="btn" type="button" (click)="editando.set(null)">Cancelar</button>
        <button class="btn btn-primario" type="button" [disabled]="guardando()" (click)="guardarAjustes()" data-testid="guardar-ajustes">Guardar ajustes</button>
      </ng-container>
    </aq-dialogo>

    <aq-dialogo [titulo]="confirmar()?.tipo === 'rotar' ? 'Nueva clave y programa' : 'Revocar dispositivo'" [abierto]="!!confirmar()" (cerrado)="confirmar.set(null)">
      @if (confirmar(); as c) {
        @if (c.tipo === 'rotar') {
          <p>Se generará una clave nueva para <b>{{ c.d.codigo }}</b> y la actual <b>dejará de valer de inmediato</b>. Luego descargará el programa actualizado y deberá volver a cargarlo en el ESP32.</p>
        } @else {
          <p>El dispositivo <b>{{ c.d.codigo }}</b> dejará de poder enviar datos y <b>no se puede deshacer</b>. Para volver a usar el equipo hay que conectarlo como uno nuevo. Sus lecturas anteriores se conservan.</p>
        }
      }
      <ng-container ngProjectAs="[pie]">
        <button class="btn" type="button" (click)="confirmar.set(null)">Volver</button>
        <button class="btn btn-primario" type="button" [disabled]="guardando()" (click)="ejecutar()" data-testid="confirmar-accion">{{ confirmar()?.tipo === 'rotar' ? 'Generar clave nueva' : 'Revocar' }}</button>
      </ng-container>
    </aq-dialogo>
  `,
  styles: `
    .titulo { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-start; gap:12px; margin-bottom:12px; }
    .ayuda { color:var(--tinta-3); font-size:var(--t-sm); margin:4px 0 0; }
    .error { color:var(--critico); }
    .resumen { display:flex; gap:6px; flex-wrap:wrap; margin:0 0 12px; }
    .chip { padding:2px 10px; border:1px solid var(--linea); border-radius:999px; font-size:var(--t-sm); }
    .chip.ok { border-color:var(--ok, #2e7d32); } .chip.mal { border-color:var(--critico); color:var(--critico); }
    .vacio { padding:14px; border:1px solid var(--linea); border-radius:var(--radio); background:var(--panel); }
    .sitio { margin-bottom:18px; } .sitio h2 { font-size:var(--t-lg, 1.1rem); margin:0 0 8px; }
    .disp { border:1px solid var(--linea); border-radius:var(--radio); background:var(--panel); padding:12px; margin-bottom:8px; }
    .disp.revocado { opacity:.7; }
    .disp header { display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; }
    .id { display:flex; flex-direction:column; } .id code { color:var(--tinta-3); }
    .estado { padding:2px 10px; border-radius:999px; border:1px solid var(--linea); font-size:var(--t-sm); }
    .estado[data-conexion='EN_LINEA'] { border-color:var(--ok, #2e7d32); color:var(--ok, #2e7d32); }
    .estado[data-conexion='SIN_SENAL'] { border-color:var(--critico); color:var(--critico); }
    dl { display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:6px 12px; margin:10px 0; }
    dt { color:var(--tinta-3); font-size:var(--t-xs); } dd { margin:0; }
    .canales { list-style:none; margin:0 0 8px; padding:0; font-size:var(--t-sm); display:flex; flex-direction:column; gap:2px; }
    .acciones { display:flex; gap:8px; flex-wrap:wrap; }
    .campo { display:flex; flex-direction:column; gap:4px; margin-bottom:10px; border:0; padding:0; }
    .campo input, .check input[type='text'] { font:inherit; padding:6px 8px; border:1px solid var(--linea); border-radius:var(--radio); background:var(--panel-alto); color:var(--tinta); }
    .chips { display:flex; gap:6px; flex-wrap:wrap; margin-bottom:6px; }
    .chip-btn { font:inherit; padding:4px 12px; border:1px solid var(--linea); border-radius:999px; background:var(--panel-alto); color:var(--tinta); cursor:pointer; }
    .chip-btn.sel { background:var(--acento, #1a6f8a); color:#fff; border-color:transparent; }
    .check { display:flex; gap:8px; align-items:flex-start; margin:10px 0; }
  `,
})
export class DispositivosPage {
  private readonly puerto = inject(DispositivosPort);
  private readonly sesion = inject(SesionStore);
  private readonly avisos = inject(AvisosService);

  protected readonly intervalos = INTERVALOS_RAPIDOS;
  protected readonly lista = signal<DispositivoDto[]>([]);
  protected readonly cargando = signal(true);
  protected readonly guardando = signal(false);
  protected readonly puedeGestionar = computed(() => this.sesion.tiene('DISPOSITIVOS_GESTIONAR'));
  protected readonly puedeConfigurar = computed(() => this.sesion.tiene('DISPOSITIVOS_GESTIONAR') || this.sesion.tiene('DISPOSITIVOS_CONFIGURAR'));
  /** Reloj para recalcular «en línea» sin recargar. */
  private readonly ahora = signal(Date.now());

  protected readonly asistente = signal(false);
  protected readonly inicioAsistente = signal<DispositivoConClaveDto | null>(null);
  protected readonly confirmar = signal<{ tipo: 'rotar' | 'revocar'; d: DispositivoDto } | null>(null);
  protected readonly editando = signal<DispositivoDto | null>(null);
  protected readonly cfg = signal<ConfigDispositivoInput>({ intervaloS: 30, enPausa: false, alturaSensorM: 5, ajusteM: 0, muestras: 5 });
  protected readonly errorCfg = signal('');

  protected readonly grupos = computed(() => {
    const m = new Map<string, { embalseId: string; nombre: string; dispositivos: DispositivoDto[] }>();
    for (const d of this.lista()) {
      const g = m.get(d.embalseId) ?? { embalseId: d.embalseId, nombre: d.embalseNombre, dispositivos: [] };
      g.dispositivos.push(d);
      m.set(d.embalseId, g);
    }
    return [...m.values()];
  });

  protected readonly cuenta = computed(() => {
    const c: Record<Conexion, number> = { EN_LINEA: 0, EN_PAUSA: 0, SIN_SENAL: 0, NUNCA: 0, REVOCADO: 0 };
    for (const d of this.lista()) c[conexionDe(d, this.ahora())]++;
    return c;
  });

  constructor() {
    void this.recargar();
    // Estado en vivo: vuelve a consultar cada 10 s mientras la pantalla está abierta.
    const id = setInterval(() => { this.ahora.set(Date.now()); void this.recargar(); }, 10_000);
    inject(DestroyRef).onDestroy(() => clearInterval(id));
  }

  protected conexion(d: DispositivoDto) { return conexionDe(d, this.ahora()); }
  protected etiquetaConexion(d: DispositivoDto) { return ETIQUETA_CONEXION[this.conexion(d)]; }
  protected tieneNivel(d: DispositivoDto) { return d.canales.some((c) => c.tipo === 'NIVEL'); }
  protected num(v: string) { return v.trim() === '' ? NaN : Number(v.replace(',', '.')); }

  protected duracion(s: number): string {
    if (s < 60) return `${s} s`;
    if (s < 3600) return `${Math.round(s / 60)} min`;
    return `${Math.round(s / 3600)} h`;
  }

  protected async recargar() {
    try {
      this.lista.set(await this.puerto.listar());
    } catch (e) {
      if (this.cargando()) this.avisos.error(e);
    } finally {
      this.cargando.set(false);
    }
  }

  protected abrirAsistente(inicio: DispositivoConClaveDto | null) {
    this.inicioAsistente.set(inicio);
    this.asistente.set(true);
  }

  protected abrirAjustes(d: DispositivoDto) {
    this.cfg.set({ ...d.configuracion });
    this.errorCfg.set('');
    this.editando.set(d);
  }

  protected poner<K extends keyof ConfigDispositivoInput>(k: K, v: ConfigDispositivoInput[K]) {
    this.cfg.update((c) => ({ ...c, [k]: v }));
  }

  protected async guardarAjustes() {
    const d = this.editando();
    if (!d) return;
    const r = ConfigDispositivoSchema.safeParse(this.cfg());
    if (!r.success) {
      this.errorCfg.set(`${r.error.issues[0].message}. Corrija el valor y vuelva a guardar.`);
      return;
    }
    this.guardando.set(true);
    try {
      await this.puerto.configurar(d.id, r.data);
      this.avisos.exito(`Ajustes de ${d.codigo} guardados. El equipo los aplicará en su próxima consulta.`);
      this.editando.set(null);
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
        const nuevo = await this.puerto.rotarClave(c.d.id);
        this.confirmar.set(null);
        this.abrirAsistente(nuevo);
      } else {
        await this.puerto.revocar(c.d.id);
        this.avisos.exito(`Dispositivo ${c.d.codigo} revocado.`);
        this.confirmar.set(null);
      }
      await this.recargar();
    } catch (e) {
      this.avisos.error(e);
    } finally {
      this.guardando.set(false);
    }
  }
}
