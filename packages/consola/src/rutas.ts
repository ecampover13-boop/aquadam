import { inject } from '@angular/core';
import type { Routes } from '@angular/router';
import type { Permiso } from '@aquadam/contracts';
import { exigirPermiso } from './core/guards';
import { SesionStore } from './core/sesion.store';

/** Página de inicio según rol: el operador no tiene tablero, entra a compuertas. */
export const inicioSegunRol = () => (inject(SesionStore).tiene('TABLERO_VER') ? 'tablero' : 'compuertas');

/**
 * Vistas de la consola (ADR-09). Cada marco (escritorio en la web, Ionic en el móvil) las monta como
 * hijas de su propio layout, protegido con `exigirSesion`. Cada sección se carga bajo demanda y exige su permiso.
 * Los permisos de ruta solo ordenan la navegación: la API vuelve a verificar cada operación.
 */
export const rutasConsola: Routes = [
  { path: '', pathMatch: 'full', redirectTo: inicioSegunRol },
  { path: 'tablero', canActivate: [exigirPermiso('TABLERO_VER')], loadComponent: () => import('./features/tablero/tablero.page').then((m) => m.TableroPage), title: 'Tablero · AquaDam' },
  { path: 'mapa', canActivate: [exigirPermiso('LECTURAS_VER')], loadComponent: () => import('./features/mapa/mapa.page').then((m) => m.MapaPage), title: 'Mapa de sitios · AquaDam' },
  { path: 'embalses', canActivate: [exigirPermiso('LECTURAS_VER')], loadComponent: () => import('./features/embalses/embalses.page').then((m) => m.EmbalsesPage), title: 'Embalses · AquaDam' },
  { path: 'embalses/:id', canActivate: [exigirPermiso('LECTURAS_VER')], loadComponent: () => import('./features/embalses/embalses.page').then((m) => m.EmbalsesPage), title: 'Embalses · AquaDam' },
  { path: 'dispositivos', canActivate: [exigirPermiso('LECTURAS_VER')], loadComponent: () => import('./features/dispositivos/dispositivos.page').then((m) => m.DispositivosPage), title: 'Dispositivos · AquaDam' },
  { path: 'compuertas', canActivate: [exigirPermiso('LECTURAS_VER')], loadComponent: () => import('./features/compuertas/compuertas.page').then((m) => m.CompuertasPage), title: 'Compuertas · AquaDam' },
  { path: 'maniobras', canActivate: [exigirPermiso('TABLERO_VER')], loadComponent: () => import('./features/maniobras/maniobras.page').then((m) => m.ManiobrasPage), title: 'Maniobras · AquaDam' },
  { path: 'simulacion', canActivate: [exigirPermiso('MANIOBRA_SIMULAR')], loadComponent: () => import('./features/simulacion/simulacion.page').then((m) => m.SimulacionPage), title: 'Simulación · AquaDam' },
  { path: 'alertas', canActivate: [exigirPermiso('ALERTA_VER')], loadComponent: () => import('./features/alertas/alertas.page').then((m) => m.AlertasPage), title: 'Alertas · AquaDam' },
  { path: 'indicadores', canActivate: [exigirPermiso('INDICADORES_VER')], loadComponent: () => import('./features/indicadores/indicadores.page').then((m) => m.IndicadoresPage), title: 'Indicadores · AquaDam' },
  { path: 'usuarios', canActivate: [exigirPermiso('USUARIOS_GESTIONAR')], loadComponent: () => import('./features/usuarios/usuarios.page').then((m) => m.UsuariosPage), title: 'Usuarios · AquaDam' },
  { path: 'seguridad', canActivate: [exigirPermiso('TABLERO_VER')], loadComponent: () => import('./features/seguridad/seguridad.page').then((m) => m.SeguridadPage), title: 'Seguridad · AquaDam' },
  { path: 'auditoria', canActivate: [exigirPermiso('AUDITORIA_VER')], loadComponent: () => import('./features/auditoria/auditoria.page').then((m) => m.AuditoriaPage), title: 'Auditoría · AquaDam' },
  { path: 'sin-permiso', loadComponent: () => import('./features/sin-permiso.page').then((m) => m.SinPermisoPage), title: 'Sin permiso · AquaDam' },
];

/** Portal público y acceso: los dos marcos los montan fuera del layout de la consola. */
export const rutasPublicas: Routes = [
  { path: '', loadComponent: () => import('./features/publico/publico.page').then((m) => m.PublicoPage), title: 'Estado de los embalses · AquaDam' },
  { path: 'acceso', loadComponent: () => import('./features/acceso/login.page').then((m) => m.LoginPage), title: 'Acceso · AquaDam' },
];

/**
 * Menú de la consola: lo filtran por permisos el marco de escritorio y el móvil (ion-menu).
 * Solo ordena la navegación; la API vuelve a verificar cada operación.
 */
export interface EntradaMenu {
  ruta: string;
  texto: string;
  icono: string;
  permiso: Permiso;
  req: string;
}

export const MENU_CONSOLA: readonly EntradaMenu[] = [
  { ruta: '/consola/tablero', texto: 'Tablero', icono: 'tablero', permiso: 'TABLERO_VER', req: 'RF-12' },
  { ruta: '/consola/mapa', texto: 'Mapa de sitios', icono: 'mapa', permiso: 'LECTURAS_VER', req: 'RF-11 RF-12' },
  { ruta: '/consola/embalses', texto: 'Embalses y sensores', icono: 'presa', permiso: 'LECTURAS_VER', req: 'RF-11' },
  { ruta: '/consola/dispositivos', texto: 'Dispositivos de campo', icono: 'sensor', permiso: 'LECTURAS_VER', req: 'RF-15' },
  { ruta: '/consola/compuertas', texto: 'Compuertas', icono: 'compuerta', permiso: 'LECTURAS_VER', req: 'RF-06' },
  { ruta: '/consola/maniobras', texto: 'Maniobras', icono: 'maniobra', permiso: 'TABLERO_VER', req: 'RF-06 RF-11' },
  { ruta: '/consola/simulacion', texto: 'Simulación de caudales', icono: 'ola', permiso: 'MANIOBRA_SIMULAR', req: 'RF-04' },
  { ruta: '/consola/alertas', texto: 'Alertas y evacuación', icono: 'alerta', permiso: 'ALERTA_VER', req: 'RF-13' },
  { ruta: '/consola/indicadores', texto: 'Indicadores', icono: 'indicadores', permiso: 'INDICADORES_VER', req: 'RF-12' },
  { ruta: '/consola/usuarios', texto: 'Usuarios', icono: 'usuarios', permiso: 'USUARIOS_GESTIONAR', req: 'RF-03' },
  { ruta: '/consola/seguridad', texto: 'Seguridad de la cuenta', icono: 'usuarios', permiso: 'TABLERO_VER', req: 'RFC-001' },
  { ruta: '/consola/auditoria', texto: 'Auditoría', icono: 'auditoria', permiso: 'AUDITORIA_VER', req: 'RF-10' },
];
