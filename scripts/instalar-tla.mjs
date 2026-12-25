#!/usr/bin/env node
/**
 * Fase 5 — Descarga el verificador de modelos TLC (tla2tools.jar) en tools/tla/ y comprueba su huella SHA-256.
 * La versión y la huella están fijadas aquí: si el archivo descargado no coincide, se borra y el script falla.
 * Uso: node scripts/instalar-tla.mjs
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const TLA = {
  version: 'v1.8.0',
  url: 'https://github.com/tlaplus/tlaplus/releases/download/v1.8.0/tla2tools.jar',
  tamano: 4515175,
  sha256: '9b36e67cd0e1200c7c9cb7cb33ee3b23ace9df55d15e90a9a939f04a5a771ea1',
};

export const huella = (bytes) => createHash('sha256').update(bytes).digest('hex');

async function principal() {
  const carpeta = join(import.meta.dirname, '..', 'tools', 'tla');
  const destino = join(carpeta, 'tla2tools.jar');
  if (existsSync(destino) && huella(readFileSync(destino)) === TLA.sha256) {
    console.log(`tla2tools.jar ${TLA.version} ya instalado y verificado (SHA-256 ${TLA.sha256}).`);
    return;
  }
  mkdirSync(carpeta, { recursive: true });
  console.log(`Descargando ${TLA.url}`);
  const r = await fetch(TLA.url, { redirect: 'follow' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const bytes = Buffer.from(await r.arrayBuffer());
  const h = huella(bytes);
  if (bytes.length !== TLA.tamano || h !== TLA.sha256) {
    throw new Error(`El archivo no coincide con la versión fijada: ${bytes.length} bytes, SHA-256 ${h}. No se instala.`);
  }
  const tmp = `${destino}.parcial`;
  writeFileSync(tmp, bytes);
  renameSync(tmp, destino);
  console.log(`Instalado tools/tla/tla2tools.jar · ${bytes.length} bytes · SHA-256 ${h}`);
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replaceAll('\\', '/').split('/').pop())) {
  principal().catch((e) => { console.error(`✘ ${e.message}`); process.exitCode = 1; });
}
