#!/usr/bin/env node
/**
 * Puntaje SUS (System Usability Scale, Brooke 1996) desde un CSV de respuestas.
 * Uso: node scripts/sus.mjs docs/12-usabilidad/respuestas-sus.csv
 * Formato: participante,rol,p1,p2,...,p10 (cada pXX de 1 a 5). Una fila por persona.
 * Cada respuesta impar aporta (valor − 1); cada par aporta (5 − valor); la suma × 2,5 da 0–100.
 */
import { readFileSync } from 'node:fs';

export function puntajeSus(r) {
  if (r.length !== 10 || r.some((x) => !Number.isInteger(x) || x < 1 || x > 5)) throw new Error('SUS exige 10 respuestas enteras de 1 a 5');
  return r.reduce((s, x, i) => s + (i % 2 === 0 ? x - 1 : 5 - x), 0) * 2.5;
}

export function resumenSus(texto) {
  const filas = texto.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('participante')).map((l) => l.split(','));
  const puntajes = filas.map((c) => ({ participante: c[0], rol: c[1], puntaje: puntajeSus(c.slice(2, 12).map(Number)) }));
  const n = puntajes.length;
  const media = n ? puntajes.reduce((s, p) => s + p.puntaje, 0) / n : null;
  return { n, media, puntajes, interpretacion: media === null ? 'sin datos' : media >= 80.3 ? 'excelente (A)' : media >= 70 ? 'cumple RNF-07 (SUS ≥ 70)' : media >= 68 ? 'bajo el criterio, sobre el promedio de 68' : media >= 51 ? 'regular' : 'deficiente' };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replaceAll('\\', '/').split('/').pop())) {
  const r = resumenSus(readFileSync(process.argv[2], 'utf8'));
  for (const p of r.puntajes) console.log(`${p.participante} (${p.rol}): ${p.puntaje}`);
  console.log(r.n ? `SUS medio ${r.media.toFixed(1)} con ${r.n} personas: ${r.interpretacion}` : 'Sin respuestas todavía.');
}
