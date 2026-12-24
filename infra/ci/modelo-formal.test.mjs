import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EJECUCIONES, ESTADOS_ALCANZABLES, interpretar, limpiar } from '../../scripts/modelo-verificar.mjs';
import { TLA, huella } from '../../scripts/instalar-tla.mjs';

const RAIZ = join(import.meta.dirname, '..', '..');
const leer = (ruta) => readFileSync(join(RAIZ, ruta), 'utf8').replace(/\r\n/g, '\n');
const tla = leer('models/gate-control/GateControl.tla');

/** Lee la tabla TRANSICIONES del código: { estado: [destinos] }. */
function transicionesDelCodigo() {
  const f = leer('apps/api/src/modules/gate-control/domain/model/maniobra-estado.ts');
  const bloque = f.slice(f.indexOf('export const TRANSICIONES'), f.indexOf('};', f.indexOf('export const TRANSICIONES')));
  const res = {};
  for (const m of bloque.matchAll(/^\s+([A-Z_]+): \[([^\]]*)\]/gm)) res[m[1]] = m[2].split(',').map((s) => s.trim().replaceAll("'", '')).filter(Boolean).sort();
  return res;
}

/** Lee la función Trans del modelo (sin la creación desde NINGUNA). */
function transicionesDelModelo() {
  const bloque = tla.slice(tla.indexOf('Trans == '), tla.indexOf('Abs(x)'));
  const res = {};
  for (const m of bloque.matchAll(/e = "([A-Z_]+)"\s+-> \{([^}]*)\}/g)) res[m[1]] = m[2].split(',').map((s) => s.trim().replaceAll('"', '')).filter(Boolean).sort();
  return res;
}

describe('Modelo formal TLA+ del proceso crítico (Fase 5)', () => {
  it('[TC-1105][RF-06] los estados y las transiciones del modelo son los de maniobra-estado.ts', () => {
    const codigo = transicionesDelCodigo();
    const modelo = transicionesDelModelo();
    for (const [estado, destinos] of Object.entries(codigo)) {
      if (destinos.length === 0) continue; // los terminales son el caso OTHER del modelo
      assert.deepEqual(modelo[estado], destinos, `transiciones de ${estado}`);
    }
    assert.deepEqual(modelo.NINGUNA, ['SOLICITADA'], 'creación de la maniobra');
    const terminales = Object.entries(codigo).filter(([, d]) => d.length === 0).map(([e]) => e).sort();
    const declarados = [...tla.match(/Terminales == \{([^}]*)\}/)[1].matchAll(/"([A-Z_]+)"/g)].map((m) => m[1]).sort();
    assert.deepEqual(declarados, terminales);
    assert.deepEqual([...ESTADOS_ALCANZABLES].sort(), Object.keys(codigo).sort(), 'se verifica la alcanzabilidad de cada estado');
  });

  it('[TC-1106][RF-05] los parámetros de los modelos coinciden con REGLAS_MANIOBRA y todas las ejecuciones tienen su cfg', () => {
    const reglas = leer('apps/api/src/modules/gate-control/domain/model/reglas.ts');
    const v = (clave) => Number(reglas.match(new RegExp(`${clave}:\\s*(\\d+)`))[1]);
    for (const e of EJECUCIONES) {
      const cfg = leer(`models/gate-control/${e.nombre}.cfg`);
      assert.match(cfg, new RegExp(`LIM = ${v('LIMITE_APERTURA_SIN_EVACUACION_PCT')}\\b`), e.nombre);
      assert.match(cfg, new RegExp(`PASO = ${v('PASO_MAXIMO_PCT')}\\b`), e.nombre);
      assert.match(cfg, /VIG = 2/);
    }
    assert.ok(EJECUCIONES.some((e) => e.esperado === 'violacion' && e.nombre.startsWith('mutante-')), 'hay mutantes que demuestran que las propiedades detectan errores');
  });

  it('[TC-1107][RNF-13] el resumen guardado es el de la última ejecución completa y todas dieron lo esperado', () => {
    const resumen = JSON.parse(leer('docs/05-modelo-formal/resultados/resumen.json'));
    assert.deepEqual(resumen.map((r) => r.nombre).sort(), EJECUCIONES.map((e) => e.nombre).sort());
    for (const r of resumen) {
      assert.equal(r.cumple, true, r.nombre);
      assert.equal(r.resultado, EJECUCIONES.find((e) => e.nombre === r.nombre).esperado, r.nombre);
      assert.ok(existsSync(join(RAIZ, `docs/05-modelo-formal/resultados/${r.nombre}.txt`)), `falta la salida de ${r.nombre}`);
    }
    assert.ok(resumen.find((r) => r.nombre === 'seguridad-tres-maniobras').distintos > 1_000_000);
  });

  it('[TC-1108][RNF-13] TLC se instala con versión y huella SHA-256 fijadas, y el binario no se versiona', () => {
    assert.match(TLA.sha256, /^[0-9a-f]{64}$/);
    assert.equal(huella(Buffer.from('')), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    assert.match(leer('.gitignore'), /^tools\/$/m);
  });

  it('[TC-1109][RNF-13] la interpretación de la salida de TLC distingue éxito, violación y error', () => {
    const ok = 'Model checking completed. No error has been found.\n656780 states generated, 194068 distinct states found, 0 states left on queue.\nThe depth of the complete state graph search is 21.';
    assert.deepEqual(interpretar(ok), { resultado: 'ok', detalle: '', generados: 656780, distintos: 194068, profundidad: 21, pasosContraejemplo: 0 });
    const viol = 'Error: Invariant Inseguro_L1 is violated.\nState 1: <Initial predicate>\nState 2: <x>\nState 3: <y>';
    assert.equal(interpretar(viol).resultado, 'violacion');
    assert.equal(interpretar(viol).pasosContraejemplo, 3);
    assert.equal(interpretar('Error: Temporal property P08 was violated.').resultado, 'violacion');
    assert.equal(interpretar('Error: Parsing or semantic analysis failed.').resultado, 'error');
    assert.ok(!limpiar(`ruta ${RAIZ}/x`).includes(RAIZ));
  });
});
