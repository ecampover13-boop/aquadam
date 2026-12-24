import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const RAIZ = join(import.meta.dirname, '..', '..');
const ci = readFileSync(join(RAIZ, '.github/workflows/ci.yml'), 'utf8');
const raiz = JSON.parse(readFileSync(join(RAIZ, 'package.json'), 'utf8'));

describe('Dependencias y secretos en el CI (RNF-01)', () => {
  it('[TC-1070][RNF-01] el CI falla si una dependencia de producción tiene una vulnerabilidad crítica', () => {
    assert.match(raiz.scripts['audit:prod'], /pnpm audit --prod --audit-level=critical/);
    assert.match(ci, /run: pnpm audit:prod/);
  });

  it('[TC-1071][RNF-01] la auditoría corre antes de las pruebas y el CI sigue escaneando secretos', () => {
    assert.ok(ci.indexOf('pnpm audit:prod') < ci.indexOf('pnpm --filter @aquadam/api test:domain'));
    assert.match(ci, /gitleaks\/gitleaks-action/);
  });

  it('[TC-1072][RNF-01] ws queda fijado a una versión sin la vulnerabilidad de memoria (>= 8.23.0)', () => {
    assert.equal(raiz.pnpm?.overrides?.ws, '>=8.23.0');
  });
});
