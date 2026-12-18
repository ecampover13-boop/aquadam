/**
 * Cadena de auditoría (RF-10, RNF-03).
 * Cada registro guarda el hash del anterior: alterar o borrar un registro rompe la cadena a partir de ese punto.
 * Este archivo define QUÉ se encadena (canonicalización) y CÓMO se verifica; el algoritmo de hash
 * se inyecta para mantener el dominio libre de dependencias.
 */

export const HASH_GENESIS = '0'.repeat(64);

export interface EntradaAuditoria {
  secuencia: number;
  ts: Date;
  actorId: string | null;
  actorNombre: string;
  actorRol: string;
  accion: string;
  entidad: string;
  entidadId: string | null;
  resultado: 'OK' | 'DENEGADO' | 'ERROR';
  detalle: Record<string, unknown>;
  hashPrevio: string;
  hash: string;
}

/**
 * Orden por unidad de código (el mismo que el sort() por defecto), explícito y estable.
 * No se usa localeCompare: depende del idioma del equipo y cambiaría los hashes de la cadena.
 */
export const porCodigo = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** JSON con claves ordenadas: el mismo contenido produce siempre el mismo texto. */
export function canonico(valor: unknown): string {
  if (valor === null || typeof valor !== 'object') return JSON.stringify(valor ?? null);
  if (valor instanceof Date) return JSON.stringify(valor.toISOString());
  if (Array.isArray(valor)) return `[${valor.map(canonico).join(',')}]`;
  const obj = valor as Record<string, unknown>;
  return `{${Object.keys(obj)
    .sort(porCodigo)
    .filter((k) => obj[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${canonico(obj[k])}`)
    .join(',')}}`;
}

/**
 * Campos protegidos por el hash, enumerados explícitamente: añadir columnas a la tabla
 * (o recibir campos extra del repositorio) no altera hashes ya calculados.
 */
export function contenidoAHashear(e: Omit<EntradaAuditoria, 'hash' | 'secuencia'>): string {
  const protegido = {
    ts: e.ts,
    actorId: e.actorId,
    actorNombre: e.actorNombre,
    actorRol: e.actorRol,
    accion: e.accion,
    entidad: e.entidad,
    entidadId: e.entidadId,
    resultado: e.resultado,
    detalle: e.detalle,
  };
  return `${e.hashPrevio}|${canonico(protegido)}`;
}

export interface ResultadoVerificacion {
  integra: boolean;
  registrosVerificados: number;
  primerQuiebre: { secuencia: number; esperado: string; encontrado: string } | null;
}

/** Recorre la cadena en orden de secuencia y devuelve el primer punto donde no cuadra. */
export function verificarCadena(
  entradas: EntradaAuditoria[],
  hash: (texto: string) => string,
  hashPrevioInicial = HASH_GENESIS,
): ResultadoVerificacion {
  let previo = hashPrevioInicial;
  for (const e of entradas) {
    if (e.hashPrevio !== previo) {
      return { integra: false, registrosVerificados: e.secuencia, primerQuiebre: { secuencia: e.secuencia, esperado: previo, encontrado: e.hashPrevio } };
    }
    const esperado = hash(contenidoAHashear(e));
    if (esperado !== e.hash) {
      return { integra: false, registrosVerificados: e.secuencia, primerQuiebre: { secuencia: e.secuencia, esperado, encontrado: e.hash } };
    }
    previo = e.hash;
  }
  return { integra: true, registrosVerificados: entradas.length, primerQuiebre: null };
}
