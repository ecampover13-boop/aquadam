import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { nombreRespaldo, aPurgar, leerArgumentos } from './respaldo-bd.mjs';

const RAIZ = join(import.meta.dirname, '..', '..');
const compose = readFileSync(join(RAIZ, 'infra/compose.servidor.yml'), 'utf8').replace(/\r\n/g, '\n');
const nginx = readFileSync(join(RAIZ, 'infra/docker/nginx.servidor.conf'), 'utf8').replace(/\r\n/g, '\n');

/** Contenido de un servicio del compose: desde «  nombre:» hasta el siguiente servicio. */
const servicio = (n) => compose.match(new RegExp(`\\n  ${n}:\\n[\\s\\S]*?(?=\\n  [a-z]+:\\n|\\nvolumes:)`))?.[0] ?? '';

describe('Copias de seguridad de la BD (RNF-04)', () => {
  it('[TC-1074][RNF-04] el nombre del respaldo lleva fecha y hora y ordena cronológicamente', () => {
    assert.equal(nombreRespaldo(new Date(2026, 11, 24, 8, 5, 9)), 'aquadam-20261224-080509.dump');
    assert.ok(nombreRespaldo(new Date(2026, 0, 2, 3, 4, 5)) < nombreRespaldo(new Date(2026, 11, 1, 0, 0, 0)));
  });

  it('[TC-1075][RNF-04] se conservan los N más recientes y no se borra nada ajeno a los respaldos', () => {
    const lista = ['aquadam-20261201-010000.dump', 'aquadam-20261203-010000.dump', 'aquadam-20261202-010000.dump', 'notas.txt', 'aquadam-20261204-010000.dump'];
    assert.deepEqual(aPurgar(lista, 2), ['aquadam-20261201-010000.dump', 'aquadam-20261202-010000.dump']);
    assert.deepEqual(aPurgar(lista, 10), []);
    assert.deepEqual(aPurgar(lista, 0), aPurgar(lista, 1), 'nunca borra el último respaldo');
  });

  it('[TC-1076][RNF-04] los argumentos tienen valores seguros por defecto y rechazan lo peligroso', () => {
    const a = leerArgumentos([]);
    assert.deepEqual([a.contenedor, a.bd, a.conservar], ['aquadam-servidor-db-1', 'aquadam', 14]);
    assert.equal(leerArgumentos(['--conservar', '3', '--carpeta', 'x']).conservar, 3);
    assert.throws(() => leerArgumentos(['--conservar', '0']), /entero/);
    assert.throws(() => leerArgumentos(['--bd', 'a; DROP DATABASE x']), /no válidos/);
  });

  it('[TC-1077][RNF-04] backups/ no se versiona (contiene datos reales)', () => {
    assert.match(readFileSync(join(RAIZ, '.gitignore'), 'utf8'), /^backups\/$/m);
  });
});

describe('Recuperación automática del servidor (RNF-04)', () => {
  it('[TC-1078][RNF-04] la BD, la API y nginx se reinician solos', () => {
    for (const n of ['db', 'api', 'nginx']) assert.match(servicio(n), /restart: unless-stopped/, n);
  });

  it('[TC-1079][RNF-04] la API declara un healthcheck sobre /health/live', () => {
    const api = servicio('api');
    assert.match(api, /healthcheck:/);
    assert.match(api, /\/health\/live/);
  });

  it('[TC-1080][RNF-04] nginx vuelve a resolver «api» y no recuerda una IP vieja tras recrear el contenedor', () => {
    assert.match(nginx, /resolver 127\.0\.0\.11/);
    assert.match(nginx, /set \$api_upstream http:\/\/api:3000;/);
    assert.doesNotMatch(nginx, /proxy_pass http:\/\/api:3000/);
    assert.equal((nginx.match(/proxy_pass \$api_upstream;/g) ?? []).length, 3);
  });
});
