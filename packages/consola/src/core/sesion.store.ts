import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { Permiso, SesionDto, UsuarioActualDto } from '@aquadam/contracts';
import { AuthPort, TiempoRealPort } from './ports';

/**
 * Estado de sesión (RF-01).
 *  - El access token vive SOLO en memoria (signal): no en localStorage, inaccesible tras recargar → se renueva
 *    con el refresh token de la cookie httpOnly.
 *  - Se programa la renovación 60 s antes de que expire.
 *  - Los permisos sirven para MOSTRAR u OCULTAR opciones; la autorización real la decide el backend (14.6).
 */
@Injectable({ providedIn: 'root' })
export class SesionStore {
  private readonly auth = inject(AuthPort);
  private readonly tiempoReal = inject(TiempoRealPort);
  private readonly router = inject(Router);

  private readonly _token = signal<string | null>(null);
  private readonly _usuario = signal<UsuarioActualDto | null>(null);
  private temporizador: ReturnType<typeof setTimeout> | null = null;

  readonly token = this._token.asReadonly();
  readonly usuario = this._usuario.asReadonly();
  readonly autenticado = computed(() => this._usuario() !== null);
  readonly permisos = computed(() => new Set<Permiso>(this._usuario()?.permisos ?? []));

  tiene(...permisos: Permiso[]): boolean {
    const p = this.permisos();
    return permisos.every((x) => p.has(x));
  }

  async iniciar(email: string, password: string): Promise<void> {
    this.aplicar(await this.auth.login(email, password));
  }

  /** Se llama al arrancar la app: si hay cookie de refresh válida, recupera la sesión sin pedir contraseña. */
  async restaurar(): Promise<boolean> {
    try {
      this.aplicar(await this.auth.refrescar());
      return true;
    } catch {
      return false;
    }
  }

  async cerrar(motivo: 'usuario' | 'expirada' = 'usuario'): Promise<void> {
    try {
      if (motivo === 'usuario' && this._token()) await this.auth.logout();
    } finally {
      this.limpiar();
      await this.router.navigate(['/acceso'], { queryParams: motivo === 'expirada' ? { motivo } : {} });
    }
  }

  limpiar(): void {
    if (this.temporizador) clearTimeout(this.temporizador);
    this.tiempoReal.desconectar();
    this._token.set(null);
    this._usuario.set(null);
  }

  private aplicar(s: SesionDto): void {
    this._token.set(s.accessToken);
    this._usuario.set(s.usuario);
    this.tiempoReal.conectar(s.accessToken);
    if (this.temporizador) clearTimeout(this.temporizador);
    const ms = Math.max(5_000, new Date(s.expiraEn).getTime() - Date.now() - 60_000);
    this.temporizador = setTimeout(() => {
      // Si renovar la sesión falla, se cierra como expirada (antes la promesa rechazada quedaba sin atender).
      this.restaurar()
        .then((ok) => {
          if (!ok) void this.cerrar('expirada');
        })
        .catch(() => void this.cerrar('expirada'));
    }, ms);
  }
}
