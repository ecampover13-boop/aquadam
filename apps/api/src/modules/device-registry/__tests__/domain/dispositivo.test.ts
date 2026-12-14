import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RegistroNonces, canalesAjenos, exigirActivo, siguienteVersion, validarCanalesUnicos } from '../../domain/dispositivo';

const activo = { codigo: 'ESP32-01', estado: 'ACTIVO' as const, claveVersion: 1 };
const revocado = { ...activo, estado: 'REVOCADO' as const };

test('[TC-1008][RN-D1][RF-15] un dispositivo revocado ya no envía datos y no puede rotar su clave', () => {
  assert.doesNotThrow(() => exigirActivo(activo));
  assert.throws(() => exigirActivo(revocado), { codigo: 'DISPOSITIVO_REVOCADO' });
  assert.throws(() => siguienteVersion(revocado), { codigo: 'DISPOSITIVO_REVOCADO' });
});

test('[TC-1009][RN-D3][RF-15] rotar la clave sube la versión', () => {
  assert.equal(siguienteVersion(activo), 2);
  assert.equal(siguienteVersion({ ...activo, claveVersion: 7 }), 8);
});

test('[TC-1010][RN-D2][RF-15] un dispositivo solo puede enviar lecturas de sus canales', () => {
  const propios = new Set(['NV-01', 'LL-01']);
  assert.deepEqual(canalesAjenos(['NV-01', 'LL-01', 'NV-01'], propios), []);
  assert.deepEqual(canalesAjenos(['NV-01', 'OTRO-9', 'OTRO-9'], propios), ['OTRO-9']);
});

test('[TC-1011][RF-15] los códigos de canal de un registro no se repiten (sin distinguir mayúsculas)', () => {
  assert.doesNotThrow(() => validarCanalesUnicos(['NV-01', 'LL-01']));
  assert.throws(() => validarCanalesUnicos(['NV-01', 'nv-01']), { codigo: 'DISPOSITIVO_DUPLICADO' });
});

test('[TC-1012][RN-D4][RF-15] un nonce solo vale una vez dentro de su ventana y se olvida al vencer', () => {
  const r = new RegistroNonces(120_000);
  assert.equal(r.usar('d1', 'n1', 1_000), true);
  assert.equal(r.usar('d1', 'n1', 2_000), false); // repetido
  assert.equal(r.usar('d2', 'n1', 2_000), true); // otro dispositivo
  assert.equal(r.usar('d1', 'n1', 1_000 + 120_001), true); // venció
});
