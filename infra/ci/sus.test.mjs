import { test } from 'node:test';
import assert from 'node:assert/strict';
import { puntajeSus, resumenSus } from '../../scripts/sus.mjs';

test('[TC-1205][RNF-07] SUS: las respuestas extremas dan 100 y 0, las neutras 50', () => {
  assert.equal(puntajeSus([5, 1, 5, 1, 5, 1, 5, 1, 5, 1]), 100);
  assert.equal(puntajeSus([1, 5, 1, 5, 1, 5, 1, 5, 1, 5]), 0);
  assert.equal(puntajeSus([3, 3, 3, 3, 3, 3, 3, 3, 3, 3]), 50);
});
test('[TC-1206][RNF-07] SUS: rechaza respuestas fuera de rango y calcula la media del grupo', () => {
  assert.throws(() => puntajeSus([6, 1, 5, 1, 5, 1, 5, 1, 5, 1]));
  assert.throws(() => puntajeSus([5, 1, 5]));
  const r = resumenSus('participante,rol,p1,p2,p3,p4,p5,p6,p7,p8,p9,p10\nA,INGENIERO,5,1,5,1,5,1,5,1,5,1\nB,OPERADOR,3,3,3,3,3,3,3,3,3,3\n');
  assert.equal(r.n, 2);
  assert.equal(r.media, 75);
});
