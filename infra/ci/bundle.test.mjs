import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leer = (r) => readFileSync(new URL(`../../${r}`, import.meta.url), 'utf8');

test('[TC-1249][RNF-06] el presupuesto del bundle inicial de la web sigue en 900 kB y contracts se publica también como módulo ES sin efectos para poder sacudir el código no usado', () => {
  const web = JSON.parse(leer('apps/web/angular.json'));
  const presupuestos = web.projects.web.architect.build.configurations.production.budgets;
  const inicial = presupuestos.find((b) => b.type === 'initial');
  assert.equal(inicial.maximumWarning, '900kB', 'no se baja el umbral de calidad: se reduce el peso (ADR-15)');
  assert.equal(inicial.maximumError, '1.5MB');
  const contratos = JSON.parse(leer('packages/contracts/package.json'));
  assert.equal(contratos.sideEffects, false);
  assert.equal(contratos.exports['.'].import, './dist-esm/index.js');
  assert.equal(contratos.exports['.'].default, './dist/index.js'); // la API (Nest, CommonJS) sigue usando dist
  assert.match(contratos.scripts.build, /tsconfig\.esm\.json/);
});
