import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { leerFallos, calcularConfiabilidad, tabla } from './confiabilidad.mjs';

const CSV = `componente,tipo_componente,evento,modo_falla,t_sim_s,ts_real,duracion_s
RC-NIV-01,NIVEL,INICIO,CONGELADO,3600,2026-12-06T10:00:00Z,
RC-NIV-01,NIVEL,FIN,CONGELADO,4200,2026-12-06T10:10:00Z,600
RC-NIV-01,NIVEL,INICIO,FUERA_DE_RANGO,7200,2026-12-06T11:00:00Z,
RC-NIV-01,NIVEL,FIN,FUERA_DE_RANGO,7800,2026-12-06T11:10:00Z,600
RC-LLU-01,LLUVIA,INICIO,SIN_SENAL,36000,2026-12-06T20:00:00Z,
`;

describe('Confiabilidad desde fallos.csv (RNF-05)', () => {
  it('[TC-1041][RNF-05] lee el CSV del simulador', () => {
    const filas = leerFallos(CSV);
    assert.equal(filas.length, 5);
    assert.deepEqual(filas[1], { componente: 'RC-NIV-01', tipo: 'NIVEL', evento: 'FIN', modo: 'CONGELADO', tSimS: 4200, duracionS: 600 });
    assert.equal(filas[0].duracionS, null);
  });

  it('[TC-1042][RNF-05] MTTR, MTTF y MTBF de un componente con dos fallos reparados', () => {
    const nivel = calcularConfiabilidad(leerFallos(CSV), 36000).find((r) => r.componente === 'RC-NIV-01');
    assert.equal(nivel.componente, 'RC-NIV-01');
    assert.equal(nivel.fallos, 2);
    assert.equal(nivel.mttrMin, 10); // (600 + 600) / 2 = 600 s
    assert.equal(nivel.mttfH, (36000 - 1200) / 2 / 3600); // 17400 s en servicio por fallo
    assert.equal(nivel.mtbfH, (17400 + 600) / 3600);
  });

  it('[TC-1043][RNF-05] un fallo sin reparar da MTTF pero no MTTR ni MTBF', () => {
    const lluvia = calcularConfiabilidad(leerFallos(CSV), 36000).find((r) => r.componente === 'RC-LLU-01');
    assert.equal(lluvia.fallos, 1);
    assert.equal(lluvia.mttrMin, null);
    assert.equal(lluvia.mtbfH, null);
    assert.equal(lluvia.mttfH, 10); // 36000 s / 1 fallo
  });

  it('[TC-1044][RNF-05] sin ventana explícita usa el último instante registrado y la tabla lista a todos', () => {
    const r = calcularConfiabilidad(leerFallos(CSV));
    assert.equal(r.find((x) => x.componente === 'RC-LLU-01').mttfH, 10);
    const t = tabla(r);
    assert.match(t, /RC-NIV-01/);
    assert.match(t, /MTBF \(h\)/);
  });
});
