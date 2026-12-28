/**
 * Prueba de SISTEMA del límite L-1 (especificación formal, sección 8; contraejemplo CE-1 del modelo, `Ejecutada_L1`).
 * Recorre el proceso completo con todos los casos de uso reales y adaptadores en memoria:
 *   solicitar → simular → autorizar → ejecutar (con evacuación confirmada) → la evacuación se REVOCA con la maniobra
 *   EN_EJECUCION → el actuador confirma → la compuerta queda sobre 40 % → el sistema NO queda atrapado: no deja subir más,
 *   no permite cancelar en pleno movimiento y sí permite cerrar hasta 40 % o menos.
 * El límite no se «arregla»: se demuestra que ocurre tal como lo declara el expediente y que lo compensan los controles
 * del informe final (sección 16.5): la maniobra posterior parte de la apertura real y vuelve a cumplir RN-02 y RN-04.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import { SolicitarManiobraService } from '../../application/use-cases/solicitar-maniobra.service';
import { SimularManiobraService } from '../../application/use-cases/simular-maniobra.service';
import { AutorizarManiobraService } from '../../application/use-cases/autorizar-maniobra.service';
import { EjecutarManiobraService } from '../../application/use-cases/ejecutar-maniobra.service';
import { ConfirmarEjecucionService } from '../../application/use-cases/confirmar-ejecucion.service';
import { CerrarManiobraService } from '../../application/use-cases/cerrar-maniobra.service';
import { ACTUADOR, ING_A, ING_B, escenario } from '../fakes';

let n = 0;
const cmd = (aperturaObjetivoPct: number) => ({
  compuertaId: 'cmp-1', aperturaObjetivoPct, justificacion: 'Descenso preventivo por crecida', idempotencyKey: `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
});
async function codigoDe(p: Promise<unknown>): Promise<string> {
  try { await p; } catch (e) { assert.ok(e instanceof DomainError, String(e)); return e.codigo; }
  return assert.fail('Se esperaba un error de dominio');
}
function sistema() {
  const e = escenario(40);
  e.evacuacion.confirmada = true;
  const s = {
    solicitar: new SolicitarManiobraService(e.deps), simular: new SimularManiobraService(e.deps), autorizar: new AutorizarManiobraService(e.deps),
    ejecutar: new EjecutarManiobraService(e.deps), ack: new ConfirmarEjecucionService(e.deps), cerrar: new CerrarManiobraService(e.deps),
  };
  const aprobar = async (objetivo: number) => {
    const m = await s.solicitar.ejecutar(cmd(objetivo), ING_A);
    await s.simular.ejecutar(m.id, ING_A);
    await s.autorizar.ejecutar(m.id, ING_B);
    return m;
  };
  return { e, s, aprobar };
}

describe('Límite L-1 (prueba de sistema): la evacuación se revoca con la maniobra en ejecución', () => {
  it('[TC-1229][RN-02][L-1] la orden sale con evacuación, la revocación no la detiene y la compuerta termina sobre 40 %, todo auditado', async () => {
    const { e, s, aprobar } = sistema();
    const m = await aprobar(60); // 40 → 60: dentro de RN-04 (20 puntos) y de RN-02 gracias a la evacuación confirmada
    await s.ejecutar.ejecutar(m.id, ING_B);
    assert.equal(e.actuador.ordenes.length, 1);

    e.evacuacion.confirmada = false; // la evacuación se revoca cuando la orden ya está en el actuador (la ventana de L-1)
    assert.equal(await codigoDe(s.cerrar.ejecutar(m.id, 'CANCELAR', 'La evacuación se revocó', ING_B)), 'TRANSICION_INVALIDA', 'TC-055: en pleno movimiento no se cancela');
    assert.equal((await e.maniobras.porId(m.id))!.estado, 'EN_EJECUCION');

    const fin = await s.ack.ejecutar({ maniobraId: m.id, exito: true, aperturaReportadaPct: 60 }, ACTUADOR);
    assert.equal(fin.estado, 'EJECUTADA'); // el límite: la compuerta queda sobre 40 % sin evacuación vigente
    assert.equal(e.compuertas.apertura('cmp-1'), 60);

    const ejecutar = e.audit.registros.find((r) => r.accion === 'MANIOBRA_EJECUTAR')!;
    assert.equal(ejecutar.detalle!['evacuacionConfirmada'], true, 'queda registrado que al ejecutar la evacuación sí estaba confirmada');
    assert.deepEqual(e.audit.acciones().filter((a) => a !== 'MANIOBRA_CANCELAR:DENEGADO').slice(-2), ['MANIOBRA_EJECUTAR:OK', 'MANIOBRA_EJECUTADA:OK']);
    assert.ok(e.audit.acciones().includes('MANIOBRA_CANCELAR:DENEGADO'), 'el intento de cancelar en pleno movimiento también queda auditado');
  });

  it('[TC-1230][RN-02][L-1] tras el límite el sistema no sigue abriendo: toda apertura mayor a 40 % se rechaza hasta que la evacuación se confirme de nuevo', async () => {
    const { e, s, aprobar } = sistema();
    const m = await aprobar(60);
    await s.ejecutar.ejecutar(m.id, ING_B);
    e.evacuacion.confirmada = false;
    await s.ack.ejecutar({ maniobraId: m.id, exito: true, aperturaReportadaPct: 60 }, ACTUADOR);

    for (const objetivo of [70, 80]) {
      assert.equal(await codigoDe(s.solicitar.ejecutar(cmd(objetivo), ING_A)), 'APERTURA_EXCEDE_LIMITE_SIN_EVACUACION', `objetivo ${objetivo}`);
    }
    assert.equal(e.compuertas.apertura('cmp-1'), 60);
    assert.equal(e.audit.acciones().filter((a) => a === 'MANIOBRA_SOLICITAR:DENEGADO').length, 2);
  });

  it('[TC-1231][RN-04][L-1] la salida es cerrar: de 60 % a 40 % (20 puntos) se pide, se autoriza con otra persona y se ejecuta sin evacuación', async () => {
    const { e, s, aprobar } = sistema();
    const m = await aprobar(60);
    await s.ejecutar.ejecutar(m.id, ING_B);
    e.evacuacion.confirmada = false;
    await s.ack.ejecutar({ maniobraId: m.id, exito: true, aperturaReportadaPct: 60 }, ACTUADOR);

    const cierre = await aprobar(40); // parte de la apertura real (60) y baja un paso permitido
    await s.ejecutar.ejecutar(cierre.id, ING_B);
    const fin = await s.ack.ejecutar({ maniobraId: cierre.id, exito: true, aperturaReportadaPct: 40 }, ACTUADOR);
    assert.equal(fin.estado, 'EJECUTADA');
    assert.equal(e.compuertas.apertura('cmp-1'), 40);
    assert.equal(e.actuador.ordenes.at(-1)!.aperturaPct, 40);
    assert.equal(await codigoDe(s.solicitar.ejecutar(cmd(45), ING_A)), 'APERTURA_EXCEDE_LIMITE_SIN_EVACUACION', 'ya en 40 %, volver a abrir otra vez exige evacuación');
  });

  it('[TC-1232][RN-04][L-1] cerrar más de un paso a la vez se rechaza: de 60 % a 30 % hay que hacerlo en dos maniobras', async () => {
    const { e, s, aprobar } = sistema();
    const m = await aprobar(60);
    await s.ejecutar.ejecutar(m.id, ING_B);
    e.evacuacion.confirmada = false;
    await s.ack.ejecutar({ maniobraId: m.id, exito: true, aperturaReportadaPct: 60 }, ACTUADOR);
    assert.equal(await codigoDe(s.solicitar.ejecutar(cmd(30), ING_A)), 'PASO_MAXIMO_EXCEDIDO');
    const primero = await aprobar(40);
    await s.ejecutar.ejecutar(primero.id, ING_B);
    await s.ack.ejecutar({ maniobraId: primero.id, exito: true, aperturaReportadaPct: 40 }, ACTUADOR);
    const segundo = await aprobar(30);
    await s.ejecutar.ejecutar(segundo.id, ING_B);
    assert.equal((await s.ack.ejecutar({ maniobraId: segundo.id, exito: true, aperturaReportadaPct: 30 }, ACTUADOR)).estado, 'EJECUTADA');
  });
});
