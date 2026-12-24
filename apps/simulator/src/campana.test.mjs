import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { simularFallos, aCsv, intervalosCaido, disponibilidadComponente, disponibilidadRedundante, simularOrdenes, tasaManual, wilson } from './campana.mjs';

const f = (componente, evento, tSimS, duracionS = null) => ({ componente, tipo: 'NIVEL', evento, modo: 'SIN_SENAL', tSimS, duracionS });

describe('Campaña controlada de confiabilidad (RNF-05)', () => {
  it('[TC-1089][RNF-05] la misma semilla produce los mismos datos y otra semilla produce datos distintos', () => {
    const a = aCsv(simularFallos({ horas: 200, semilla: 7 }).filas);
    assert.equal(a, aCsv(simularFallos({ horas: 200, semilla: 7 }).filas));
    assert.notEqual(a, aCsv(simularFallos({ horas: 200, semilla: 8 }).filas));
    assert.match(a, /^componente,tipo_componente,evento,modo_falla,t_sim_s,ts_real,duracion_s\n/);
  });

  it('[TC-1090][RNF-05] la disponibilidad de un componente descuenta lo caído y una falla sin reparar llega hasta el fin de la ventana', () => {
    const filas = [f('A', 'INICIO', 100), f('A', 'FIN', 300, 200), f('A', 'INICIO', 900)];
    assert.deepEqual(intervalosCaido(filas, 1000).get('A'), [[100, 300], [900, 1000]]);
    assert.equal(disponibilidadComponente(filas, 'A', 1000), 1 - 300 / 1000);
  });

  it('[TC-1091][RNF-05] una función con sensores redundantes solo está caída cuando todos lo están a la vez', () => {
    const filas = [f('A', 'INICIO', 100), f('A', 'FIN', 400, 300), f('B', 'INICIO', 300), f('B', 'FIN', 600, 300)];
    assert.equal(disponibilidadRedundante(filas, ['A', 'B'], 1000), 1 - 100 / 1000, 'solo se solapan de 300 a 400 s');
    assert.equal(disponibilidadRedundante(filas, ['A'], 1000), 1 - 300 / 1000, 'con un solo sensor coincide con el del componente');
    assert.equal(disponibilidadRedundante([], ['A', 'B'], 1000), 1);
  });

  it('[TC-1092][RNF-05] las órdenes suman el total, la tasa manual incluye pérdida de ACK y desvío, y el intervalo de Wilson la contiene', () => {
    const o = simularOrdenes({ ordenes: 500, semilla: 3 });
    assert.equal(o.OK + o.SIN_ACK + o.DESVIO, 500);
    const m = tasaManual(o);
    assert.equal(m.k, o.SIN_ACK + o.DESVIO);
    assert.ok(m.ic95[0] <= m.tasa && m.tasa <= m.ic95[1]);
    const ancho = (n) => { const [a, b] = wilson(n / 10, n); return b - a; };
    assert.ok(ancho(1000) < ancho(100), 'con más órdenes el intervalo se estrecha');
  });
});
