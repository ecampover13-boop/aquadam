import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { RegistrarDispositivoSchema, TIPOS_SENSOR, type CanalDispositivoInput, type DispositivoConClaveDto, type DispositivoDto, type TipoDispositivo, type TipoSensor } from '@aquadam/contracts';
import { CONFIG_CONSOLA } from '../../core/config';
import { DispositivosPort } from '../../core/ports';
import { AvisosService } from '../../core/avisos.service';
import { ConsolaStore } from '../../application/consola.store';
import { DialogoComponent } from '../../shared/ui/dialogo.component';
import { EtiquetaPipe, HaceCuantoPipe } from '../../shared/formato';
import { generarSketch, guiaCableado } from './firmware-esp32';

interface CanalEdit { codigo: string; tipo: TipoSensor; unidad: string; rangoMin: string; rangoMax: string; saltoMaximo: string }
interface Plantilla { clave: string; titulo: string; detalle: string; tipo: TipoDispositivo; sufijo: string; canales: Omit<CanalEdit, 'codigo'>[] }

const NIVEL = { tipo: 'NIVEL', unidad: 'm', rangoMin: '0', rangoMax: '500', saltoMaximo: '5' } as const;
const LLUVIA = { tipo: 'PRECIPITACION', unidad: 'mm/h', rangoMin: '0', rangoMax: '300', saltoMaximo: '100' } as const;
const CAUDAL = { tipo: 'CAUDAL', unidad: 'L/min', rangoMin: '0', rangoMax: '60', saltoMaximo: '30' } as const;

/** Plantillas: cada una sabe qué canales crear; el programa del ESP32 se genera para esos canales. */
const PLANTILLAS: Plantilla[] = [
  { clave: 'nivel', titulo: 'Nivel de agua', detalle: 'ESP32 + sensor ultrasónico HC-SR04. Mide qué tan lejos está el agua.', tipo: 'SENSOR', sufijo: 'NIV', canales: [NIVEL] },
  { clave: 'lluvia', titulo: 'Lluvia', detalle: 'ESP32 + pluviómetro de cubeta (contacto que se cierra con cada vuelco).', tipo: 'SENSOR', sufijo: 'LLU', canales: [LLUVIA] },
  { clave: 'caudal', titulo: 'Caudal', detalle: 'ESP32 + caudalímetro YF-S201 (pulsos por litro).', tipo: 'SENSOR', sufijo: 'CAU', canales: [CAUDAL] },
  { clave: 'estacion', titulo: 'Estación completa', detalle: 'Un solo ESP32 con nivel y lluvia.', tipo: 'ESTACION', sufijo: 'EST', canales: [NIVEL, LLUVIA] },
  { clave: 'otro', titulo: 'Otro equipo', detalle: 'Otro sensor o microcontrolador. Define los canales a mano y firma con el protocolo de docs/dispositivos.md.', tipo: 'GENERICO', sufijo: 'DIS', canales: [NIVEL] },
];

const ABREV: Record<TipoSensor, string> = { NIVEL: 'NIV', CAUDAL: 'CAU', PRECIPITACION: 'LLU', PIEZOMETRO: 'PZM', SISMICO: 'SIS' };

/**
 * Asistente «Conectar un equipo» (RF-15). Cuatro pasos: 1 qué equipo → 2 datos → 3 conectar (clave + programa listo para
 * el ESP32) → 4 esperar la primera señal en vivo. También se abre directo en el paso 3 al regenerar la clave de un equipo.
 */
