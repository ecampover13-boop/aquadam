import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { tiempoRecuperacion } from './recuperacion.mjs';

const serie = (...v) => v.map((ok, i) => ({ t: i * 500, ok }));

describe('Medición del tiempo de recuperación (RNF-05, RNF-12)', () => {
  it('[TC-1093][RNF-12] sin ninguna sonda fallida no hubo caída', () => {
    assert.deepEqual(tiempoRecuperacion(serie(true, true, true)), { cayo: false, caidoMs: 0, recuperado: true });
  });

  it('[TC-1094][RNF-12] el tiempo caído va de la primera sonda fallida a la primera de 5 correctas seguidas', () => {
    const r = tiempoRecuperacion(serie(true, false, false, true, true, true, true, true));
    assert.deepEqual(r, { cayo: true, caidoMs: 2 * 500, recuperado: true }); // cae en t=500 y se estabiliza en t=1500
  });

  it('[TC-1095][RNF-12] una sonda fallida interrumpe la racha y obliga a empezar de nuevo', () => {
    const r = tiempoRecuperacion(serie(false, true, true, false, true, true, true, true, true));
    assert.equal(r.caidoMs, 4 * 500);
  });

  it('[TC-1096][RNF-12] si nunca se estabiliza no se inventa un tiempo: queda sin recuperar', () => {
    assert.deepEqual(tiempoRecuperacion(serie(false, true, true, false)), { cayo: true, caidoMs: null, recuperado: false });
  });
});
