import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { limiteGlobalPorMin, limitePorRuta } from '../../limite-tasa';

describe('Límite de tasa configurable (RNF-06)', () => {
  it('[TC-1059][RNF-06] sin configurar se conservan 300 global, 120 semáforo y 600 ingesta', () => {
    assert.equal(limiteGlobalPorMin(undefined), 300);
    assert.equal(limitePorRuta(120, undefined), 120);
    assert.equal(limitePorRuta(600, undefined), 600);
  });

  it('[TC-1060][RNF-06] un valor inválido o menor que 1 vuelve al valor por defecto', () => {
    for (const malo of ['', 'abc', '0', '-5', 'NaN']) assert.equal(limiteGlobalPorMin(malo), 300, malo);
  });

  it('[TC-1061][RNF-06] un límite alto escala los límites por ruta en la misma proporción', () => {
    assert.equal(limiteGlobalPorMin('30000'), 30000);
    assert.equal(limitePorRuta(120, '30000'), 12000);
    assert.equal(limitePorRuta(600, '30000'), 60000);
    assert.equal(limitePorRuta(120, '150'), 60);
  });
});
