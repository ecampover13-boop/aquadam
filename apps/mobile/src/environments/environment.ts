import type { ConfigConsola } from '@aquadam/consola';

/**
 * Ambiente con backend real (`pnpm --filter @aquadam/mobile dev:api` o build de producción).
 * En el navegador las URL son relativas y las enruta proxy.conf.json; en el teléfono se fijará
 * la URL pública de la API al empaquetar Android (M2).
 */
export const environment: ConfigConsola & { nombre: 'api' | 'mock' } = {
  nombre: 'api',
  adaptadores: 'http',
  apiUrl: '/api/v1',
  tiempoRealUrl: '/tiempo-real',
  version: '2.1.0',
};
