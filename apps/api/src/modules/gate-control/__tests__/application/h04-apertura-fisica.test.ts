/**
 * H-04: la confirmación manual registra un hecho físico y no se rechaza, pero si ese hecho viola RN-02 o RN-04
 * debe quedar una alerta auditada y publicada (control compensatorio, sección 16.5 del informe final).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { motivosAperturaFisicaFueraDeRegla } from '../../domain/policies/apertura-fisica.policy';
import { SolicitarManiobraService } from '../../application/use-cases/solicitar-maniobra.service';
import { SimularManiobraService } from '../../application/use-cases/simular-maniobra.service';
import { AutorizarManiobraService } from '../../application/use-cases/autorizar-maniobra.service';
import { EjecutarManiobraService } from '../../application/use-cases/ejecutar-maniobra.service';
import { ConfirmarAperturaManualService } from '../../application/use-cases/confirmar-apertura-manual.service';
import { ING_A, ING_B, OPERADOR, escenario } from '../fakes';

describe('H-04 · política de la apertura física fuera de regla', () => {
  const base = { anteriorPct: 30, verificadaPct: 35, evacuacionConfirmada: false, esEmergencia: false };
  it('[TC-1207][H-04][RN-02][RN-04] dentro de regla no hay motivos; sobre 40 % sin evacuación y paso mayor de 20 sí', () => {
    assert.deepEqual(motivosAperturaFisicaFueraDeRegla(base), []);
    assert.deepEqual(motivosAperturaFisicaFueraDeRegla({ ...base, anteriorPct: 40, verificadaPct: 41 }), ['SOBRE_LIMITE_SIN_EVACUACION']);
    assert.deepEqual(motivosAperturaFisicaFueraDeRegla({ ...base, anteriorPct: 40, verificadaPct: 40 }), []);
    assert.deepEqual(motivosAperturaFisicaFueraDeRegla({ ...base, anteriorPct: 40, verificadaPct: 41, evacuacionConfirmada: true }), []);
    assert.deepEqual(motivosAperturaFisicaFueraDeRegla({ ...base, anteriorPct: 0, verificadaPct: 21 }), ['PASO_MAYOR_AL_MAXIMO']);
    assert.deepEqual(motivosAperturaFisicaFueraDeRegla({ ...base, anteriorPct: 0, verificadaPct: 20 }), []);
    assert.deepEqual(motivosAperturaFisicaFueraDeRegla({ ...base, anteriorPct: 30, verificadaPct: 80 }), ['SOBRE_LIMITE_SIN_EVACUACION', 'PASO_MAYOR_AL_MAXIMO']);
  });
  it('[TC-1208][H-04][REQ-C02] en una maniobra de emergencia el límite es 80 % y el paso 80 puntos', () => {
    const em = { ...base, esEmergencia: true, anteriorPct: 0 };
    assert.deepEqual(motivosAperturaFisicaFueraDeRegla({ ...em, verificadaPct: 80 }), []);
    assert.deepEqual(motivosAperturaFisicaFueraDeRegla({ ...em, verificadaPct: 81 }), ['SOBRE_LIMITE_SIN_EVACUACION', 'PASO_MAYOR_AL_MAXIMO']);
  });
});

describe('H-04 · caso de uso de confirmación manual', () => {
  async function aRequiereManual() {
    const e = escenario(30);
    const sol = new SolicitarManiobraService(e.deps);
    const m = await sol.ejecutar({ compuertaId: 'cmp-1', aperturaObjetivoPct: 35, justificacion: 'Descenso preventivo por crecida', idempotencyKey: '11111111-1111-4111-8111-111111111111' }, ING_A);
    await new SimularManiobraService(e.deps).ejecutar(m.id, ING_A);
    await new AutorizarManiobraService(e.deps).ejecutar(m.id, ING_B);
    e.actuador.falla = true;
    await new EjecutarManiobraService(e.deps).ejecutar(m.id, ING_B);
    return { e, id: m.id, manual: new ConfirmarAperturaManualService(e.deps) };
  }

  it('[TC-1209][H-04][RN-08] una apertura verificada dentro de regla no genera alerta', async () => {
    const { e, id, manual } = await aRequiereManual();
    await manual.ejecutar({ maniobraId: id, aperturaVerificadaPct: 35, observaciones: 'Apertura verificada en regla' }, OPERADOR);
    assert.ok(!e.audit.acciones().includes('ALERTA_APERTURA_FISICA_FUERA_DE_REGLA:ERROR'));
    assert.ok(!e.bus.tipos().includes('AperturaFisicaFueraDeRegla'));
  });

  it('[TC-1210][H-04][RN-02][RN-04][RN-08] 80 % verificado sin evacuación: se acepta el hecho, queda auditado y se publica la alerta', async () => {
    const { e, id, manual } = await aRequiereManual();
    const r = await manual.ejecutar({ maniobraId: id, aperturaVerificadaPct: 80, observaciones: 'La compuerta quedó casi abierta' }, OPERADOR);
    assert.equal(r.estado, 'CONFIRMADA_MANUAL');
    assert.equal(e.compuertas.apertura('cmp-1'), 80); // la realidad física manda
    assert.ok(e.audit.acciones().includes('ALERTA_APERTURA_FISICA_FUERA_DE_REGLA:ERROR'));
    const ev = e.bus.publicados.find((x) => x.tipo === 'AperturaFisicaFueraDeRegla');
    assert.ok(ev);
    assert.deepEqual(ev.datos['motivos'], ['SOBRE_LIMITE_SIN_EVACUACION', 'PASO_MAYOR_AL_MAXIMO']);
  });

  it('[TC-1211][H-04] con evacuación confirmada solo se alerta el paso mayor de 20 puntos', async () => {
    const { e, id, manual } = await aRequiereManual();
    e.evacuacion.confirmada = true;
    await manual.ejecutar({ maniobraId: id, aperturaVerificadaPct: 60, observaciones: 'Salto físico mayor al previsto' }, OPERADOR);
    const ev = e.bus.publicados.find((x) => x.tipo === 'AperturaFisicaFueraDeRegla');
    assert.deepEqual(ev?.datos['motivos'], ['PASO_MAYOR_AL_MAXIMO']);
  });
});
