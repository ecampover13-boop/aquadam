/**
 * Ambiente de DEMOSTRACIÓN y pruebas e2e: la web corre sin backend.
 * Los puertos se conectan a adaptadores en memoria que usan EL MISMO dominio del backend
 * (apps/api/src/modules/<x>/domain): las reglas RN-02, RN-06, etc. se comportan igual.
 */
export const environment = {
  nombre: 'mock' as const,
  adaptadores: 'mock' as 'http' | 'mock',
  apiUrl: '/api/v1',
  tiempoRealUrl: '/tiempo-real',
  version: '2.1.0-mock',
};
