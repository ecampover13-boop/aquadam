/**
 * Ambiente con backend real (ng serve --configuration development / build production).
 * La URL de la API es relativa: el proxy de desarrollo y nginx en producción la enrutan.
 */
export const environment = {
  nombre: 'api' as const,
  adaptadores: 'http' as 'http' | 'mock',
  apiUrl: '/api/v1',
  tiempoRealUrl: '/tiempo-real',
  version: '2.1.0',
};
