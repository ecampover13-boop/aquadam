/**
 * Saltos de proxy de confianza (Express `trust proxy`).
 *
 * Sin esto, detrás de nginx y del túnel TODOS los visitantes llegan con la IP del proxy: comparten el mismo
 * límite de peticiones (RNF-06) y la auditoría registra siempre la misma IP.
 *
 * Con N saltos, la IP del cliente es la última de la cadena X-Forwarded-For que NO pertenece a esos N proxies;
 * lo que el cliente escriba a la izquierda en esa cabecera se ignora (no se puede suplantar).
 *   0 = sin proxy (desarrollo local directo). Es el valor por defecto.
 *   2 = nginx + túnel (Cloudflare) → docker compose del servidor.
 */
export const MAX_SALTOS_PROXY = 5;

export function saltosProxyConfianza(valor: string | undefined = process.env.TRUST_PROXY_SALTOS): number {
  const n = Math.trunc(Number(valor));
  return Number.isFinite(n) && n >= 0 && n <= MAX_SALTOS_PROXY ? n : 0;
}

/** Aplica el ajuste a la app Express subyacente de Nest. */
export function configurarProxy(app: { set(clave: string, valor: unknown): unknown }, saltos = saltosProxyConfianza()): void {
  if (saltos > 0) app.set('trust proxy', saltos);
}
