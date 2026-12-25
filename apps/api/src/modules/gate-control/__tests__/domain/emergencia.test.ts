/**
 * REQ-C02 — Apertura de emergencia al 80 %. Pruebas de DOMINIO de la regla revisada (modelo `SeguraE`)
 * y de la emergencia. Cada decisión D-1 a D-4 de docs/05-modelo-formal/incidente-req-c02.md tiene su prueba.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import { AperturaPct } from '../../domain/model/apertura-pct';
import { EmergenciaEstructural } from '../../domain/model/emergencia';
import { Maniobra } from '../../domain/model/maniobra';
import { REGLAS_MANIOBRA } from '../../domain/model/reglas';
import { exigirAperturaSegura } from '../../domain/policies/limite-apertura.policy';
import { exigirPasoMaximo } from '../../domain/policies/paso-maximo.policy';
import { ADMIN, ING_A, ING_B, OPERADOR, CompuertasEnMemoria } from '../fakes';

const ap = (n: number) => AperturaPct.de(n);
const codigo = (f: () => unknown): string => {
  try { f(); } catch (e) { assert.ok(e instanceof DomainError); return e.codigo; }
  return assert.fail('Se esperaba un error de dominio');
};
const T0 = new Date('2026-12-24T10:00:00Z');

describe('REQ-C02 · regla revisada de apertura segura (SeguraE)', () => {
  const s = (o: Partial<Parameters<typeof exigirAperturaSegura>[1]> = {}) => ({ evacuacionConfirmada: false, esEmergencia: false, emergenciaVigente: false, ...o });

  it('[TC-1142][REQ-C02][RN-02] hasta 40 % no pide nada y una maniobra ordinaria sigue sin poder pasar de 40 % sin evacuación', () => {
    exigirAperturaSegura(ap(40), s());
    assert.equal(codigo(() => exigirAperturaSegura(ap(41), s())), 'APERTURA_EXCEDE_LIMITE_SIN_EVACUACION');
    assert.equal(codigo(() => exigirAperturaSegura(ap(60), s({ emergenciaVigente: true }))), 'APERTURA_EXCEDE_LIMITE_SIN_EVACUACION', 'una emergencia vigente no habilita a una maniobra ordinaria');
  });

  it('[TC-1143][REQ-C02][RN-02] una maniobra de emergencia con emergencia vigente llega a 80 % y ni un punto más (D-1, frontera)', () => {
    exigirAperturaSegura(ap(60), s({ esEmergencia: true, emergenciaVigente: true }));
    exigirAperturaSegura(ap(80), s({ esEmergencia: true, emergenciaVigente: true }));
    assert.equal(codigo(() => exigirAperturaSegura(ap(81), s({ esEmergencia: true, emergenciaVigente: true }))), 'APERTURA_EXCEDE_TOPE_EMERGENCIA');
    assert.equal(codigo(() => exigirAperturaSegura(ap(100), s({ esEmergencia: true, emergenciaVigente: true }))), 'APERTURA_EXCEDE_TOPE_EMERGENCIA');
  });

  it('[TC-1144][REQ-C02][RN-02] sin emergencia vigente la maniobra de emergencia no avanza (mutante c02-mutante-sin-declaracion)', () => {
    assert.equal(codigo(() => exigirAperturaSegura(ap(60), s({ esEmergencia: true, emergenciaVigente: false }))), 'EMERGENCIA_NO_VIGENTE');
  });

  it('[TC-1145][REQ-C02][RN-02] con evacuación confirmada se puede pasar de 80 % (la excepción solo reemplaza a la evacuación, no la limita)', () => {
    exigirAperturaSegura(ap(100), s({ evacuacionConfirmada: true }));
    exigirAperturaSegura(ap(100), s({ evacuacionConfirmada: true, esEmergencia: true, emergenciaVigente: true }));
  });

  it('[TC-1146][REQ-C02][RN-04] el paso de una maniobra de emergencia es de hasta 80 puntos y el ordinario sigue en 20 (D-3)', () => {
    assert.equal(REGLAS_MANIOBRA.PASO_MAXIMO_EMERGENCIA_PCT, 80);
    exigirPasoMaximo(ap(0), ap(80), true);
    assert.equal(codigo(() => exigirPasoMaximo(ap(0), ap(80), false)), 'PASO_MAXIMO_EXCEDIDO');
    assert.equal(codigo(() => exigirPasoMaximo(ap(0), ap(81), true)), 'PASO_MAXIMO_EXCEDIDO');
    assert.equal(codigo(() => exigirPasoMaximo(ap(50), ap(50), true)), 'SIN_CAMBIO_DE_APERTURA');
  });
});

describe('REQ-C02 · la emergencia estructural', () => {
  const declarar = (just = 'Fisura en el estribo derecho, riesgo de colapso') =>
    EmergenciaEstructural.declarar({ id: 'em-1', embalseId: 'emb-1', justificacion: just, declarante: ING_A, ahora: T0 });

  it('[TC-1147][REQ-C02] exige justificación escrita de al menos 20 caracteres (D-2)', () => {
    assert.equal(codigo(() => declarar('urgente')), 'VALIDACION');
    assert.equal(codigo(() => declarar('   ' + 'x'.repeat(10) + '   ')), 'VALIDACION');
    assert.ok(declarar());
  });

  it('[TC-1148][REQ-C02] caduca a los 60 minutos exactos (frontera estricta) y se puede levantar antes (D-2)', () => {
    const e = declarar();
    const min = (n: number) => new Date(T0.getTime() + n * 60_000);
    assert.equal(e.estaVigente(min(59)), true);
    assert.equal(e.estaVigente(new Date(min(60).getTime() - 1)), true);
    assert.equal(e.estaVigente(min(60)), false, 'en el instante exacto ya venció');
    const f = declarar();
    f.levantar(ING_B, 'Se inspeccionó la fisura: sin riesgo', min(5));
    assert.equal(f.estaVigente(min(6)), false);
    assert.equal(codigo(() => f.levantar(ING_B, 'otra vez', min(7))), 'TRANSICION_INVALIDA');
  });
});

describe('REQ-C02 · la maniobra de emergencia en el agregado', () => {
  const compuertas = new CompuertasEnMemoria();
  compuertas.agregar({ id: 'c1', aperturaPct: 0 });
  const solicitar = async (obj: number, extra: { emergencia?: { id: string } | null; vigente?: boolean; evac?: boolean } = {}) => {
    const c = (await compuertas.porId('c1'))!;
    return Maniobra.solicitar({
      id: 'm1', compuerta: c, aperturaObjetivoPct: obj, justificacion: 'Descarga de emergencia', idempotencyKey: 'k',
      solicitante: ING_A, emergencia: extra.emergencia ?? null,
      contexto: { evacuacionConfirmada: extra.evac ?? false, emergenciaVigente: extra.vigente ?? false, ahora: T0 },
    });
  };
  const rechazo = async (p: Promise<unknown>) => {
    try { await p; } catch (e) { assert.ok(e instanceof DomainError); return e.codigo; }
    return assert.fail('Se esperaba un error de dominio');
  };

  it('[TC-1149][REQ-C02][RN-04] de 0 a 80 % en UNA maniobra solo si es de emergencia; queda marcada con su emergencia', async () => {
    const m = await solicitar(80, { emergencia: { id: 'em-1' }, vigente: true });
    assert.equal(m.esEmergencia, true);
    assert.equal(m.emergenciaId, 'em-1');
    assert.equal(await rechazo(solicitar(80)), 'PASO_MAXIMO_EXCEDIDO', 'sin emergencia el paso de 20 se evalúa primero');
    assert.equal(await rechazo(solicitar(80, { evac: true })), 'PASO_MAXIMO_EXCEDIDO', 'ordinaria con evacuación: sigue limitada a 20 puntos');
  });

  it('[TC-1150][REQ-C02] una maniobra de emergencia no puede pasar de 80 %, ni aplicarse a una apertura que no supera 40 %', async () => {
    assert.equal(await rechazo(solicitar(100, { emergencia: { id: 'em-1' }, vigente: true })), 'PASO_MAXIMO_EXCEDIDO');
    assert.equal(await rechazo(solicitar(30, { emergencia: { id: 'em-1' }, vigente: true })), 'VALIDACION');
  });

  it('[TC-1151][REQ-C02][RN-06][RN-05] la maniobra de emergencia sigue exigiendo segundo ingeniero y simulación vigente (D-4)', async () => {
    const m = await solicitar(60, { emergencia: { id: 'em-1' }, vigente: true });
    m.registrarSimulacion(100, T0);
    const ctx = { evacuacionConfirmada: false, emergenciaVigente: true, ahora: new Date(T0.getTime() + 60_000) };
    assert.equal(codigo(() => m.autorizar(ING_A, ctx)), 'SEGREGACION_FUNCIONES');
    assert.equal(codigo(() => m.autorizar(ING_B, { ...ctx, ahora: new Date(T0.getTime() + 15 * 60_000) })), 'SIMULACION_REQUERIDA');
    m.autorizar(ING_B, ctx);
    assert.equal(m.estado, 'AUTORIZADA');
  });

  it('[TC-1152][REQ-C02][RN-02] si la emergencia se levanta o caduca después de solicitar, ni autoriza ni ejecuta (TOCTOU, mutante sin-declaracion)', async () => {
    const m = await solicitar(60, { emergencia: { id: 'em-1' }, vigente: true });
    m.registrarSimulacion(100, T0);
    const sinEmergencia = { evacuacionConfirmada: false, emergenciaVigente: false, ahora: new Date(T0.getTime() + 60_000) };
    assert.equal(codigo(() => m.autorizar(ING_B, sinEmergencia)), 'EMERGENCIA_NO_VIGENTE');
    m.autorizar(ING_B, { ...sinEmergencia, emergenciaVigente: true });
    const c = (await compuertas.porId('c1'))!;
    assert.equal(codigo(() => m.iniciarEjecucion(c, sinEmergencia)), 'EMERGENCIA_NO_VIGENTE');
    assert.equal(c.estado, 'OPERATIVA', 'la compuerta no se reserva si la verificación falla');
  });

  it('[TC-1153][REQ-C02][RF-02] solo INGENIERO y ADMIN gestionan la emergencia; OPERADOR no (D-2)', () => {
    assert.ok(ING_A.permisos.has('EMERGENCIA_GESTIONAR'));
    assert.ok(ADMIN.permisos.has('EMERGENCIA_GESTIONAR'));
    assert.ok(!OPERADOR.permisos.has('EMERGENCIA_GESTIONAR'));
  });
});
