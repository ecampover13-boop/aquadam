/** RFC-001 — Las cuatro operaciones críticas exigen la verificación en dos pasos y el resto del flujo no cambia. */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import { SolicitarManiobraService } from '../../application/use-cases/solicitar-maniobra.service';
import { SimularManiobraService } from '../../application/use-cases/simular-maniobra.service';
import { AutorizarManiobraService } from '../../application/use-cases/autorizar-maniobra.service';
import { EjecutarManiobraService } from '../../application/use-cases/ejecutar-maniobra.service';
import { CerrarManiobraService } from '../../application/use-cases/cerrar-maniobra.service';
import { ConfirmarEjecucionService } from '../../application/use-cases/confirmar-ejecucion.service';
import { DeclararEmergenciaService, LevantarEmergenciaService } from '../../application/use-cases/emergencia.services';
import { ACTUADOR, ING_A, ING_B, escenario } from '../fakes';

const cmd = { compuertaId: 'cmp-1', aperturaObjetivoPct: 35, justificacion: 'Descenso preventivo por crecida', idempotencyKey: '33333333-3333-4333-8333-333333333333' };
const rechazo = async (p: Promise<unknown>) => {
  try { await p; } catch (e) { assert.ok(e instanceof DomainError, String(e)); return e.codigo; }
  return assert.fail('Se esperaba un error de dominio');
};
function servicios() {
  const e = escenario(30);
  const d = e.deps;
  return {
    e,
    solicitar: new SolicitarManiobraService(d), simular: new SimularManiobraService(d), autorizar: new AutorizarManiobraService(d),
    ejecutar: new EjecutarManiobraService(d), cerrar: new CerrarManiobraService(d), ack: new ConfirmarEjecucionService(d),
    declarar: new DeclararEmergenciaService(d), levantar: new LevantarEmergenciaService(d),
  };
}

describe('RFC-001 · operaciones críticas con verificación en dos pasos', () => {
  it('[TC-1187][RFC-001][RN-02] sin verificación reciente no se puede solicitar: no se crea la maniobra ni cambia la compuerta', async () => {
    const s = servicios();
    s.e.mfa.porDefecto = false;
    assert.equal(await rechazo(s.solicitar.ejecutar(cmd, ING_A)), 'MFA_NO_VERIFICADA');
    assert.equal(s.e.maniobras.filas.size, 0);
    assert.equal(s.e.compuertas.apertura('cmp-1'), 30);
  });

  it('[TC-1188][RFC-001][RN-06] sin verificación no se autoriza: la maniobra sigue SIMULADA', async () => {
    const s = servicios();
    const m = await s.solicitar.ejecutar(cmd, ING_A);
    await s.simular.ejecutar(m.id, ING_A);
    s.e.mfa.porDefecto = false;
    s.e.mfa.verificados.add(ING_A.id);
    assert.equal(await rechazo(s.autorizar.ejecutar(m.id, ING_B)), 'MFA_NO_VERIFICADA');
    assert.equal((await s.e.maniobras.porId(m.id))!.estado, 'SIMULADA');
    s.e.mfa.verificados.add(ING_B.id);
    await s.autorizar.ejecutar(m.id, ING_B);
  });

  it('[TC-1189][RFC-001] sin verificación no se ejecuta: la orden nunca llega al actuador', async () => {
    const s = servicios();
    const m = await s.solicitar.ejecutar(cmd, ING_A);
    await s.simular.ejecutar(m.id, ING_A);
    await s.autorizar.ejecutar(m.id, ING_B);
    s.e.mfa.porDefecto = false;
    assert.equal(await rechazo(s.ejecutar.ejecutar(m.id, ING_B)), 'MFA_NO_VERIFICADA');
    assert.equal(s.e.actuador.ordenes.length, 0);
    assert.equal((await s.e.maniobras.porId(m.id))!.estado, 'AUTORIZADA');
  });

  it('[TC-1190][RFC-001][REQ-C02] sin verificación no se declara una emergencia', async () => {
    const s = servicios();
    s.e.mfa.porDefecto = false;
    assert.equal(await rechazo(s.declarar.ejecutar({ embalseId: 'emb-1', justificacion: 'Fisura en el estribo derecho con riesgo' }, ING_A)), 'MFA_NO_VERIFICADA');
    assert.equal(s.e.emergencias.filas.size, 0);
  });

  it('[TC-1191][RFC-001] la verificación se evalúa DESPUÉS del permiso: quien no tiene permiso recibe PERMISO_DENEGADO, no una pista sobre su MFA', async () => {
    const s = servicios();
    s.e.mfa.porDefecto = false;
    const sinPermiso = { ...ING_A, permisos: new Set<string>() };
    assert.equal(await rechazo(s.solicitar.ejecutar(cmd, sinPermiso)), 'PERMISO_DENEGADO');
    assert.equal(s.e.mfa.llamadas, 0);
  });

  it('[TC-1192][RFC-001] regresión: lo que NO es crítico no pide MFA (ACK del actuador, simular, cancelar, levantar la emergencia)', async () => {
    const s = servicios();
    const m = await s.solicitar.ejecutar(cmd, ING_A);
    await s.simular.ejecutar(m.id, ING_A);
    await s.autorizar.ejecutar(m.id, ING_B);
    await s.ejecutar.ejecutar(m.id, ING_B);
    const em = await s.declarar.ejecutar({ embalseId: 'emb-1', justificacion: 'Fisura en el estribo derecho con riesgo' }, ING_A);
    s.e.mfa.porDefecto = false; // a partir de aquí nadie está verificado
    const llamadas = s.e.mfa.llamadas;
    const final = await s.ack.ejecutar({ maniobraId: m.id, exito: true, aperturaReportadaPct: 35 }, ACTUADOR);
    assert.equal(final.estado, 'EJECUTADA');
    await s.levantar.ejecutar(em.id, 'La inspección descartó el riesgo', ING_B);
    assert.equal(s.e.mfa.llamadas, llamadas, 'ni el ACK ni levantar la emergencia consultaron la verificación');
    s.e.mfa.porDefecto = true;
    const m2 = await s.solicitar.ejecutar({ ...cmd, aperturaObjetivoPct: 40, idempotencyKey: '44444444-4444-4444-8444-444444444444' }, ING_A);
    s.e.mfa.porDefecto = false;
    await s.simular.ejecutar(m2.id, ING_A);
    const cancelada = await s.cerrar.ejecutar(m2.id, 'CANCELAR', 'Ya no es necesaria la descarga', ING_A);
    assert.equal(cancelada.estado, 'CANCELADA');
  });
});
