/**
 * RNF-06: límite de peticiones por minuto y por IP (anti-abuso).
 * Por defecto vale 300/min (global), 120/min en el semáforo público y 600/min en la ingesta.
 * RATE_LIMIT_POR_MIN escala TODOS esos límites por igual (valor/300) para poder medir carga desde una sola IP.
 * El login (10 intentos/min, fuerza bruta) NO usa este factor: nunca se relaja.
 */
export const LIMITE_BASE_POR_MIN = 300;

export function limiteGlobalPorMin(valor: string | undefined = process.env.RATE_LIMIT_POR_MIN): number {
  const n = Math.trunc(Number(valor));
  return Number.isFinite(n) && n >= 1 ? n : LIMITE_BASE_POR_MIN;
}

/** Escala un límite por ruta según el límite global configurado. Con el valor por defecto devuelve `base`. */
export function limitePorRuta(base: number, valor: string | undefined = process.env.RATE_LIMIT_POR_MIN): number {
  return Math.max(1, Math.round((base * limiteGlobalPorMin(valor)) / LIMITE_BASE_POR_MIN));
}
