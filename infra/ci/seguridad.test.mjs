import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const RAIZ = join(import.meta.dirname, '..', '..');
const ci = readFileSync(join(RAIZ, '.github/workflows/ci.yml'), 'utf8');
const raiz = JSON.parse(readFileSync(join(RAIZ, 'package.json'), 'utf8'));

describe('Dependencias y secretos en el CI (RNF-01)', () => {
  it('[TC-1070][RNF-01] el CI falla si una dependencia de producción tiene una vulnerabilidad alta o crítica (desde SC-031; las excepciones: TC-1233)', () => {
    assert.match(raiz.scripts['audit:prod'], /pnpm audit --prod --audit-level=high/);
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

const leer = (ruta) => readFileSync(join(RAIZ, ruta), 'utf8').replace(/\r\n/g, '\n');

describe('Contenedores y CI endurecidos (RNF-01)', () => {
  it('[TC-1081][RNF-01] la API y el simulador no corren como root', () => {
    const api = leer('infra/docker/api.Dockerfile');
    const completo = api.slice(api.indexOf('AS completo'), api.indexOf('FROM node:22-alpine\n', api.indexOf('AS completo')));
    assert.match(completo, /^USER node$/m, 'etapa «completo» (la que usa compose)');
    assert.match(api.slice(api.lastIndexOf('FROM node:22-alpine')), /^USER node$/m, 'etapa final');
    assert.match(leer('infra/docker/simulator.Dockerfile'), /^USER node$/m);
  });

  it('[TC-1082][RNF-01] la web usa nginx sin privilegios y escucha en 8080', () => {
    assert.match(leer('infra/docker/web.Dockerfile'), /FROM nginxinc\/nginx-unprivileged:/);
    assert.match(leer('infra/docker/nginx.conf'), /listen 8080;/);
  });

  it('[TC-1083][RNF-01] las instalaciones no ejecutan scripts de dependencias (--ignore-scripts)', () => {
    for (const f of ['infra/docker/api.Dockerfile', 'infra/docker/web.Dockerfile']) assert.match(leer(f), /pnpm install --frozen-lockfile --ignore-scripts/, f);
    const instalaciones = leer('.github/workflows/ci.yml').match(/pnpm install[^\n]*/g) ?? [];
    assert.ok(instalaciones.length >= 2);
    for (const i of instalaciones) assert.match(i, /--frozen-lockfile --ignore-scripts/, i);
  });

  it('[TC-1084][RNF-01] la imagen final fija la versión de prisma y no ejecuta prisma migrate (la BD se crea con SQL)', () => {
    const api = leer('infra/docker/api.Dockerfile');
    const comandos = api.split('\n').filter((l) => !l.trimStart().startsWith('#')).join('\n'); // los comentarios pueden nombrarlo
    assert.match(comandos, /npx --yes --ignore-scripts prisma@\d+\.\d+\.\d+ generate/);
    assert.doesNotMatch(comandos, /prisma migrate/);
  });
});
