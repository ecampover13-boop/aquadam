#!/usr/bin/env node
/**
 * RNF-05 / RNF-12 — Medición REAL del tiempo de recuperación (MTTR) de un servicio del servidor Docker.
 * Reinicia un contenedor N veces y sondea GET /health/live cada 500 ms desde fuera (a través de nginx), igual que vería un usuario.
 * Tiempo caído de una repetición = desde la primera sonda fallida hasta que vuelven 5 sondas correctas seguidas.
 *
 * Uso: node infra/monitor/recuperacion.mjs --contenedor aquadam-servidor-api-1 [--repeticiones 5] [--url http://localhost:8080] [--ruta /health/live] [--salida ruta.jsonl]
 * Es una prueba controlada: tumba el servicio unos segundos a propósito. No usar contra un servidor con usuarios.
 */
import { spawn } from 'node:child_process';
import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export const SEGUIDAS_OK = 5;

/**
 * @param {Array<{t:number, ok:boolean}>} muestras sondas ordenadas por tiempo (ms) tomadas DESPUÉS de ordenar el reinicio
 * @returns {{cayo:boolean, caidoMs:number|null, recuperado:boolean}}
 */
export function tiempoRecuperacion(muestras, seguidasOk = SEGUIDAS_OK) {
  const primeraCaida = muestras.findIndex((m) => !m.ok);
  if (primeraCaida === -1) return { cayo: false, caidoMs: 0, recuperado: true };
  let racha = 0;
  for (let i = primeraCaida; i < muestras.length; i++) {
    racha = muestras[i].ok ? racha + 1 : 0;
    if (racha === seguidasOk) return { cayo: true, caidoMs: muestras[i - seguidasOk + 1].t - muestras[primeraCaida].t, recuperado: true };
  }
  return { cayo: true, caidoMs: null, recuperado: false };
}

/** Sonda a `url + ruta`; HTTP 200 en <= 2 s es correcta (un 503 de /health/ready también es una caída). */
async function sonda(url, ruta) {
  try {
    const r = await fetch(`${url.replace(/\/+$/, '')}${ruta}`, { signal: AbortSignal.timeout(2000) });
    return r.status === 200;
  } catch {
    return false;
  }
}

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const docker = (...args) => new Promise((res) => { const p = spawn('docker', args, { stdio: 'ignore' }); p.on('close', (c) => res(c)); p.on('error', () => res(-1)); });

async function repeticion(url, ruta, contenedor, maxS) {
  const muestras = [];
  let activo = true;
  const sondeo = (async () => {
    while (activo) {
      const t = Date.now();
      muestras.push({ t, ok: await sonda(url, ruta) });
      await dormir(500);
    }
  })();
  await dormir(2000); // línea base: el servicio está sano
  const t0 = Date.now();
  const inicio = muestras.length; // las sondas se cuentan desde ANTES de ordenar el reinicio: `docker restart` espera a que el contenedor vuelva a arrancar
  const codigo = await docker('restart', contenedor);
  while (Date.now() - t0 < maxS * 1000) {
    const r = tiempoRecuperacion(muestras.slice(inicio));
    if (r.recuperado && r.cayo) break;
    await dormir(500);
  }
  activo = false;
  await sondeo;
  return { codigoDocker: codigo, ...tiempoRecuperacion(muestras.slice(inicio)), muestras: muestras.length - inicio };
}

async function principal() {
  const a = Object.fromEntries(process.argv.slice(2).reduce((acc, x, i, v) => (x.startsWith('--') ? [...acc, [x.slice(2), v[i + 1]]] : acc), []));
  if (!a.contenedor) { console.error('Falta --contenedor'); process.exitCode = 2; return; }
  const url = a.url ?? 'http://localhost:8080';
  const ruta = a.ruta ?? '/health/live'; // /health/live = proceso vivo · /health/ready = además la base de datos (503 si cae)
  const n = Number(a.repeticiones ?? 5);
  if (a.salida) mkdirSync(dirname(a.salida), { recursive: true });
  for (let i = 1; i <= n; i++) {
    const r = await repeticion(url, ruta, a.contenedor, 180);
    const reg = { ts: new Date().toISOString(), contenedor: a.contenedor, ruta, repeticion: i, ...r };
    console.log(JSON.stringify(reg));
    if (a.salida) appendFileSync(a.salida, JSON.stringify(reg) + '\n');
    await dormir(5000);
  }
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replaceAll('\\', '/').split('/').pop())) await principal();
