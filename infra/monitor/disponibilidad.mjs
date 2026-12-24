#!/usr/bin/env node
/**
 * RNF-04 — Monitor de disponibilidad: la API crítica debe estar arriba ≥ 99,5 % del mes,
 * medido con GET /health/live cada 30 s.
 *
 * Uso:
 *   node infra/monitor/disponibilidad.mjs [--url http://localhost:8080] [--cada 30] [--archivo reports/disponibilidad.jsonl]
 *   node infra/monitor/disponibilidad.mjs --resumen [--archivo reports/disponibilidad.jsonl]
 *
 * Cada muestra se agrega como una línea JSON ({ts, ok, ms, estado}); el resumen se calcula siempre desde el
 * archivo, así sobrevive a reinicios del monitor. Una muestra cuenta como disponible solo con HTTP 200 en ≤ 5 s.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';

export const OBJETIVO_PCT = 99.5;
export const TIMEOUT_MS = 5000;

/** Hace una sonda a /health/live. Nunca lanza: un fallo de red es una muestra no disponible. */
export async function sondear(url, ahora = () => Date.now(), timeoutMs = TIMEOUT_MS) {
  const t0 = ahora();
  try {
    const r = await fetch(`${url.replace(/\/+$/, '')}/health/live`, { signal: AbortSignal.timeout(timeoutMs) });
    return { ts: new Date(t0).toISOString(), ok: r.status === 200, ms: ahora() - t0, estado: r.status };
  } catch (e) {
    return { ts: new Date(t0).toISOString(), ok: false, ms: ahora() - t0, estado: e?.name === 'TimeoutError' ? 'TIMEOUT' : 'SIN_RESPUESTA' };
  }
}

/** Disponibilidad = muestras correctas ÷ muestras totales. Con 30 s por muestra, 99,5 % ≈ 3,6 h caídas al mes. */
export function resumen(muestras, objetivoPct = OBJETIVO_PCT, cadaS = 30) {
  const total = muestras.length;
  const ok = muestras.filter((m) => m.ok).length;
  const pct = total === 0 ? null : (ok / total) * 100;
  return {
    muestras: total,
    caidas: total - ok,
    disponibilidadPct: pct,
    caidoMin: ((total - ok) * cadaS) / 60,
    objetivoPct,
    cumple: pct !== null && pct >= objetivoPct,
  };
}

export function leerMuestras(texto) {
  return texto.split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}

export function formatear(r) {
  if (r.disponibilidadPct === null) return 'Sin muestras todavía.';
  return `Disponibilidad ${r.disponibilidadPct.toFixed(3)} % (${r.muestras} muestras, ${r.caidas} caídas ≈ ${r.caidoMin.toFixed(1)} min) · objetivo ${r.objetivoPct} % → ${r.cumple ? 'CUMPLE' : 'NO CUMPLE'}`;
}

async function principal() {
  const a = Object.fromEntries(process.argv.slice(2).reduce((acc, x, i, v) => (x.startsWith('--') ? [...acc, [x.slice(2), v[i + 1] && !v[i + 1].startsWith('--') ? v[i + 1] : 'true']] : acc), []));
  const archivo = a.archivo ?? 'reports/disponibilidad.jsonl';
  const cadaS = Number(a.cada ?? 30);
  if (a.resumen) {
    const r = resumen(existsSync(archivo) ? leerMuestras(readFileSync(archivo, 'utf8')) : [], OBJETIVO_PCT, cadaS);
    console.log(formatear(r));
    process.exitCode = r.cumple ? 0 : 1;
    return;
  }
  const url = a.url ?? 'http://localhost:8080';
  mkdirSync(dirname(archivo), { recursive: true });
  console.log(`Monitor de disponibilidad: ${url}/health/live cada ${cadaS} s → ${archivo} (Ctrl+C para terminar)`);
  let activo = true;
  process.once('SIGINT', () => { activo = false; console.log('\nMonitor detenido.'); process.exit(0); });
  while (activo) {
    const m = await sondear(url);
    appendFileSync(archivo, JSON.stringify(m) + '\n');
    console.log(`${m.ts} ${m.ok ? 'OK ' : 'CAÍDA'} ${m.estado} ${m.ms} ms`);
    await new Promise((r) => setTimeout(r, cadaS * 1000));
  }
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replaceAll('\\', '/').split('/').pop())) await principal();
