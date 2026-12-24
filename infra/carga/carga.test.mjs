import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { percentil, resumir, medir, veredicto, UMBRALES } from './carga.mjs';

describe('Prueba de carga (RNF-06)', () => {
  it('[TC-1045][RNF-06] el umbral es p95 < 300 ms (semáforo) y < 200 ms (ingesta)', () => {
    assert.equal(UMBRALES.semaforoP95Ms, 300);
    assert.equal(UMBRALES.ingestaP95Ms, 200);
  });

  it('[TC-1046][RNF-06] percentil por rango más cercano', () => {
    const v = Array.from({ length: 100 }, (_, i) => i + 1);
    assert.equal(percentil(v, 50), 50);
    assert.equal(percentil(v, 95), 95);
    assert.equal(percentil(v, 99), 99);
    assert.equal(percentil([], 95), null);
    assert.equal(percentil([7], 95), 7);
  });

  it('[TC-1047][RNF-06] el veredicto exige p95 bajo el umbral y menos de 1 % de errores', () => {
    assert.equal(veredicto(resumir([100, 120, 150], 0, 1), 300), 'CUMPLE');
    assert.equal(veredicto(resumir([100, 400, 500, 600], 0, 1), 300), 'NO CUMPLE');
    assert.equal(veredicto(resumir([10, 10], 5, 1), 300), 'NO CUMPLE');
    assert.equal(veredicto(resumir([], 3, 1), 300), 'NO CUMPLE');
  });

  describe('contra un servidor local', () => {
    let srv; let puerto;
    before(async () => {
      srv = createServer((req, res) => { res.writeHead(req.url === '/mal' ? 500 : 200); res.end('{}'); });
      await new Promise((r) => srv.listen(0, '127.0.0.1', r));
      puerto = srv.address().port;
    });
    after(() => srv.close());

    it('[TC-1048][RNF-06] mide con varios usuarios virtuales a la vez y cuenta errores', async () => {
      const bien = await medir({ vu: 10, segundos: 0.4, peticion: async () => (await fetch(`http://127.0.0.1:${puerto}/`)).ok });
      assert.ok(bien.peticiones > 10, `peticiones: ${bien.peticiones}`);
      assert.equal(bien.errores, 0);
      assert.ok(bien.p95 < UMBRALES.semaforoP95Ms);
      const mal = await medir({ vu: 3, segundos: 0.2, peticion: async () => (await fetch(`http://127.0.0.1:${puerto}/mal`)).ok });
      assert.equal(mal.pctErrores, 100);
      assert.equal(veredicto(mal, 300), 'NO CUMPLE');
    });
  });
});
