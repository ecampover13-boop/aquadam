/**
 * Congela la máquina de estados (RF-06). Si alguien cambia TRANSICIONES, este test falla y obliga a:
 *  1) actualizar el modelo formal en models/gate-control, 2) registrar el cambio (RFC), 3) actualizar este test.
 * Además verifica propiedades estructurales que el modelo formal también debe cumplir.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ESTADOS_ACTIVOS, ESTADOS_TERMINALES, TRANSICIONES, type EstadoManiobra } from '../../domain/model/maniobra-estado';
import { ESTADOS_MANIOBRA } from '../../../../../../../packages/contracts/src/enums';

describe('Máquina de estados de la maniobra', () => {
  it('[TC-050][RF-06] la tabla de transiciones es exactamente la especificada', () => {
    assert.deepEqual(TRANSICIONES, {
      SOLICITADA: ['SIMULADA', 'RECHAZADA', 'CANCELADA'],
      SIMULADA: ['SIMULADA', 'AUTORIZADA', 'RECHAZADA', 'CANCELADA'],
      AUTORIZADA: ['EN_EJECUCION', 'CANCELADA'],
      EN_EJECUCION: ['EJECUTADA', 'REQUIERE_MANUAL'],
      REQUIERE_MANUAL: ['CONFIRMADA_MANUAL'],
      EJECUTADA: [],
      CONFIRMADA_MANUAL: [],
      RECHAZADA: [],
      CANCELADA: [],
    });
  });

  it('[TC-051][RF-06] dominio, contratos y BD usan el mismo conjunto de estados', () => {
    assert.deepEqual(Object.keys(TRANSICIONES).sort(), [...ESTADOS_MANIOBRA].sort());
  });

  it('[TC-052][RF-06] todo estado es alcanzable desde SOLICITADA (no hay estados inaccesibles)', () => {
    const vistos = new Set<EstadoManiobra>(['SOLICITADA']);
    const cola: EstadoManiobra[] = ['SOLICITADA'];
    while (cola.length) for (const s of TRANSICIONES[cola.shift()!]) if (!vistos.has(s)) {
        vistos.add(s);
        cola.push(s);
      }
    assert.deepEqual([...vistos].sort(), Object.keys(TRANSICIONES).sort());
  });

  it('[TC-053][RF-06] desde todo estado activo se puede llegar a un estado terminal (no hay bloqueos)', () => {
    for (const inicio of ESTADOS_ACTIVOS) {
      const vistos = new Set<EstadoManiobra>([inicio]);
      const cola = [inicio];
      while (cola.length) for (const s of TRANSICIONES[cola.shift()!]) if (!vistos.has(s)) {
        vistos.add(s);
        cola.push(s);
      }
      assert.ok([...vistos].some((s) => ESTADOS_TERMINALES.includes(s)), `${inicio} no alcanza un terminal`);
    }
  });

  it('[TC-054][RN-03] activos y terminales particionan el conjunto de estados', () => {
    const todos = Object.keys(TRANSICIONES);
    assert.equal(ESTADOS_ACTIVOS.length + ESTADOS_TERMINALES.length, todos.length);
    assert.ok(ESTADOS_ACTIVOS.every((e) => !ESTADOS_TERMINALES.includes(e)));
  });

  it('[TC-055][RNF-12] una vez en ejecución, no se puede cancelar: solo terminar o pasar a manual', () => {
    assert.deepEqual(TRANSICIONES.EN_EJECUCION, ['EJECUTADA', 'REQUIERE_MANUAL']);
  });
});
