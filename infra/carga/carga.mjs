#!/usr/bin/env node
/**
 * RNF-06 — Prueba de carga sin dependencias (Node ≥ 22).
 *   · Semáforo público: p95 < 300 ms con 200 usuarios virtuales (VU).
 *   · Ingesta de lecturas firmadas: p95 < 200 ms (solo si se entrega el secreto compartido).
 *
 * Uso:
 *   node infra/carga/carga.mjs [--url http://localhost:8080] [--vu 200] [--seg 20]
 *   AQUADAM_INGEST_SECRET=<secreto> node infra/carga/carga.mjs --sensor RC-NIV-01 --vu 20
 *
 * El secreto se pasa solo por variable de entorno (nunca por argumento ni se escribe en disco).
 * Los 200 VU salen de ESTE equipo: si la máquina o la red saturan, el resultado mide al cliente, no a la API.
 * Termina con código 1 si algún umbral no se cumple.
 */
import { createHmac } from 'node:crypto';
import { performance } from 'node:perf_hooks';

export const UMBRALES = { semaforoP95Ms: 300, ingestaP95Ms: 200 };

/** Percentil por rango más cercano sobre una lista (se ordena una copia). */
export function percentil(valores, p) {
  if (valores.length === 0) return null;
  const orden = [...valores].sort((a, b) => a - b);
  const idx = Math.min(orden.length - 1, Math.max(0, Math.ceil((p / 100) * orden.length) - 1));
  return orden[idx];
}

export function resumir(duracionesMs, errores, segundos, causas = {}) {
  const total = duracionesMs.length + errores;
  return {
    peticiones: total,
    errores,
    pctErrores: total === 0 ? 0 : (errores / total) * 100,
    rps: segundos > 0 ? total / segundos : 0,
    p50: percentil(duracionesMs, 50),
    p95: percentil(duracionesMs, 95),
    p99: percentil(duracionesMs, 99),
    causas,
  };
}

/**
 * Lanza `vu` usuarios virtuales en bucle durante `segundos`; cada uno hace `peticion()` y mide su duración.
 * `peticion` devuelve true si la respuesta fue correcta.
 */
export async function medir({ vu, segundos, peticion }) {
  const duraciones = [];
  let errores = 0;
  const causas = {};
  const falla = (c) => { errores += 1; causas[c] = (causas[c] ?? 0) + 1; };
  const fin = performance.now() + segundos * 1000;
  const t0 = performance.now();
  await Promise.all(
    Array.from({ length: vu }, async () => {
      while (performance.now() < fin) {
        const t = performance.now();
        try {
          if (await peticion()) duraciones.push(performance.now() - t);
          else falla('RESPUESTA_NO_OK');
        } catch (e) {
          falla(String(e?.message?.startsWith('HTTP ') ? e.message : (e?.cause?.code ?? e?.name ?? 'ERROR')));
        }
      }
    }),
  );
  return resumir(duraciones, errores, (performance.now() - t0) / 1000, causas);
}

export const veredicto = (resumen, umbralP95Ms) =>
  resumen.p95 !== null && resumen.p95 < umbralP95Ms && resumen.pctErrores < 1 ? 'CUMPLE' : 'NO CUMPLE';

const fmt = (n) => (n === null ? '—' : n.toFixed(1));
function imprimir(titulo, r, umbral) {
  console.log(`\n${titulo}`);
  console.log(`  peticiones ${r.peticiones} · errores ${r.errores} (${r.pctErrores.toFixed(2)} %) · ${r.rps.toFixed(0)} req/s`);
  if (r.errores > 0) console.log(`  causas de error: ${JSON.stringify(r.causas)}`);
  console.log(`  p50 ${fmt(r.p50)} ms · p95 ${fmt(r.p95)} ms · p99 ${fmt(r.p99)} ms  → umbral p95 < ${umbral} ms: ${veredicto(r, umbral)}`);
}

async function principal() {
  const a = Object.fromEntries(process.argv.slice(2).reduce((acc, x, i, v) => (x.startsWith('--') ? [...acc, [x.slice(2), v[i + 1]]] : acc), []));
  const url = (a.url ?? 'http://localhost:8080').replace(/\/+$/, '');
  const vu = Number(a.vu ?? 200);
  const seg = Number(a.seg ?? 20);
  const secreto = process.env.AQUADAM_INGEST_SECRET;
  console.log(`Carga contra ${url} · ${vu} VU · ${seg} s por escenario`);

  const sem = await medir({ vu, segundos: seg, peticion: async () => {
    const r = await fetch(`${url}/api/v1/publico/semaforo`);
    await r.arrayBuffer();
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return true;
  } });
  imprimir('Semáforo público (GET /api/v1/publico/semaforo)', sem, UMBRALES.semaforoP95Ms);
  let ok = veredicto(sem, UMBRALES.semaforoP95Ms) === 'CUMPLE';

  if (secreto) {
    const sensor = a.sensor ?? 'RC-NIV-01';
    const ing = await medir({
      vu: Math.min(vu, Number(a.vuIngesta ?? 20)),
      segundos: seg,
      peticion: async () => {
        const ts = Date.now();
        const cuerpo = JSON.stringify({ lecturas: [{ sensorCodigo: sensor, valor: 100, ts: new Date(ts).toISOString() }] });
        const firma = createHmac('sha256', secreto).update(`${ts}.${cuerpo}`).digest('hex');
        const r = await fetch(`${url}/api/v1/dispositivos/lecturas`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-device-id': 'simulador-campo', 'x-timestamp': String(ts), 'x-signature': firma },
          body: cuerpo,
        });
        return r.status === 202 || r.status === 200;
      },
    });
    imprimir(`Ingesta firmada (sensor ${sensor})`, ing, UMBRALES.ingestaP95Ms);
    ok = ok && veredicto(ing, UMBRALES.ingestaP95Ms) === 'CUMPLE';
  } else {
    console.log('\nIngesta: omitida (defina AQUADAM_INGEST_SECRET para medirla).');
  }
  process.exitCode = ok ? 0 : 1;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replaceAll('\\', '/').split('/').pop())) await principal();
