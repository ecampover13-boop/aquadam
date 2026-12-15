import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import { configurarProxy, saltosProxyConfianza } from '../../proxy';

// express no es dependencia directa: se toma el mismo que usa Nest (@nestjs/platform-express).
const requerirDesdeNest = createRequire(require.resolve('@nestjs/platform-express'));
const express = requerirDesdeNest('express') as typeof import('express');

/** RNF-06: detrás de nginx y el túnel cada visitante debe verse con su propia IP, sin poder suplantarla. */
async function ipVista(saltos: number | undefined, xff?: string): Promise<string> {
  const app = express();
  if (saltos !== undefined) configurarProxy(app, saltos);
  app.get('/', (req, res) => { res.send(req.ip); });
  const srv: Server = createServer(app);
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
  try {
    const { port } = srv.address() as { port: number };
    const r = await fetch(`http://127.0.0.1:${port}/`, { headers: xff ? { 'x-forwarded-for': xff } : {} });
    return await r.text();
  } finally {
    srv.close();
  }
}

describe('Proxy de confianza (RNF-06)', () => {
  it('[TC-1066][RNF-06] el valor por defecto es 0 y lo inválido se ignora', () => {
    assert.equal(saltosProxyConfianza(undefined), 0);
    for (const malo of ['', 'abc', '-1', '99', 'NaN']) assert.equal(saltosProxyConfianza(malo), 0, malo);
    assert.equal(saltosProxyConfianza('2'), 2);
  });

  it('[TC-1067][RNF-06] sin proxy de confianza se ignora X-Forwarded-For (no se puede suplantar la IP)', async () => {
    const ip = await ipVista(0, '9.9.9.9');
    assert.notEqual(ip, '9.9.9.9');
    assert.match(ip, /127\.0\.0\.1/);
  });

  it('[TC-1068][RNF-06] con 2 saltos (nginx + túnel) cada visitante se ve con su IP real', async () => {
    // cadena: cliente → túnel (añade 1.1.1.1) → nginx (añade 172.22.0.1) → API
    assert.equal(await ipVista(2, '203.0.113.7, 172.22.0.1'), '203.0.113.7');
    assert.equal(await ipVista(2, '203.0.113.8, 172.22.0.1'), '203.0.113.8');
  });

  it('[TC-1069][RNF-06] con 2 saltos, una cabecera falsa del cliente a la izquierda no cambia su IP real', async () => {
    assert.equal(await ipVista(2, '6.6.6.6, 203.0.113.7, 172.22.0.1'), '203.0.113.7');
  });
});
