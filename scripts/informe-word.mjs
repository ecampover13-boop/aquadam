#!/usr/bin/env node
/**
 * Regenera docs/11-informe-final/informe-final.docx desde informe-final.md (RNF-11).
 * Toma el .docx actual como plantilla (portada, estilos, numeración, pie) y reescribe el cuerpo con el Markdown;
 * después Word actualiza el índice y exporta un PDF temporal para contar páginas. Requiere Windows con Word.
 * Uso: pnpm informe:word
 */
import { copyFileSync, mkdtempSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const raiz = resolve(import.meta.dirname, '..');
const docx = join(raiz, 'docs', '11-informe-final', 'informe-final.docx');
const tmp = mkdtempSync(join(tmpdir(), 'informe-word-'));
const ps = (args) => execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', ...args], { stdio: 'inherit' });
try {
  const zip = join(tmp, 'plantilla.zip');
  copyFileSync(docx, zip);
  const w = join(tmp, 'w');
  mkdirSync(w);
  ps(['-Command', `Expand-Archive -LiteralPath '${zip}' -DestinationPath '${w}' -Force`]);
  execFileSync(process.execPath, [join(raiz, 'scripts', 'informe-word', 'generar.cjs'), w, raiz.replaceAll('\\', '/')], { stdio: 'inherit' });
  const salida = join(tmp, 'nuevo.docx');
  ps(['-File', join(raiz, 'scripts', 'informe-word', 'empaquetar.ps1'), '-Src', w, '-Out', salida, '-Pdf', join(tmp, 'vista.pdf')]);
  copyFileSync(salida, docx);
  console.log('Regenerado:', docx);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
