/**
 * Certificación Cleanroom por prueba estadística de uso (Fase 3). Ver docs/06-cleanroom/expediente-cleanroom.md.
 * La muestra grande (miles de corridas) se ejecuta con `pnpm cleanroom:certificar`; aquí corre una muestra más
 * chica en cada `pnpm test` y se comprueba que el motor SÍ detecta defectos (de lo contrario 0 fallos no probaría nada).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { confiabilidadCertificada, cotaSuperiorFallo, ejecutarUsoEstadistico, prng, type Mutante } from '../cleanroom/motor';

describe('Cleanroom: prueba estadística de uso del agregado Maniobra', () => {
  it('[TC-1110][RF-06][RN-02] 2000 usos aleatorios del modelo de uso: el dominio coincide con el oráculo de la especificación (0 fallos)', () => {
    const r = ejecutarUsoEstadistico({ semilla: 20261224, corridas: 2000 });
    assert.equal(r.fallos, 0, JSON.stringify(r.primerosFallos, null, 1));
    assert.ok(r.operaciones > 10_000, 'la muestra debe tener miles de operaciones');
    assert.ok(r.aceptadas > 1000 && r.rechazadas > 1000, 'la muestra debe ejercitar tanto aceptaciones como rechazos');
  });

  it('[TC-1111][RF-06] el modelo de uso visita los 9 estados y cubre las 12 transiciones de la tabla', () => {
    const r = ejecutarUsoEstadistico({ semilla: 7, corridas: 3000 });
    assert.equal(r.estadosVisitados.length, 9, r.estadosVisitados.join(','));
    const entreEstados = r.transicionesCubiertas.filter((t) => !t.startsWith('NINGUNA>'));
    assert.equal(entreEstados.length, r.transicionesPosibles, `cubiertas ${entreEstados.length} de ${r.transicionesPosibles}`);
  });

  it('[TC-1112][RF-06] la muestra es reproducible: la misma semilla produce exactamente el mismo resultado', () => {
    const a = ejecutarUsoEstadistico({ semilla: 99, corridas: 300 });
    const b = ejecutarUsoEstadistico({ semilla: 99, corridas: 300 });
    assert.deepEqual(a, b);
    const c = ejecutarUsoEstadistico({ semilla: 100, corridas: 300 });
    assert.notDeepEqual(a.porOperacion, c.porOperacion);
    const x = prng(5); const y = prng(5);
    assert.equal(x(), y());
  });

  const MUTANTES: [Mutante, string][] = [
    ['vigencia-inclusiva', 'RN-05 con 15:00 exactos aceptado (el defecto H-01 que existió)'],
    ['paso-cero', 'RN-04 sin rechazar el objetivo igual a la apertura actual'],
    ['limite-inclusivo', 'RN-02 con ≥ 40 en vez de > 40'],
    ['sin-segregacion', 'RN-06 eliminada'],
    ['ack-sin-comparar', 'ACK dado por bueno sin comparar la apertura'],
  ];
  for (const [mutante, descripcion] of MUTANTES) {
    it(`[TC-1113][RF-06] el motor detecta el defecto «${mutante}»: ${descripcion}`, () => {
      const r = ejecutarUsoEstadistico({ semilla: 20261224, corridas: 2000, mutante });
      assert.ok(r.fallos > 0, `el motor no detectó ${mutante}: una certificación con 0 fallos no probaría nada`);
    });
  }

  it('[TC-1114][RNF-05] la cota estadística coincide con la fórmula exacta: con 0 fallos en n unidades, confiabilidad ≥ 0.05^(1/n)', () => {
    for (const n of [100, 2000, 20000]) {
      const esperado = Math.pow(0.05, 1 / n);
      assert.ok(Math.abs(confiabilidadCertificada(0, n) - esperado) < 1e-9, `n=${n}`);
    }
    // Con 1 fallo en 100 unidades la cota superior al 95 % es 4.66 % (tabla de Clopper-Pearson unilateral).
    assert.ok(Math.abs(cotaSuperiorFallo(1, 100) - 0.0466) < 0.0005);
    assert.ok(cotaSuperiorFallo(0, 5000) < cotaSuperiorFallo(0, 500), 'más muestra, cota más estrecha');
  });

  it('[TC-1195][REQ-C02][RN-02] 2000 usos con emergencias declaradas o caducadas: el dominio coincide con el oráculo (0 fallos)', () => {
    const r = ejecutarUsoEstadistico({ semilla: 20261226, corridas: 2000, conEmergencias: true });
    assert.equal(r.fallos, 0, JSON.stringify(r.primerosFallos, null, 1));
    assert.ok(r.operaciones > 10_000 && r.aceptadas > 1000 && r.rechazadas > 1000);
  });

  for (const m of ['sin-tope-emergencia', 'sin-vigencia-emergencia'] as const) {
    it(`[TC-1196][REQ-C02] el motor detecta el defecto inyectado en el oráculo de emergencia: ${m}`, () => {
      const r = ejecutarUsoEstadistico({ semilla: 20261226, corridas: 2000, conEmergencias: true, mutante: m });
      assert.ok(r.fallos > 0, `el mutante ${m} no fue detectado`);
    });
  }
});
