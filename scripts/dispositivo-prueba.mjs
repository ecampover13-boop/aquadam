#!/usr/bin/env node
/**
 * Dispositivo de prueba (RF-15): firma y envía lecturas igual que lo hace el ESP32, sin hardware.
 *   node scripts/dispositivo-prueba.mjs --servidor http://localhost:8080 --codigo ESP32-RC-01 --clave <64 hex> --canal NV-RC-02 [--valor 104.2] [--n 1] [--cada 5] [--ajustes]
 * La firma es HMAC-SHA256(clave, `${ts}.${nonce}.${cuerpo}`) en hex; ts en milisegundos Unix.
 */
import { createHmac, randomBytes } from 'node:crypto';

const a = Object.fromEntries(process.argv.slice(2).reduce((acc, x, i, v) => (x.startsWith('--') ? [...acc, [x.slice(2), v[i + 1] && !v[i + 1].startsWith('--') ? v[i + 1] : 'true']] : acc), []));
const servidor = (a.servidor ?? 'http://localhost:8080').replace(/\/+$/, '');
const { codigo, clave, canal } = a;
if (!codigo || !clave || !canal) {
  console.error('Faltan datos. Uso: --codigo <dispositivo> --clave <64 hex> --canal <código del canal> [--servidor URL] [--valor 3.5] [--n 1] [--cada 5]');
  process.exit(2);
}
const n = Number(a.n ?? 1);
const cada = Number(a.cada ?? 5) * 1000;
let valor = Number(a.valor ?? 100);

/** Pide los ajustes remotos (GET firmado con cuerpo vacío), igual que el ESP32 en cada ciclo. */
async function ajustes() {
  const ts = Date.now();
  const nonce = randomBytes(12).toString('hex');
  const firma = createHmac('sha256', clave).update(`${ts}.${nonce}.`).digest('hex');
  const r = await fetch(`${servidor}/api/v1/dispositivos/configuracion`, { headers: { 'x-device-id': codigo, 'x-timestamp': String(ts), 'x-nonce': nonce, 'x-signature': firma } });
  console.log(`ajustes → HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r.ok;
}

async function enviar() {
  const ts = Date.now();
  const nonce = randomBytes(12).toString('hex');
  const cuerpo = JSON.stringify({ lecturas: [{ sensorCodigo: canal, valor: Number(valor.toFixed(3)), ts: new Date(ts).toISOString() }] });
  const firma = createHmac('sha256', clave).update(`${ts}.${nonce}.${cuerpo}`).digest('hex');
  const r = await fetch(`${servidor}/api/v1/dispositivos/lecturas`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-device-id': codigo, 'x-timestamp': String(ts), 'x-nonce': nonce, 'x-signature': firma },
    body: cuerpo,
  });
  console.log(`${new Date().toLocaleTimeString()} valor=${valor.toFixed(3)} → HTTP ${r.status} ${(await r.text()).slice(0, 160)}`);
  return r.ok;
}

let fallos = 0;
for (let i = 0; i < n; i++) {
  if (a.ajustes && !(await ajustes())) fallos++;
  if (!(await enviar())) fallos++;
  valor += (Math.random() - 0.5) * 0.1;
  if (i < n - 1) await new Promise((r) => setTimeout(r, cada));
}
process.exitCode = fallos ? 1 : 0;
