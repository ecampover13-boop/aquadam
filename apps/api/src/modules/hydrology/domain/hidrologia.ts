/**
 * Dominio hidrológico: calidad de lecturas, semáforo y tendencia. Funciones puras.
 * @req RF-05 (RN-07, RN-09: umbrales y calidad de lectura son reglas de dominio)
 */

export type NivelSemaforo = 'VERDE' | 'AMARILLO' | 'NARANJA' | 'ROJO';
export type CalidadLectura = 'VALIDA' | 'SOSPECHOSA' | 'DESCARTADA';
export type EstadoSensor = 'OK' | 'DEGRADADO' | 'FALLA' | 'MANTENIMIENTO';

export interface SensorParametros {
  rangoMin: number;
  rangoMax: number;
  saltoMaximo: number;
}

export interface Umbral {
  nivel: NivelSemaforo;
  valorMinM: number;
  valorMaxM: number;
}

const ORDEN: NivelSemaforo[] = ['VERDE', 'AMARILLO', 'NARANJA', 'ROJO'];

/**
 * @req RN-09
 *  - fuera del rango físico del instrumento → DESCARTADA (no se usa nunca)
 *  - salto mayor al permitido respecto de la lectura anterior → SOSPECHOSA (se guarda, no decide el semáforo)
 */
export function clasificarLectura(valor: number, s: SensorParametros, anterior: number | null): CalidadLectura {
  if (!Number.isFinite(valor) || valor < s.rangoMin || valor > s.rangoMax) return 'DESCARTADA';
  if (anterior !== null && Math.abs(valor - anterior) > s.saltoMaximo) return 'SOSPECHOSA';
  return 'VALIDA';
}

export interface LecturaNivel {
  sensorEstado: EstadoSensor;
  calidad: CalidadLectura;
  valor: number;
}

export interface ResultadoSemaforo {
  semaforo: NivelSemaforo;
  nivelM: number | null;
  sinDatos: boolean;
}

/**
 * @req RN-07 — solo cuentan lecturas VALIDAS de sensores OK o DEGRADADO.
 * Criterio conservador: con varios sensores de nivel se toma el MAYOR valor válido.
 * Sin datos válidos el semáforo es AMARILLO (precaución) y se marca `sinDatos`: la falta de información
 * nunca se muestra como "todo normal".
 */
export function calcularSemaforo(lecturas: LecturaNivel[], umbrales: Umbral[]): ResultadoSemaforo {
  const validas = lecturas.filter(
    (l) => l.calidad === 'VALIDA' && (l.sensorEstado === 'OK' || l.sensorEstado === 'DEGRADADO'),
  );
  if (!validas.length) return { semaforo: 'AMARILLO', nivelM: null, sinDatos: true };
  const nivelM = Math.max(...validas.map((l) => l.valor));
  return { semaforo: nivelSegunUmbrales(nivelM, umbrales), nivelM, sinDatos: false };
}

/** Busca el umbral que contiene el nivel; por encima del último, ROJO; por debajo del primero, VERDE. */
export function nivelSegunUmbrales(nivelM: number, umbrales: Umbral[]): NivelSemaforo {
  const ordenados = [...umbrales].sort((a, b) => a.valorMinM - b.valorMinM);
  for (const u of ordenados) if (nivelM >= u.valorMinM && nivelM < u.valorMaxM) return u.nivel;
  if (ordenados.length && nivelM >= ordenados[ordenados.length - 1]!.valorMaxM) return 'ROJO';
  return 'VERDE';
}

export function esMasGrave(a: NivelSemaforo, b: NivelSemaforo): boolean {
  return ORDEN.indexOf(a) > ORDEN.indexOf(b);
}

/** Tendencia en metros por hora por mínimos cuadrados. Requiere ≥ 3 puntos que abarquen ≥ 10 minutos. */
export function tendenciaMetrosPorHora(puntos: { ts: Date; valor: number }[]): number | null {
  if (puntos.length < 3) return null;
  const t0 = puntos[0]!.ts.getTime();
  const xs = puntos.map((p) => (p.ts.getTime() - t0) / 3_600_000);
  if (Math.max(...xs) - Math.min(...xs) < 1 / 6) return null;
  const ys = puntos.map((p) => p.valor);
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i]! - mx) * (ys[i]! - my);
    den += (xs[i]! - mx) ** 2;
  }
  return den === 0 ? null : num / den;
}

/** Mensaje del semáforo público para el visitante (lenguaje llano, sin tecnicismos). */
export function mensajePublico(s: NivelSemaforo, sinDatos: boolean): string {
  if (sinDatos) return 'Sin datos recientes de nivel. Manténgase atento a los avisos oficiales.';
  return {
    VERDE: 'Nivel normal. No se requiere ninguna acción.',
    AMARILLO: 'Nivel en vigilancia. Revise sus rutas de evacuación.',
    NARANJA: 'Nivel alto. Prepárese para evacuar si vive en zona de riesgo.',
    ROJO: 'Nivel crítico. Siga las instrucciones de evacuación de su zona.',
  }[s];
}
