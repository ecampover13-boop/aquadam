import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leer = (r) => readFileSync(new URL(`../../${r}`, import.meta.url), 'utf8');

test('[TC-1250][RNF-10] el despliegue en la nube funciona en ARM (imagen de PostGIS configurable), no abre puertos de entrada y crea los secretos sin versionarlos', () => {
  const compose = leer('infra/compose.servidor.yml');
  assert.match(compose, /image: \$\{POSTGIS_IMAGE:-postgis\/postgis:16-3\.4\}/);
  const sh = leer('infra/nube/desplegar.sh');
  assert.match(sh, /set -euo pipefail/);
  assert.match(sh, /aarch64.*imresamu\/postgis:16-3\.4|imresamu\/postgis:16-3\.4/s);
  assert.match(sh, /openssl rand -hex/);
  assert.match(sh, /--url http:\/\/localhost:8080/); // el túnel sale hacia Cloudflare: no se abren puertos
  assert.doesNotMatch(sh, /AquaDam-demo-2026/); // la clave de la nube es aleatoria, no la demo pública
  assert.match(sh, /--frozen-lockfile/);
  assert.match(leer('.gitignore'), /\.servidor\.env/);
});
