import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EJECUCIONES, EJECUCIONES_C02 } from '../../scripts/modelo-verificar.mjs';

const RAIZ = join(import.meta.dirname, '..', '..');
const leer = (r) => readFileSync(join(RAIZ, r), 'utf8').replace(/\r\n/g, '\n');

describe('Incidente REQ-C02 en el modelo formal', () => {
  it('[TC-1138][REQ-C02] cada ejecución del incidente tiene su cfg, usa el módulo extendido y los parámetros de LB-1', () => {
    const reglas = leer('apps/api/src/modules/gate-control/domain/model/reglas.ts');
    const v = (c) => Number(reglas.match(new RegExp(`${c}:\\s*(\\d+)`))[1]);
    assert.equal(EJECUCIONES_C02.length, 6);
    assert.ok(!EJECUCIONES_C02.some((e) => EJECUCIONES.some((b) => b.nombre === e.nombre)), 'no se mezclan con las de LB-1');
    for (const e of EJECUCIONES_C02) {
      assert.equal(e.modulo, 'GateControlEmergencia');
      const cfg = leer(`models/gate-control/${e.nombre}.cfg`);
      assert.match(cfg, new RegExp(`LIM = ${v('LIMITE_APERTURA_SIN_EVACUACION_PCT')}\\b`), e.nombre);
      assert.match(cfg, new RegExp(`PASO = ${v('PASO_MAXIMO_PCT')}\\b`), e.nombre);
      assert.match(cfg, /TOPE = 80/);
    }
  });

  it('[TC-1139][REQ-C02] el módulo de emergencia extiende al de LB-1 y no lo modifica', () => {
    const e = leer('models/gate-control/GateControlEmergencia.tla');
    assert.match(e, /EXTENDS GateControl\b/);
    assert.match(e, /SeguraE\(i\)/);
    assert.ok(!/MODULE GateControl -/.test(e));
    const base = leer('models/gate-control/GateControl.tla');
    assert.ok(!/emerg\b|emI\b|TOPE/.test(base), 'el modelo de la línea base no conoce la emergencia');
  });

  it('[TC-1140][REQ-C02] las seis ejecuciones dieron lo esperado y guardan su salida', () => {
    const resumen = JSON.parse(leer('docs/05-modelo-formal/resultados/resumen-c02.json'));
    assert.deepEqual(resumen.map((r) => r.nombre).sort(), EJECUCIONES_C02.map((e) => e.nombre).sort());
    for (const r of resumen) {
      assert.equal(r.cumple, true, r.nombre);
      assert.equal(r.resultado, EJECUCIONES_C02.find((e) => e.nombre === r.nombre).esperado, r.nombre);
      assert.ok(existsSync(join(RAIZ, `docs/05-modelo-formal/resultados/${r.nombre}.txt`)), r.nombre);
    }
    const por = Object.fromEntries(resumen.map((r) => [r.nombre, r]));
    assert.match(por['c02-contradiccion'].detalle, /P01_SeguraAlAvanzar/);
    assert.ok(por['c02-seguridad'].distintos > 1_000_000);
    assert.equal(por['c02-meta-paso-actual'].resultado, 'ok');
    assert.equal(por['c02-meta-paso-relajado'].resultado, 'violacion');
  });

  it('[TC-1141][REQ-C02] el documento del incidente declara las contradicciones, las decisiones aprobadas y dónde se implementaron', () => {
    const d = leer('docs/05-modelo-formal/incidente-req-c02.md');
    for (const x of ['Contradicción 1', 'Contradicción 2', 'D-1', 'D-2', 'D-3', 'D-4', '## 7. Implementación', 'aprobó el responsable', 'L-1']) assert.ok(d.includes(x), x);
    for (const e of EJECUCIONES_C02) assert.ok(d.includes(`\`${e.nombre}\``), `el documento no menciona ${e.nombre}`);
  });
});
