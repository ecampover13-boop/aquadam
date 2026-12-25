/**
 * REQ-C02 — Apertura de emergencia al 80 %. Pruebas de APLICACIÓN con adaptadores en memoria:
 * declarar y levantar la emergencia, el flujo completo de la maniobra de emergencia, la auditoría (RN-08)
 * y la regresión: nada de lo que protege LB-1 se debilita fuera de la excepción.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import { SolicitarManiobraService } from '../../application/use-cases/solicitar-maniobra.service';
import { SimularManiobraService } from '../../application/use-cases/simular-maniobra.service';
import { AutorizarManiobraService } from '../../application/use-cases/autorizar-maniobra.service';
import { EjecutarManiobraService } from '../../application/use-cases/ejecutar-maniobra.service';
import { ConfirmarEjecucionService } from '../../application/use-cases/confirmar-ejecucion.service';
import { ConsultarEmergenciaService, DeclararEmergenciaService, LevantarEmergenciaService } from '../../application/use-cases/emergencia.services';
import { ACTUADOR, CIUDADANO, ING_A, ING_B, OPERADOR, ADMIN, escenario } from '../fakes';

const JUST = 'Fisura en el estribo derecho con riesgo de colapso';
const cmd = (aperturaObjetivoPct: number, emergencia?: boolean) => ({
  compuertaId: 'cmp-1',
  aperturaObjetivoPct,
  justificacion: 'Descarga de emergencia por riesgo estructural',
  idempotencyKey: '22222222-2222-4222-8222-222222222222',
  ...(emergencia === undefined ? {} : { emergencia }),
});

async function codigoDe(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    assert.ok(e instanceof DomainError, String(e));
    return e.codigo;
  }
  return assert.fail('Se esperaba un error de dominio');
}

function servicios(d: ReturnType<typeof escenario>['deps']) {
  return {
    declarar: new DeclararEmergenciaService(d),
    levantar: new LevantarEmergenciaService(d),
    consultar: new ConsultarEmergenciaService(d),
    solicitar: new SolicitarManiobraService(d),
    simular: new SimularManiobraService(d),
    autorizar: new AutorizarManiobraService(d),
    ejecutar: new EjecutarManiobraService(d),
    ack: new ConfirmarEjecucionService(d),
  };
}
const declararEn = (s: ReturnType<typeof servicios>) => s.declarar.ejecutar({ embalseId: 'emb-1', justificacion: JUST }, ING_A);

describe('REQ-C02 · declarar y levantar la emergencia', () => {
  it('[TC-1154][REQ-C02][RN-08] declarar crea la emergencia vigente con caducidad y la audita; levantarla la cierra', async () => {
    const e = escenario(0);
    const s = servicios(e.deps);
    const em = await declararEn(s);
    assert.equal(em.estaVigente(e.reloj.now()), true);
    assert.equal((await s.consultar.vigenteDelEmbalse('emb-1', ING_B))?.id, em.id);
    assert.equal(await s.consultar.vigenteDelEmbalse('otro-embalse', ING_B), null);
    await s.levantar.ejecutar(em.id, 'Se inspeccionó la fisura: sin riesgo', ING_B);
    assert.equal(await s.consultar.vigenteDelEmbalse('emb-1', ING_B), null);
    assert.deepEqual(e.audit.acciones(), ['EMERGENCIA_DECLARAR:OK', 'EMERGENCIA_LEVANTAR:OK']);
    assert.equal(e.audit.registros[0]!.detalle!['embalseId'], 'emb-1');
  });

  it('[TC-1155][REQ-C02][RF-02] solo con permiso EMERGENCIA_GESTIONAR: operador y ciudadano no pueden declarar ni levantar; el ADMIN sí', async () => {
    const e = escenario(0);
    const s = servicios(e.deps);
    for (const quien of [OPERADOR, CIUDADANO]) {
      assert.equal(await codigoDe(s.declarar.ejecutar({ embalseId: 'emb-1', justificacion: JUST }, quien)), 'PERMISO_DENEGADO');
    }
    assert.equal(e.emergencias.filas.size, 0);
    const em = await s.declarar.ejecutar({ embalseId: 'emb-1', justificacion: JUST }, ADMIN);
    assert.equal(await codigoDe(s.levantar.ejecutar(em.id, 'motivo suficiente aquí', OPERADOR)), 'PERMISO_DENEGADO');
  });

  it('[TC-1156][REQ-C02] no se declara una segunda emergencia vigente en el mismo embalse, y sí tras levantar o caducar', async () => {
    const e = escenario(0);
    const s = servicios(e.deps);
    const em = await declararEn(s);
    assert.equal(await codigoDe(declararEn(s)), 'EMERGENCIA_YA_ACTIVA');
    await s.levantar.ejecutar(em.id, 'Falsa alarma confirmada', ING_B);
    const otra = await declararEn(s);
    assert.notEqual(otra.id, em.id);
    e.reloj.avanzar(60 * 60);
    assert.equal(await s.consultar.vigenteDelEmbalse('emb-1', ING_B), null, 'caducó sola');
    assert.ok(await declararEn(s));
  });

  it('[TC-1157][REQ-C02] una justificación corta se rechaza y no deja rastro de emergencia (se audita el intento)', async () => {
    const e = escenario(0);
    const s = servicios(e.deps);
    assert.equal(await codigoDe(s.declarar.ejecutar({ embalseId: 'emb-1', justificacion: 'urgente' }, ING_A)), 'VALIDACION');
    assert.equal(e.emergencias.filas.size, 0);
    assert.deepEqual(e.audit.acciones(), ['EMERGENCIA_DECLARAR:DENEGADO']);
  });
});

describe('REQ-C02 · maniobra de emergencia de punta a punta', () => {
  it('[TC-1158][REQ-C02][RN-02][RN-04][RN-08] con la emergencia declarada, de 0 a 80 % en una maniobra: dos personas, simulación, ACK y todo auditado', async () => {
    const e = escenario(0);
    const s = servicios(e.deps);
    await declararEn(s);
    const m = await s.solicitar.ejecutar(cmd(80, true), ING_A);
    assert.equal(m.esEmergencia, true);
    await s.simular.ejecutar(m.id, ING_A);
    await s.autorizar.ejecutar(m.id, ING_B);
    await s.ejecutar.ejecutar(m.id, ING_B);
    const final = await s.ack.ejecutar({ maniobraId: m.id, exito: true, aperturaReportadaPct: 80 }, ACTUADOR);
    assert.equal(final.estado, 'EJECUTADA');
    assert.equal(e.compuertas.apertura('cmp-1'), 80);
    assert.deepEqual(e.audit.acciones(), [
      'EMERGENCIA_DECLARAR:OK',
      'MANIOBRA_SOLICITAR:OK',
      'MANIOBRA_SIMULAR:OK',
      'MANIOBRA_AUTORIZAR:OK',
      'MANIOBRA_EJECUTAR:OK',
      'MANIOBRA_EJECUTADA:OK',
    ]);
    const solicitud = e.audit.registros.find((r) => r.accion === 'MANIOBRA_SOLICITAR')!;
    assert.equal(solicitud.detalle!['emergencia'], true);
    assert.equal(solicitud.detalle!['emergenciaId'], m.emergenciaId);
  });

  it('[TC-1159][REQ-C02][RN-02] pedir maniobra de emergencia sin emergencia vigente se rechaza y la compuerta no cambia', async () => {
    const e = escenario(0);
    const s = servicios(e.deps);
    assert.equal(await codigoDe(s.solicitar.ejecutar(cmd(80, true), ING_A)), 'EMERGENCIA_NO_VIGENTE');
    assert.equal(e.maniobras.filas.size, 0);
    assert.equal(e.compuertas.apertura('cmp-1'), 0);
  });

  it('[TC-1160][REQ-C02][RN-06] el segundo ingeniero sigue siendo obligatorio: el solicitante no autoriza su propia maniobra de emergencia', async () => {
    const e = escenario(0);
    const s = servicios(e.deps);
    await declararEn(s);
    const m = await s.solicitar.ejecutar(cmd(80, true), ING_A);
    await s.simular.ejecutar(m.id, ING_A);
    assert.equal(await codigoDe(s.autorizar.ejecutar(m.id, ING_A)), 'SEGREGACION_FUNCIONES');
  });

  it('[TC-1161][REQ-C02][RN-05] la simulación vigente sigue siendo obligatoria: pasados 15 minutos no se autoriza', async () => {
    const e = escenario(0);
    const s = servicios(e.deps);
    await declararEn(s);
    const m = await s.solicitar.ejecutar(cmd(80, true), ING_A);
    await s.simular.ejecutar(m.id, ING_A);
    e.reloj.avanzar(15 * 60);
    assert.equal(await codigoDe(s.autorizar.ejecutar(m.id, ING_B)), 'SIMULACION_REQUERIDA');
  });

  it('[TC-1162][REQ-C02][RN-02] si se levanta la emergencia antes de autorizar, la maniobra no avanza y sigue SIMULADA', async () => {
    const e = escenario(0);
    const s = servicios(e.deps);
    const em = await declararEn(s);
    const m = await s.solicitar.ejecutar(cmd(80, true), ING_A);
    await s.simular.ejecutar(m.id, ING_A);
    await s.levantar.ejecutar(em.id, 'La inspección descartó el riesgo', ING_B);
    assert.equal(await codigoDe(s.autorizar.ejecutar(m.id, ING_B)), 'EMERGENCIA_NO_VIGENTE');
    assert.equal((await e.maniobras.porId(m.id))!.estado, 'SIMULADA');
  });

  it('[TC-1163][REQ-C02][RN-02] si la emergencia caduca entre autorizar y ejecutar, la orden al actuador nunca sale', async () => {
    const e = escenario(0);
    const s = servicios(e.deps);
    await declararEn(s);
    const m = await s.solicitar.ejecutar(cmd(80, true), ING_A);
    await s.simular.ejecutar(m.id, ING_A);
    await s.autorizar.ejecutar(m.id, ING_B);
    e.reloj.avanzar(60 * 60);
    assert.equal(await codigoDe(s.ejecutar.ejecutar(m.id, ING_B)), 'EMERGENCIA_NO_VIGENTE');
    assert.equal(e.actuador.ordenes.length, 0);
    assert.equal(e.compuertas.apertura('cmp-1'), 0);
  });

  it('[TC-1164][REQ-C02] límite L-1 ampliado: levantar la emergencia con la maniobra ya EN_EJECUCION no la detiene (queda documentado)', async () => {
    const e = escenario(0);
    const s = servicios(e.deps);
    const em = await declararEn(s);
    const m = await s.solicitar.ejecutar(cmd(80, true), ING_A);
    await s.simular.ejecutar(m.id, ING_A);
    await s.autorizar.ejecutar(m.id, ING_B);
    await s.ejecutar.ejecutar(m.id, ING_B);
    await s.levantar.ejecutar(em.id, 'La emergencia terminó mientras se movía', ING_B);
    const final = await s.ack.ejecutar({ maniobraId: m.id, exito: true, aperturaReportadaPct: 80 }, ACTUADOR);
    assert.equal(final.estado, 'EJECUTADA');
  });
});

describe('REQ-C02 · regresión: lo que protege LB-1 se mantiene fuera de la excepción', () => {
  it('[TC-1165][REQ-C02][RN-02][REQ-C01] con una emergencia vigente, una maniobra ORDINARIA sigue sin poder pasar de 40 % sin evacuación', async () => {
    const e = escenario(30);
    const s = servicios(e.deps);
    await declararEn(s);
    assert.equal(await codigoDe(s.solicitar.ejecutar(cmd(50), ING_A)), 'APERTURA_EXCEDE_LIMITE_SIN_EVACUACION');
    assert.equal(await codigoDe(s.solicitar.ejecutar(cmd(50, false), ING_A)), 'APERTURA_EXCEDE_LIMITE_SIN_EVACUACION');
  });

  it('[TC-1166][REQ-C02][RN-02] el tope de 80 % se aplica aun en emergencia (se pide 100 % desde 60 % con paso de 40)', async () => {
    const e = escenario(60);
    const s = servicios(e.deps);
    await declararEn(s);
    assert.equal(await codigoDe(s.solicitar.ejecutar(cmd(100, true), ING_A)), 'APERTURA_EXCEDE_TOPE_EMERGENCIA');
    assert.equal(e.maniobras.filas.size, 0);
  });

  it('[TC-1167][REQ-C02][RN-04] el paso de 20 puntos sigue vigente para las maniobras ordinarias aunque haya emergencia', async () => {
    const e = escenario(0);
    e.evacuacion.confirmada = true;
    const s = servicios(e.deps);
    await declararEn(s);
    assert.equal(await codigoDe(s.solicitar.ejecutar(cmd(50), ING_A)), 'PASO_MAXIMO_EXCEDIDO');
  });
});
