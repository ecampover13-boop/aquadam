import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { MfaEnrolamientoDto, MfaEstadoDto } from '@aquadam/contracts';
import { MfaPort } from '../../core/ports';
import { AvisosService } from '../../core/avisos.service';
import { PanelComponent } from '../../shared/ui/panel.component';
import { fechaHora } from '../../shared/formato';

/**
 * Seguridad de la cuenta (RFC-001): activar la verificación en dos pasos (TOTP) y verificarla.
 * Es obligatoria para solicitar, autorizar y ejecutar maniobras y para declarar emergencias.
 * La consola no calcula ni valida códigos: solo los envía; la API decide.
 */
@Component({
  selector: 'aq-seguridad',
  standalone: true,
  imports: [FormsModule, PanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Seguridad de la cuenta</h1>
    <aq-panel titulo="Verificación en dos pasos" subtitulo="Aplicación autenticadora (TOTP)" req="RFC-001">
      @if (estado(); as e) {
        @if (e.activo) {
          <p>Estado: <strong>activa</strong>. Códigos de recuperación disponibles: {{ e.codigosRecuperacionRestantes }}.</p>
          @if (e.verificadoHasta) { <p>Verificada hasta {{ hasta(e.verificadoHasta) }}. Las operaciones críticas están habilitadas.</p> }
          @else { <p>Para solicitar, autorizar o ejecutar maniobras y declarar emergencias ingrese un código reciente.</p> }
          <div class="campo"><label for="m-v">Código de 6 dígitos o de recuperación</label>
            <input id="m-v" [(ngModel)]="codigo" autocomplete="one-time-code" inputmode="numeric" /></div>
          <button class="btn btn-primario" type="button" (click)="verificar()">Verificar</button>
        } @else if (enrolamiento(); as r) {
          <p>1. En su aplicación autenticadora agregue una cuenta con esta clave (o con el enlace otpauth):</p>
          <p><code data-testid="mfa-secreto">{{ r.secreto }}</code></p>
          <p class="ayuda">{{ r.uriOtpauth }}</p>
          <p>2. Guarde estos códigos de recuperación. Se muestran <strong>una sola vez</strong> y cada uno sirve una vez:</p>
          <pre>{{ r.codigosRecuperacion.join('   ') }}</pre>
          <div class="campo"><label for="m-c">3. Ingrese el código de 6 dígitos para confirmar</label>
            <input id="m-c" [(ngModel)]="codigo" autocomplete="one-time-code" inputmode="numeric" /></div>
          <button class="btn btn-primario" type="button" (click)="confirmar()">Activar</button>
        } @else {
          <p>Su cuenta <strong>no tiene</strong> verificación en dos pasos. Sin ella no podrá operar compuertas ni declarar emergencias.</p>
          <button class="btn btn-primario" type="button" (click)="enrolar()">Activar verificación en dos pasos</button>
        }
      }
    </aq-panel>
  `,
})
export class SeguridadPage {
  private readonly mfa = inject(MfaPort);
  private readonly avisos = inject(AvisosService);
  readonly estado = signal<MfaEstadoDto | null>(null);
  readonly enrolamiento = signal<MfaEnrolamientoDto | null>(null);
  codigo = '';
  readonly hasta = (iso: string) => fechaHora(iso);

  constructor() {
    void this.cargar();
  }

  private async cargar(): Promise<void> {
    try {
      this.estado.set(await this.mfa.estado());
    } catch (e) {
      this.avisos.error(e);
    }
  }

  async enrolar(): Promise<void> {
    await this.accion(async () => this.enrolamiento.set(await this.mfa.enrolar()));
  }

  async confirmar(): Promise<void> {
    await this.accion(async () => {
      await this.mfa.confirmar(this.codigo);
      this.enrolamiento.set(null);
      this.avisos.exito('Verificación en dos pasos activada.');
    });
  }

  async verificar(): Promise<void> {
    await this.accion(async () => {
      await this.mfa.verificar(this.codigo);
      this.avisos.exito('Verificación correcta: operaciones críticas habilitadas por 10 minutos.');
    });
  }

  private async accion(f: () => Promise<void>): Promise<void> {
    try {
      await f();
      this.codigo = '';
      this.estado.set(await this.mfa.estado());
    } catch (e) {
      this.avisos.error(e);
    }
  }
}
