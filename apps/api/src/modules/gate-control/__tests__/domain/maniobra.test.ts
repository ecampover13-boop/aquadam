/**
 * Pruebas de DOMINIO del proceso crítico (RF-06). Sin base de datos, sin HTTP, sin mocks.
 * Cada test lleva el ID del caso de prueba y del requisito: `pnpm trace:matrix` los recoge.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Maniobra } from '../../domain/model/maniobra';
import { Compuerta } from '../../domain/model/compuerta';
import { AperturaPct } from '../../domain/model/apertura-pct';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import { ING_A, ING_B, OPERADOR, ADMIN } from '../fakes';

const T0 = new Date('2026-12-06T10:00:00Z');
const min = (n: number) => new Date(T0.getTime() + n * 60_000);

function compuerta(aperturaPct = 30, estado: 'OPERATIVA' | 'FUERA_SERVICIO' = 'OPERATIVA') {
  return Compuerta.reconstituir({
    id: 'cmp-1', codigo: 'RC-CA1', embalseId: 'emb-1', apertura: AperturaPct.de(aperturaPct), estado,
    anchoM: 12, alturaMaxM: 8, cotaUmbralM: 100, coefDescarga: 0.61, version: 0,
  });
}

function solicitar(objetivo: number, evacuacionConfirmada = false, c = compuerta()) {
  return Maniobra.solicitar({
    id: 'man-1', compuerta: c, aperturaObjetivoPct: objetivo, justificacion: 'Descenso preventivo por crecida',
    idempotencyKey: 'k-1', solicitante: ING_A, contexto: { evacuacionConfirmada, ahora: T0 },
  });
}

function codigoDe(fn: () => unknown): string {
  try {
    fn();
  } catch (e) {
    assert.ok(e instanceof DomainError, `Se esperaba DomainError y llegó ${e}`);
    return e.codigo;
  }
  assert.fail('Se esperaba un error de dominio');
}

describe('AperturaPct', () => {
  it('[TC-001][RN-01] acepta enteros 0..100 y rechaza el resto', () => {
    for (const v of [0, 1, 40, 100]) assert.equal(AperturaPct.de(v).valor, v);
    for (const v of [-1, 101, 40.5, Number.NaN]) assert.equal(codigoDe(() => AperturaPct.de(v)), 'APERTURA_FUERA_DE_RANGO');
  });
});

describe('Solicitud de maniobra', () => {
  it('[TC-010][RF-06] crea la maniobra en SOLICITADA con la apertura actual como anterior', () => {
    const m = solicitar(45, true);
    assert.equal(m.estado, 'SOLICITADA');
    assert.equal(m.aperturaAnterior.valor, 30);
    assert.equal(m.aperturaObjetivo.valor, 45);
    assert.deepEqual(m.extraerEventos().map((e) => e.tipo), ['ManiobraCambioEstado']);
  });

  it('[TC-011][RN-02][REQ-C01] rechaza superar 40 % sin evacuación confirmada', () => {
    assert.equal(codigoDe(() => solicitar(45, false)), 'APERTURA_EXCEDE_LIMITE_SIN_EVACUACION');
  });

  it('[TC-012][RN-02] el límite es estricto: 40 % exacto se permite sin evacuación', () => {
    assert.equal(solicitar(40, false).estado, 'SOLICITADA');
  });

  it('[TC-013][RN-02] con evacuación confirmada se permite superar 40 %', () => {
    assert.equal(solicitar(50, true, compuerta(30)).estado, 'SOLICITADA');
  });

  it('[TC-014][RN-04] rechaza variaciones de más de 20 puntos en una sola maniobra', () => {
    assert.equal(codigoDe(() => solicitar(51, true, compuerta(30))), 'PASO_MAXIMO_EXCEDIDO');
    assert.equal(codigoDe(() => solicitar(9, true, compuerta(30))), 'PASO_MAXIMO_EXCEDIDO');
  });

  it('[TC-015][RN-04] rechaza una maniobra sin cambio de apertura', () => {
    assert.equal(codigoDe(() => solicitar(30)), 'SIN_CAMBIO_DE_APERTURA');
  });

  it('[TC-016][RN-13] rechaza maniobras sobre una compuerta fuera de servicio', () => {
    assert.equal(codigoDe(() => solicitar(35, false, compuerta(30, 'FUERA_SERVICIO'))), 'COMPUERTA_FUERA_DE_SERVICIO');
  });
});

describe('Autorización', () => {
  it('[TC-020][RN-06] quien solicita no puede autorizar', () => {
    const m = solicitar(35);
    m.registrarSimulacion(350, T0);
    assert.equal(codigoDe(() => m.autorizar(ING_A, { evacuacionConfirmada: false, ahora: min(1) })), 'SEGREGACION_FUNCIONES');
    assert.equal(m.estado, 'SIMULADA');
  });

  it('[TC-021][RN-05] sin simulación no se puede autorizar', () => {
    const m = solicitar(35);
    assert.equal(codigoDe(() => m.autorizar(ING_B, { evacuacionConfirmada: false, ahora: min(1) })), 'TRANSICION_INVALIDA');
  });

  it('[TC-022][RN-05] una simulación de más de 15 minutos está vencida', () => {
    const m = solicitar(35);
    m.registrarSimulacion(350, T0);
    assert.equal(codigoDe(() => m.autorizar(ING_B, { evacuacionConfirmada: false, ahora: min(16) })), 'SIMULACION_REQUERIDA');
    m.registrarSimulacion(350, min(16)); // re-simular la deja vigente
    m.autorizar(ING_B, { evacuacionConfirmada: false, ahora: min(17) });
    assert.equal(m.estado, 'AUTORIZADA');
  });

  it('[TC-1100][RN-05] la frontera es estricta: con 14 min 59 s la simulación vale y con 15 min exactos está vencida', () => {
    const m = solicitar(35);
    m.registrarSimulacion(350, T0);
    const en = (ms: number) => new Date(T0.getTime() + ms);
    assert.equal(codigoDe(() => m.autorizar(ING_B, { evacuacionConfirmada: false, ahora: en(15 * 60_000) })), 'SIMULACION_REQUERIDA');
    m.autorizar(ING_B, { evacuacionConfirmada: false, ahora: en(15 * 60_000 - 1000) });
    assert.equal(m.estado, 'AUTORIZADA');
  });

  it('[TC-023][RN-02] si la evacuación se revocó después de solicitar, no se autoriza (TOCTOU)', () => {
    const m = solicitar(45, true);
    m.registrarSimulacion(450, T0);
    assert.equal(
      codigoDe(() => m.autorizar(ING_B, { evacuacionConfirmada: false, ahora: min(1) })),
      'APERTURA_EXCEDE_LIMITE_SIN_EVACUACION',
    );
  });
});

describe('Ejecución y respaldo manual', () => {
  function autorizada(objetivo = 35, evac = false) {
    const c = compuerta(30);
    const m = solicitar(objetivo, evac, c);
    m.registrarSimulacion(objetivo * 10, T0);
    m.autorizar(ING_B, { evacuacionConfirmada: evac, ahora: min(1) });
    return { m, c };
  }

  it('[TC-030][RF-06] el ACK correcto ejecuta la maniobra y mueve la compuerta', () => {
    const { m, c } = autorizada();
    m.iniciarEjecucion(c, { evacuacionConfirmada: false, ahora: min(2) });
    assert.equal(c.estado, 'EN_MANIOBRA');
    m.confirmarEjecucion(c, 35, min(2));
    assert.equal(m.estado, 'EJECUTADA');
    assert.equal(c.apertura.valor, 35);
    assert.equal(c.estado, 'OPERATIVA');
  });

  it('[TC-031][RN-02] última verificación al ejecutar: evacuación revocada bloquea la orden', () => {
    const { m, c } = autorizada(45, true);
    assert.equal(
      codigoDe(() => m.iniciarEjecucion(c, { evacuacionConfirmada: false, ahora: min(2) })),
      'APERTURA_EXCEDE_LIMITE_SIN_EVACUACION',
    );
    assert.equal(c.estado, 'OPERATIVA', 'la compuerta no debe quedar reservada');
  });

  it('[TC-032][RN-14] un ACK con apertura distinta al objetivo no se da por bueno: pasa a manual', () => {
    const { m, c } = autorizada();
    m.iniciarEjecucion(c, { evacuacionConfirmada: false, ahora: min(2) });
    m.confirmarEjecucion(c, 33, min(2));
    assert.equal(m.estado, 'REQUIERE_MANUAL');
    assert.equal(m.modo, 'MANUAL_RESPALDO');
    assert.equal(c.apertura.valor, 30, 'la apertura registrada no cambia hasta la verificación física');
  });

  it('[TC-033][RN-14][RNF-12] detecta la falta de ACK pasado el tiempo límite', () => {
    const { m, c } = autorizada();
    m.iniciarEjecucion(c, { evacuacionConfirmada: false, ahora: min(2) });
    assert.equal(m.sinAckDesdeHace(new Date(min(2).getTime() + 29_000), 30), false);
    assert.equal(m.sinAckDesdeHace(new Date(min(2).getTime() + 30_000), 30), true);
  });

  it('[TC-034][RF-06] el operador confirma la apertura manual con la apertura física verificada', () => {
    const { m, c } = autorizada();
    m.iniciarEjecucion(c, { evacuacionConfirmada: false, ahora: min(2) });
    m.marcarRequiereManual('Sin ACK', min(3));
    m.confirmarManual(c, OPERADOR, 34, 'Volante girado, regla graduada marca 34', min(20));
    assert.equal(m.estado, 'CONFIRMADA_MANUAL');
    assert.equal(c.apertura.valor, 34);
    assert.match(m.snapshot().motivo!, /DISCREPANCIA/);
  });
});

describe('Acciones permitidas (lo que la interfaz puede mostrar)', () => {
  it('[TC-040][RF-02][RN-06] cada rol ve solo sus acciones y el solicitante no ve AUTORIZAR', () => {
    assert.deepEqual(Maniobra.accionesPara('SIMULADA', ING_A.id, ING_A), ['SIMULAR', 'CANCELAR']);
    assert.deepEqual(Maniobra.accionesPara('SIMULADA', ING_A.id, ING_B), ['SIMULAR', 'AUTORIZAR', 'RECHAZAR', 'CANCELAR']);
    assert.deepEqual(Maniobra.accionesPara('SIMULADA', ING_A.id, ADMIN), [], 'ADMIN no opera compuertas');
    assert.deepEqual(Maniobra.accionesPara('REQUIERE_MANUAL', ING_A.id, OPERADOR), ['CONFIRMAR_MANUAL']);
    assert.deepEqual(Maniobra.accionesPara('EJECUTADA', ING_A.id, ING_B), []);
  });
});
