import type { ConfigConsola } from '@aquadam/consola';

/**
 * Ambiente de DEMOSTRACIÓN y pruebas (`pnpm mobile:dev`): la app corre sin backend ni teléfono.
 * La consola usa el MISMO modo demo que la web (dominio y casos de uso reales de la API, ADR-06),
 * con los mismos usuarios ficticios; los puertos del teléfono son simulados.
 */
export const environment: ConfigConsola & { nombre: 'api' | 'mock' } = {
  nombre: 'mock',
  adaptadores: 'mock',
  apiUrl: '/api/v1',
  tiempoRealUrl: '/tiempo-real',
  version: '2.1.0-mock',
};
