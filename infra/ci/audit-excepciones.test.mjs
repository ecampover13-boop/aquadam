import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leer = (r) => readFileSync(new URL(`../../${r}`, import.meta.url), 'utf8');
const paquete = JSON.parse(leer('package.json'));
const doc = leer('docs/02-seguridad/dependencias-vulnerables.md');

test('[TC-1233][RNF-01] toda excepción de pnpm audit está justificada en el documento y la puerta del CI exige severidad alta', () => {
  const ignoradas = paquete.pnpm?.auditConfig?.ignoreGhsas ?? [];
  for (const id of ignoradas) assert.ok(doc.includes(id), `${id} no está justificada en docs/02-seguridad/dependencias-vulnerables.md`);
  assert.match(paquete.scripts['audit:prod'], /--audit-level=high/);
  assert.match(leer('.github/workflows/ci.yml'), /pnpm audit:prod/);
});

test('[TC-1248][RNF-01] no queda ninguna excepción de auditoría y las correcciones (Zod 4 y overrides acotados) siguen puestas', () => {
  assert.deepEqual(paquete.pnpm?.auditConfig?.ignoreGhsas ?? [], [], 'hay excepciones: justifíquelas y cambie esta prueba con una decisión escrita');
  assert.match(paquete.pnpm.overrides.effect, /<4/);
  assert.match(paquete.pnpm.overrides['deepmerge-ts'], />=8/);
  for (const p of ['apps/api', 'apps/web', 'apps/mobile', 'packages/consola', 'packages/contracts']) {
    assert.match(JSON.parse(leer(`${p}/package.json`)).dependencies.zod, /^\^4\./, `${p} no usa Zod 4`);
  }
});
