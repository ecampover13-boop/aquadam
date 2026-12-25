import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const RAIZ = join(import.meta.dirname, '..', '..');
const leer = (ruta) => readFileSync(join(RAIZ, ruta), 'utf8').replace(/\r\n/g, '\n');
const raiz = JSON.parse(leer('package.json'));
const api = JSON.parse(leer('apps/api/package.json'));
const ci = leer('.github/workflows/ci.yml');

describe('Análisis estático y cobertura (RNF-10)', () => {
  it('[TC-1085][RNF-10] ESLint está instalado y configurado para la API (antes `pnpm lint` fallaba)', () => {
    assert.ok(existsSync(join(RAIZ, 'apps/api/eslint.config.mjs')));
    for (const paquete of ['eslint', 'typescript-eslint', '@eslint/js']) assert.ok(api.devDependencies[paquete], paquete);
    assert.equal(api.scripts.lint, 'eslint "src/**/*.ts"');
    assert.equal(raiz.scripts.lint, 'pnpm --filter @aquadam/api lint', 'un solo script lint, sin duplicados');
  });

  it('[TC-1086][RNF-10] la cobertura de dominio y aplicación exige al menos 85 % de líneas, ramas y funciones', () => {
    const cmd = api.scripts['test:cobertura'];
    for (const k of ['lines', 'branches', 'functions']) assert.match(cmd, new RegExp(`--test-coverage-${k}=85`), k);
    assert.match(cmd, /--test-reporter=lcov/);
    assert.match(cmd, /mkdirSync\('reports'/, 'crea reports/ (no se versiona)');
    assert.equal(raiz.scripts.cobertura, 'pnpm --filter @aquadam/api test:cobertura');
  });

  it('[TC-1087][RNF-10] el CI ejecuta ESLint y la cobertura, y el paquete de evidencia incluye apps/api/reports (lcov)', () => {
    assert.match(ci, /run: pnpm lint/);
    assert.match(ci, /run: pnpm cobertura/);
    assert.ok(ci.indexOf('run: pnpm lint') < ci.indexOf('test:domain'), 'el análisis estático corre antes de las pruebas');
    assert.match(ci, /cp -r apps\/api\/reports evidence\/api/);
  });

  it('[TC-1088][RNF-10] `pnpm verificar` incluye lint y cobertura', () => {
    const v = leer('scripts/verificar-todo.mjs');
    assert.match(v, /id: 'lint'/);
    assert.match(v, /id: 'cobertura'/);
  });
});
