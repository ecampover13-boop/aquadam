import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const RAIZ = join(import.meta.dirname, '..', '..');
const ci = readFileSync(join(RAIZ, '.github/workflows/ci.yml'), 'utf8');

describe('Evidencia de cada ejecución de CI (RNF-13)', () => {
  it('[TC-1053][RNF-13] el flujo se ejecuta en push (ramas y tags) y en pull request', () => {
    assert.match(ci, /on:[\s\S]*push:[\s\S]*branches:[\s\S]*main[\s\S]*tags:[\s\S]*"v\*"/);
    assert.match(ci, /pull_request:/);
  });

  it('[TC-1054][RNF-13] el paquete de evidencia lleva commit, rama o tag, ambiente y fecha', () => {
    const bloque = ci.match(/cat > evidence\/run\.json <<EOF[\s\S]*?\n\s*EOF/)?.[0] ?? '';
    for (const campo of ['commit', 'ref', 'run', 'environment', 'fecha']) assert.match(bloque, new RegExp(`"${campo}"`), campo);
    assert.match(bloque, /github\.sha/);
  });

  it('[TC-1055][RNF-13] el paquete incluye resultados, arquitectura y matriz, y se publica aunque algo falle', () => {
    for (const parte of ['apps/api/reports', 'reports-arch.txt', 'reports/trace']) assert.ok(ci.includes(parte), parte);
    const subida = ci.slice(ci.indexOf('upload-artifact'));
    assert.match(subida, /if: always\(\)/);
    assert.match(subida, /evidencia-\$\{\{ github\.ref_name \}\}-\$\{\{ github\.sha \}\}/);
    assert.match(subida, /retention-days: \d+/);
  });

  it('[TC-1056][RNF-13] el e2e también publica su evidencia con la versión evaluada', () => {
    assert.match(ci, /E2E_VERSION: "\$\{\{ github\.ref_name \}\}@\$\{\{ github\.sha \}\}"/);
    assert.match(ci, /evidencia-e2e-/);
  });
});

describe('Trazabilidad de requisitos críticos (RNF-11)', () => {
  it('[TC-1057][RNF-11] ningún requisito crítico queda sin código o sin prueba (modo --strict)', () => {
    const r = spawnSync('pnpm', ['exec', 'tsx', 'scripts/trace-matrix.ts', '--strict'], { cwd: RAIZ, shell: true, encoding: 'utf8' });
    assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
    assert.doesNotMatch(r.stdout, /CRÍTICO/);
  });

  it('[TC-1058][RNF-11] el CI ejecuta la matriz en modo estricto', () => {
    assert.match(ci, /trace:matrix --strict/);
  });
});
