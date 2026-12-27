import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leer = (r) => readFileSync(new URL(`../../${r}`, import.meta.url), 'utf8');
const paquete = JSON.parse(leer('package.json'));
const doc = leer('docs/02-seguridad/dependencias-vulnerables.md');

test('[TC-1233][RNF-01] cada excepción de pnpm audit está justificada en el documento y la puerta del CI exige severidad alta', () => {
  const ignoradas = paquete.pnpm?.auditConfig?.ignoreGhsas ?? [];
  assert.ok(ignoradas.length > 0);
  for (const id of ignoradas) assert.ok(doc.includes(id), `${id} no está justificada en docs/02-seguridad/dependencias-vulnerables.md`);
  const citadas = [...doc.matchAll(/GHSA-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}/g)].map((m) => m[0]);
  for (const id of new Set(citadas)) assert.ok(ignoradas.includes(id), `${id} está en el documento pero no en package.json`);
  assert.match(paquete.scripts['audit:prod'], /--audit-level=high/);
  assert.match(leer('.github/workflows/ci.yml'), /pnpm audit:prod/);
});
