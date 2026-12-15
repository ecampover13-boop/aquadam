import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { sondear, resumen, leerMuestras, formatear, OBJETIVO_PCT } from './disponibilidad.mjs';

describe('Monitor de disponibilidad (RNF-04)', () => {
  it('[TC-1049][RNF-04] el objetivo es 99,5 % y 1 caída en 200 muestras lo cumple justo', () => {
    assert.equal(OBJETIVO_PCT, 99.5);
    const m = Array.from({ length: 200 }, (_, i) => ({ ok: i !== 0 }));
    const r = resumen(m);
    assert.equal(r.disponibilidadPct, 99.5);
    assert.equal(r.cumple, true);
    assert.equal(r.caidoMin, 0.5); // 1 muestra × 30 s
  });

  it('[TC-1050][RNF-04] 2 caídas en 200 muestras no cumplen; sin muestras no hay veredicto', () => {
    const m = Array.from({ length: 200 }, (_, i) => ({ ok: i > 1 }));
    assert.equal(resumen(m).cumple, false);
    assert.match(formatear(resumen(m)), /NO CUMPLE/);
    assert.equal(resumen([]).disponibilidadPct, null);
    assert.equal(resumen([]).cumple, false);
  });

  it('[TC-1051][RNF-04] lee el archivo JSONL e ignora líneas dañadas', () => {
    const t = '{"ok":true}\nbasura\n{"ok":false}\n\n';
    assert.equal(leerMuestras(t).length, 2);
  });

  describe('sondeo de /health/live', () => {
    let srv; let puerto; let modo = 200;
    before(async () => {
      srv = createServer((req, res) => {
        if (req.url !== '/health/live') { res.writeHead(404); return res.end(); }
        if (modo === 'colgado') return; // no responde
        res.writeHead(modo); res.end('{}');
      });
      await new Promise((r) => srv.listen(0, '127.0.0.1', r));
      puerto = srv.address().port;
    });
    after(() => srv.closeAllConnections() || srv.close());

    it('[TC-1052][RNF-04] HTTP 200 es disponible; 503, timeout y red caída no lo son', async () => {
      const url = `http://127.0.0.1:${puerto}`;
      modo = 200;
      assert.equal((await sondear(url)).ok, true);
      modo = 503;
      const m503 = await sondear(url);
      assert.equal(m503.ok, false);
      assert.equal(m503.estado, 503);
      modo = 'colgado';
      assert.equal((await sondear(url, undefined, 150)).estado, 'TIMEOUT');
      const caido = await sondear('http://127.0.0.1:1');
      assert.equal(caido.ok, false);
      assert.equal(caido.estado, 'SIN_RESPUESTA');
    });
  });
});