@Component({
  selector: 'aq-asistente-esp32',
  standalone: true,
  imports: [DialogoComponent, EtiquetaPipe, HaceCuantoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aq-dialogo [titulo]="titulo()" [abierto]="abierto()" (cerrado)="cerrar()">
      <ol class="pasos" aria-label="Progreso">
        @for (n of [1, 2, 3, 4]; track n) {
          <li [class.activo]="paso() === n" [class.hecho]="paso() > n" [attr.aria-current]="paso() === n ? 'step' : null">{{ nombresPaso[n - 1] }}</li>
        }
      </ol>

      @switch (paso()) {
        @case (1) {
          <p class="ayuda">Elija lo que va a conectar. El asistente crea el equipo y le prepara el programa del ESP32 ya configurado.</p>
          <div class="tarjetas">
            @for (p of plantillas; track p.clave) {
              <button type="button" class="tarjeta" [attr.data-plantilla]="p.clave" (click)="elegir(p)">
                <b>{{ p.titulo }}</b><span>{{ p.detalle }}</span>
              </button>
            }
          </div>
        }
        @case (2) {
          <div class="campo"><label for="a-sitio">¿En qué sitio estará?</label>
            <select id="a-sitio" [value]="embalseId()" (change)="embalseId.set($any($event.target).value); sugerir()">
              @for (e of consola.embalses(); track e.embalse.id) { <option [value]="e.embalse.id">{{ e.embalse.nombre }}</option> }
            </select></div>
          <div class="campo"><label for="a-nombre">Nombre para reconocerlo</label>
            <input id="a-nombre" autocomplete="off" placeholder="Nivel aguas arriba" [value]="nombre()" (input)="nombre.set($any($event.target).value)" /></div>
          <div class="campo"><label for="a-codigo">Código del equipo</label>
            <input id="a-codigo" autocomplete="off" [value]="codigo()" (input)="codigo.set($any($event.target).value)" />
            <span class="ayuda">Ya se sugirió uno. Es el identificador con el que el ESP32 se presenta; no se puede repetir.</span></div>

          <p class="ayuda"><b>Se medirá:</b> {{ resumenCanales() }}</p>
          <details class="avanzado">
            <summary>Opciones avanzadas: canales, unidades y rangos</summary>
            @for (c of canales(); track $index) {
              <div class="canal">
                <input aria-label="Código del canal (vacío = automático)" [placeholder]="codigoCanal(c)" [value]="c.codigo" (input)="cambiar($index, 'codigo', $any($event.target).value)" />
                <select aria-label="Tipo de canal" [value]="c.tipo" (change)="cambiar($index, 'tipo', $any($event.target).value)">
                  @for (t of tiposSensor; track t) { <option [value]="t">{{ t | etiqueta }}</option> }
                </select>
                <input aria-label="Unidad" [value]="c.unidad" (input)="cambiar($index, 'unidad', $any($event.target).value)" />
                <input aria-label="Mínimo válido" inputmode="decimal" [value]="c.rangoMin" (input)="cambiar($index, 'rangoMin', $any($event.target).value)" />
                <input aria-label="Máximo válido" inputmode="decimal" [value]="c.rangoMax" (input)="cambiar($index, 'rangoMax', $any($event.target).value)" />
                <input aria-label="Salto máximo entre lecturas" inputmode="decimal" [value]="c.saltoMaximo" (input)="cambiar($index, 'saltoMaximo', $any($event.target).value)" />
                <button class="btn btn-texto" type="button" (click)="quitar($index)" aria-label="Quitar canal">✕</button>
              </div>
            }
            <button class="btn btn-texto" type="button" (click)="agregar()">+ Agregar canal</button>
            <span class="ayuda">Mínimo y máximo: lo que el sensor puede medir de verdad; fuera de eso la lectura se descarta. «Salto»: cambio máximo creíble entre dos lecturas seguidas.</span>
          </details>
          @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        }
        @case (3) {
          @if (entrega(); as e) {
            <section class="bloque">
              <h3>1 · Guarde la clave de «{{ e.dispositivo.codigo }}»</h3>
              <code class="clave" data-testid="clave-dispositivo">{{ e.clave }}</code>
              <p class="ayuda">Se muestra solo ahora y no se puede volver a ver. Ya viene incluida en el programa de abajo; si la pierde, genere otra.</p>
            </section>

            <section class="bloque">
              <h3>2 · Descargue el programa ya configurado</h3>
              <div class="campo"><label for="a-wifi">Nombre de su WiFi</label>
                <input id="a-wifi" autocomplete="off" [value]="wifi()" (input)="wifi.set($any($event.target).value)" />
                <span class="ayuda">El ESP32 solo se conecta a redes de 2,4 GHz. Estos datos quedan únicamente dentro del archivo: no se envían al servidor.</span></div>
              <div class="campo"><label for="a-wifi-clave">Clave del WiFi</label>
                <input id="a-wifi-clave" type="password" autocomplete="off" [value]="wifiClave()" (input)="wifiClave.set($any($event.target).value)" /></div>
              <div class="campo"><label for="a-srv">Dirección del servidor</label>
                <input id="a-srv" autocomplete="off" [value]="servidor()" (input)="servidor.set($any($event.target).value)" />
                @if (esLocal()) { <span class="aviso" role="note">Esta dirección es de su propio equipo: el ESP32 no podrá alcanzarla. Use la dirección pública del servidor (la que muestra «pnpm servidor» o la de AWS).</span> }
              </div>
              <div class="fila">
                <button class="btn btn-primario" type="button" (click)="descargar()" data-testid="descargar-sketch">Descargar {{ e.dispositivo.codigo }}.ino</button>
                <button class="btn" type="button" (click)="copiarPrograma()">Copiar programa</button>
                <button class="btn" type="button" (click)="copiarClave()">Copiar solo la clave</button>
              </div>
            </section>

            <section class="bloque">
              <h3>3 · Conecte los cables</h3>
              @for (g of cableado(); track g.sensor) {
                <p><b>{{ g.sensor }}</b></p>
                <ul>@for (p of g.pasos; track p) { <li>{{ p }}</li> }</ul>
              } @empty { <p class="ayuda">Este equipo no tiene canales que el programa de ejemplo sepa medir; firme sus propias lecturas con el protocolo de docs/dispositivos.md.</p> }
            </section>

            <section class="bloque">
              <h3>4 · Cárguelo en el ESP32</h3>
              <ol class="lista">
                <li>Instale <b>Arduino IDE</b> y, en Herramientas → Placa → Gestor de tarjetas, instale «esp32 by Espressif Systems».</li>
                <li>Abra el archivo descargado, elija la placa <b>ESP32 Dev Module</b> y el puerto USB del ESP32.</li>
                <li>Pulse <b>Subir</b>. Abra el Monitor Serie a <b>115200</b>: verá «WiFi conectado» y «Ajustes v1».</li>
              </ol>
            </section>
          }
        }
        @case (4) {
          @if (conectado(); as d) {
            <div class="exito" role="status" data-testid="equipo-conectado">
              <h3>¡Equipo conectado!</h3>
              <p>«{{ d.nombre }}» habló con el servidor {{ d.ultimaSenal | haceCuanto }}.</p>
              <ul>@for (c of d.canales; track c.sensorId) { <li><b>{{ c.codigo }}</b>: {{ c.ultimoValor === null ? 'esperando la primera lectura…' : c.ultimoValor + ' ' + c.unidad }}</li> }</ul>
              <p class="ayuda">Desde la tarjeta del equipo puede cambiar cada cuánto envía, pausarlo o calibrarlo, sin tocar el ESP32.</p>
            </div>
          } @else {
            <div class="espera" role="status" aria-live="polite" data-testid="esperando">
              <h3>Esperando que «{{ entrega()?.dispositivo?.codigo }}» se conecte…</h3>
              <p class="ayuda">Esta pantalla se actualiza sola cada 3 segundos. Encienda el ESP32 con el programa cargado.</p>
            </div>
            <details class="avanzado" open>
              <summary>¿No aparece? Revise el Monitor Serie</summary>
              <ul>
                <li><b>«SIN CONEXION»</b> o sin «WiFi conectado»: nombre o clave del WiFi mal escritos, o la red es de 5 GHz.</li>
                <li><b>«SIN HORA NTP»</b> o <b>HTTP 401</b>: el ESP32 no consiguió la hora de internet (la firma lleva la hora) o la clave no coincide con la mostrada.</li>
                <li><b>HTTP 403</b>: el equipo fue revocado, o intenta enviar un canal que no es suyo.</li>
                <li><b>Código negativo (-1, -11…)</b>: no alcanza el servidor; revise la dirección y que el servidor esté encendido.</li>
              </ul>
            </details>
          }
        }
      }

      <ng-container ngProjectAs="[pie]">
        @switch (paso()) {
          @case (2) {
            <button class="btn" type="button" (click)="paso.set(1)">Atrás</button>
            <button class="btn btn-primario" type="button" [disabled]="guardando()" (click)="crear()" data-testid="crear-equipo">Crear equipo y continuar</button>
          }
          @case (3) {
            <button class="btn btn-primario" type="button" (click)="paso.set(4)" data-testid="ya-lo-cargue">Ya lo cargué, esperar conexión</button>
          }
          @case (4) {
            @if (!conectado()) { <button class="btn" type="button" (click)="paso.set(3)">Volver al programa</button> }
            <button class="btn btn-primario" type="button" (click)="cerrar()">{{ conectado() ? 'Listo' : 'Cerrar y seguir luego' }}</button>
          }
          @default { <button class="btn" type="button" (click)="cerrar()">Cancelar</button> }
        }
      </ng-container>
    </aq-dialogo>
  `,
  styles: `
    .pasos { display:flex; gap:6px; list-style:none; margin:0 0 14px; padding:0; font-size:var(--t-xs); flex-wrap:wrap; }
    .pasos li { padding:4px 10px; border:1px solid var(--linea); border-radius:999px; color:var(--tinta-3); }
    .pasos li.activo { background:var(--acento, #1a6f8a); color:#fff; border-color:transparent; }
    .pasos li.hecho { color:var(--tinta); }
    .ayuda { color:var(--tinta-3); font-size:var(--t-sm); margin:4px 0 0; }
    .aviso { color:var(--alerta, #b26a00); font-size:var(--t-sm); }
    .error { color:var(--critico); }
    .tarjetas { display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:8px; margin-top:10px; }
    .tarjeta { text-align:left; display:flex; flex-direction:column; gap:4px; padding:12px; border:1px solid var(--linea); border-radius:var(--radio); background:var(--panel-alto); color:var(--tinta); cursor:pointer; font:inherit; }
    .tarjeta:hover, .tarjeta:focus-visible { border-color:var(--acento, #1a6f8a); }
    .tarjeta span { color:var(--tinta-3); font-size:var(--t-sm); }
    .campo { display:flex; flex-direction:column; gap:4px; margin-bottom:10px; }
    input, select { font:inherit; padding:6px 8px; border:1px solid var(--linea); border-radius:var(--radio); background:var(--panel-alto); color:var(--tinta); min-width:0; }
    .avanzado { border:1px solid var(--linea-suave); border-radius:var(--radio); padding:8px; margin-top:8px; }
    .avanzado summary { cursor:pointer; }
    .canal { display:grid; grid-template-columns:1.4fr 1.2fr .8fr .7fr .7fr .7fr auto; gap:4px; margin:6px 0; }
    .bloque { margin-bottom:14px; } .bloque h3 { margin:0 0 6px; font-size:var(--t-md, 1rem); }
    .clave { display:block; padding:10px; border:1px solid var(--linea); border-radius:var(--radio); background:var(--panel-alto); overflow-wrap:anywhere; user-select:all; }
    .fila { display:flex; gap:8px; flex-wrap:wrap; }
    .lista, ul { margin:4px 0; padding-left:20px; }
    .exito { border:1px solid var(--ok, #2e7d32); border-radius:var(--radio); padding:12px; }
    .espera { padding:12px; border:1px dashed var(--linea); border-radius:var(--radio); }
    @media (max-width: 600px) { .canal { grid-template-columns:1fr 1fr 1fr; } .canal input:first-child { grid-column:1 / -1; } }
  `,
})
export class AsistenteEsp32Component {
  protected readonly consola = inject(ConsolaStore);
  private readonly puerto = inject(DispositivosPort);
  private readonly avisos = inject(AvisosService);
  private readonly config = inject(CONFIG_CONSOLA);

  /** Abierto desde fuera. `inicio` = equipo ya existente con clave nueva (salta directo al paso 3). */
  readonly abierto = input(false);
  readonly inicio = input<DispositivoConClaveDto | null>(null);
  readonly cerradoAsistente = output<void>();
  readonly cambio = output<void>();

  protected readonly plantillas = PLANTILLAS;
  protected readonly tiposSensor = TIPOS_SENSOR;
  protected readonly nombresPaso = ['Equipo', 'Datos', 'Conectar', 'Comprobar'];

  protected readonly paso = signal(1);
  protected readonly plantilla = signal<Plantilla>(PLANTILLAS[0]);
  protected readonly embalseId = signal('');
  protected readonly nombre = signal('');
  protected readonly codigo = signal('');
  protected readonly canales = signal<CanalEdit[]>([]);
  protected readonly error = signal('');
  protected readonly guardando = signal(false);
  protected readonly entrega = signal<DispositivoConClaveDto | null>(null);
  protected readonly conectado = signal<DispositivoDto | null>(null);
  protected readonly wifi = signal('');
  protected readonly wifiClave = signal('');
  protected readonly servidor = signal(this.servidorInicial());

  protected readonly titulo = computed(() => (this.paso() === 1 ? 'Conectar un equipo de campo' : `Conectar «${this.entrega()?.dispositivo?.codigo ?? (this.plantilla().titulo)}»`));
  protected readonly esLocal = computed(() => /\/\/(localhost|127\.|10\.0\.2\.2|192\.168\.|\[::1\])/.test(this.servidor()));
  protected readonly resumenCanales = computed(() => this.canales().map((c) => `${this.codigoCanal(c)} (${c.tipo.toLowerCase()}, ${c.unidad})`).join(' · ') || 'sin canales');
  protected readonly cableado = computed(() => guiaCableado(this.entrega()?.dispositivo.canales ?? []));

  constructor() {
    // Al abrir: reinicia el recorrido, o salta al paso 3 si llega un equipo con clave nueva.
    effect(() => {
      if (!this.abierto()) return;
      const ini = this.inicio();
      untracked(() => {
        this.conectado.set(null);
        this.error.set('');
        if (ini) { this.entrega.set(ini); this.paso.set(3); }
        else { this.entrega.set(null); this.paso.set(1); this.nombre.set(''); this.codigo.set(''); }
      });
    });
    // Paso 4: consulta cada 3 s hasta ver la primera señal.
    effect((onCleanup) => {
      if (!this.abierto() || this.paso() !== 4 || this.conectado()) return;
      const id = setInterval(() => void this.comprobar(), 3000);
      void this.comprobar();
      onCleanup(() => clearInterval(id));
    });
  }

  private servidorInicial(): string {
    const api = this.config.apiUrl;
    if (/^https?:\/\//.test(api)) return api.replace(/\/api\/v\d+\/?$/, '').replace(/\/+$/, '');
    return globalThis.location?.origin ?? '';
  }

  protected elegir(p: Plantilla) {
    this.plantilla.set(p);
    this.canales.set(p.canales.map((c) => ({ ...c, codigo: '' })));
    this.embalseId.set(this.consola.embalses().at(0)?.embalse.id ?? '');
    this.sugerir();
    this.nombre.set(p.titulo + (this.sitioNombre() ? ' · ' + this.sitioNombre() : ''));
    this.error.set('');
    this.paso.set(2);
  }

  private sitioNombre() {
    return this.consola.embalses().find((e) => e.embalse.id === this.embalseId())?.embalse.nombre ?? '';
  }

  /** Código sugerido: ESP32-<sitio>-<tipo>-01. */
  protected sugerir() {
    const sitio = this.consola.embalses().find((e) => e.embalse.id === this.embalseId())?.embalse.codigo.replace(/^EMB-/, '') ?? 'SITIO';
    this.codigo.set(`ESP32-${sitio}-${this.plantilla().sufijo}-01`);
  }

  protected codigoCanal(c: CanalEdit): string {
    return c.codigo.trim() || `${this.codigo() || 'DIS'}-${ABREV[c.tipo]}`.replace(/^ESP32-/, '');
  }

  protected cambiar(i: number, campo: keyof CanalEdit, v: string) { this.canales.update((l) => l.map((c, k) => (k === i ? { ...c, [campo]: v } : c))); }
  protected agregar() { this.canales.update((l) => [...l, { codigo: '', ...NIVEL }]); }
  protected quitar(i: number) { this.canales.update((l) => l.filter((_, k) => k !== i)); }

  protected async crear() {
    const num = (v: string) => (v.trim() === '' ? NaN : Number(v.replace(',', '.')));
    const canales = this.canales().map<CanalDispositivoInput>((c) => ({ codigo: this.codigoCanal(c), tipo: c.tipo, unidad: c.unidad, rangoMin: num(c.rangoMin), rangoMax: num(c.rangoMax), saltoMaximo: num(c.saltoMaximo) }));
    const r = RegistrarDispositivoSchema.safeParse({ codigo: this.codigo(), nombre: this.nombre(), tipo: this.plantilla().tipo, embalseId: this.embalseId(), canales });
    if (!r.success) {
      const i = r.error.issues[0];
      const donde = i.path[0] === 'canales' ? `el canal ${Number(i.path[1]) + 1}` : ({ codigo: 'el código', nombre: 'el nombre', embalseId: 'el sitio' } as Record<string, string>)[String(i.path[0])] ?? String(i.path[0]);
      this.error.set(`Revise ${donde}: ${i.message}.`);
      return;
    }
    this.error.set('');
    this.guardando.set(true);
    try {
      this.entrega.set(await this.puerto.registrar(r.data));
      this.cambio.emit();
      this.paso.set(3);
    } catch (e) {
      this.avisos.error(e);
    } finally {
      this.guardando.set(false);
    }
  }

  private programa(): string {
    const e = this.entrega()!;
    return generarSketch({
      servidor: this.servidor(), codigo: e.dispositivo.codigo, clave: e.clave, wifi: this.wifi() || 'su-red-wifi', wifiClave: this.wifiClave() || 'su-clave-wifi',
      canales: e.dispositivo.canales.map((c) => ({ codigo: c.codigo, tipo: c.tipo })),
    });
  }

  protected descargar() {
    const e = this.entrega();
    if (!e) return;
    const url = URL.createObjectURL(new Blob([this.programa()], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = `${e.dispositivo.codigo}.ino`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    this.avisos.exito('Programa descargado. Ábralo con Arduino IDE.');
  }

  protected async copiarPrograma() { await this.copiar(this.programa(), 'Programa copiado: péguelo en un sketch vacío de Arduino IDE.'); }
  protected async copiarClave() { await this.copiar(this.entrega()?.clave ?? '', 'Clave copiada.'); }

  private async copiar(texto: string, ok: string) {
    try { await navigator.clipboard.writeText(texto); this.avisos.exito(ok); }
    catch { this.avisos.info('No se pudo copiar automáticamente: use «Descargar».'); }
  }

  private async comprobar() {
    const id = this.entrega()?.dispositivo.id;
    if (!id) return;
    try {
      const d = (await this.puerto.listar()).find((x) => x.id === id);
      if (d?.ultimaSenal) { this.conectado.set(d); this.cambio.emit(); }
    } catch { /* se reintenta en el siguiente ciclo */ }
  }

  protected cerrar() { this.cerradoAsistente.emit(); }
}
