import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { IconoComponent } from './icono.component';
import { ETIQUETAS } from '../formato';

export type Severidad = 'normal' | 'info' | 'advertencia' | 'serio' | 'critico' | 'ok';

/** Severidad visual de cada estado del sistema. Lo normal NO lleva color (ISA-101). */
export const SEVERIDAD: Record<string, Severidad> = {
  VERDE: 'normal', AMARILLO: 'advertencia', NARANJA: 'serio', ROJO: 'critico',
  SOLICITADA: 'info', SIMULADA: 'info', AUTORIZADA: 'info', EN_EJECUCION: 'advertencia',
  EJECUTADA: 'ok', REQUIERE_MANUAL: 'critico', CONFIRMADA_MANUAL: 'ok', RECHAZADA: 'normal', CANCELADA: 'normal',
  OPERATIVA: 'normal', EN_MANIOBRA: 'advertencia', FUERA_SERVICIO: 'serio',
  OK: 'normal', DEGRADADO: 'advertencia', FALLA: 'critico', MANTENIMIENTO: 'serio',
  EMITIDA: 'serio', CONFIRMADA: 'ok', CERRADA: 'normal',
  ACTIVO: 'normal', REVOCADO: 'serio', BLOQUEADO: 'serio', SUSPENDIDO: 'critico',
  DENEGADO: 'serio', ERROR: 'critico', VALIDA: 'normal', SOSPECHOSA: 'advertencia', DESCARTADA: 'serio',
  ALTO: 'critico', MEDIO: 'serio', BAJO: 'normal',
};

/**
 * Indicador de estado: SIEMPRE forma + texto + color (el color nunca va solo, por accesibilidad
 * y para que se lea en impresión o con daltonismo).
 */
@Component({
  selector: 'aq-estado',
  standalone: true,
  imports: [IconoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="estado" [class]="'estado s-' + sev()" [attr.data-estado]="valor()">
    <aq-icono [nombre]="icono()" [tam]="14" />{{ texto() }}</span>`,
  styles: `
    .estado { display:inline-flex; align-items:center; gap:5px; font:600 var(--t-xs)/1.2 var(--fuente-datos);
      padding:3px 8px 3px 6px; border-radius:3px; border:1px solid var(--linea); color:var(--tinta-2); white-space:nowrap; }
    .s-info { color: var(--accion); border-color: var(--accion); }
    .s-ok { color: var(--tinta); border-color: var(--normal-ok); }
    .s-ok aq-icono { color: var(--normal-ok); }
    .s-advertencia { background: var(--advertencia); border-color: var(--advertencia); color: var(--tinta-sobre-advertencia); }
    .s-serio { background: var(--serio); border-color: var(--serio); color: #1a0d05; }
    .s-critico { background: var(--critico); border-color: var(--critico); color: #fff; }
  `,
})
export class EstadoComponent {
  readonly valor = input.required<string>();
  readonly etiqueta = input<string | null>(null);
  protected readonly sev = computed(() => SEVERIDAD[this.valor()] ?? 'normal');
  protected readonly texto = computed(() => this.etiqueta() ?? ETIQUETAS[this.valor()] ?? this.valor());
  protected readonly icono = computed(() => {
    const s = this.sev();
    return s === 'info' ? 'flecha' : s === 'normal' ? 'normal' : s;
  });
}
