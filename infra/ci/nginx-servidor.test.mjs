import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const conf = readFileSync(new URL('../docker/nginx.servidor.conf', import.meta.url), 'utf8');
const compose = readFileSync(new URL('../compose.servidor.yml', import.meta.url), 'utf8');
const cabeceras = readFileSync(new URL('../docker/cabeceras-seguridad.conf', import.meta.url), 'utf8');

test('[TC-1212][RNF-06] nginx guarda 3 s el semáforo público con un solo cálculo a la vez y sirve la copia si la API falla', () => {
  assert.match(conf, /proxy_cache_path\s+\/var\/cache\/nginx\/semaforo/);
  const bloque = /location = \/api\/v1\/publico\/semaforo \{[\s\S]*?\n  \}/.exec(conf)?.[0] ?? '';
  assert.match(bloque, /proxy_cache semaforo;/);
  assert.match(bloque, /proxy_cache_valid 200 3s;/);
  assert.match(bloque, /proxy_cache_lock on;/);
  assert.match(bloque, /proxy_cache_use_stale[^;]*error[^;]*timeout/);
  assert.doesNotMatch(conf.replace(bloque, ''), /proxy_cache semaforo/, 'solo el semáforo se guarda en caché: nada autenticado');
});

test('[TC-1213][RNF-01] nginx envía las cabeceras de seguridad, oculta su versión y el compose monta el archivo de cabeceras', () => {
  assert.match(conf, /server_tokens off;/);
  assert.match(conf, /include \/etc\/nginx\/snippets\/cabeceras-seguridad\.conf;/);
  for (const h of ['X-Frame-Options DENY', 'Content-Security-Policy', 'Permissions-Policy', 'Cross-Origin-Opener-Policy', 'X-Content-Type-Options nosniff']) assert.ok(cabeceras.includes(h), h);
  assert.match(compose, /cabeceras-seguridad\.conf:\/etc\/nginx\/snippets\/cabeceras-seguridad\.conf:ro/);
  assert.match(compose, /image: nginx:1\.28-alpine/);
});

test('[TC-1234][RNF-06] nginx comprime con gzip el JavaScript, los estilos y el JSON, y no las imágenes', () => {
  assert.match(conf, /gzip on;/);
  const tipos = /gzip_types ([^;]+);/.exec(conf)?.[1] ?? '';
  for (const t of ['text/css', 'application/javascript', 'application/json']) assert.ok(tipos.includes(t), t);
  assert.doesNotMatch(tipos, /image\/(png|jpeg|webp)/);
  assert.match(conf, /gzip_vary on;/);
});
