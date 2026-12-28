/**
 * Pruebas de APLICACIÓN del proceso crítico con adaptadores en memoria.
 * Verifican lo que el dominio solo no puede: transacciones, auditoría (RN-08), idempotencia,
 * concurrencia (RN-03), permisos en el caso de uso (RF-02) y recuperación ante fallo (RN-14 / RNF-12).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import { SolicitarManiobraService } from '../../application/use-cases/solicitar-maniobra.service';
import { SimularManiobraService } from '../../application/use-cases/simular-maniobra.service';
import { AutorizarManiobraService } from '../../application/use-cases/autorizar-maniobra.service';
import { EjecutarManiobraService } from '../../application/use-cases/ejecutar-maniobra.service';
import { ConfirmarEjecucionService } from '../../application/use-cases/confirmar-ejecucion.service';
import { ConfirmarAperturaManualService } from '../../application/use-cases/confirmar-apertura-manual.service';
import { VigilarManiobrasService } from '../../application/use-cases/vigilar-maniobras.service';
import { CerrarManiobraService } from '../../application/use-cases/cerrar-maniobra.service';
import { ConsultarManiobrasService } from '../../application/use-cases/consultas.service';
import { ACTUADOR, ADMIN, CIUDADANO, ING_A, ING_B, OPERADOR, escenario } from '../fakes';

const cmd = (aperturaObjetivoPct: number, idempotencyKey = '11111111-1111-4111-8111-111111111111') => ({
  compuertaId: 'cmp-1',
  aperturaObjetivoPct,
  justificacion: 'Descenso preventivo por crecida',
  idempotencyKey,
});

async function codigoDe(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    assert.ok(e instanceof DomainError, String(e));
    return e.codigo;
  }
  assert.fail('Se esperaba un error de dominio');
}

function servicios(d: ReturnType<typeof escenario>['deps']) {
  return {
    solicitar: new SolicitarManiobraService(d),
    simular: new SimularManiobraService(d),
    autorizar: new AutorizarManiobraService(d),
    ejecutar: new EjecutarManiobraService(d),
    ack: new ConfirmarEjecucionService(d),
    manual: new ConfirmarAperturaManualService(d),
    vigilar: new VigilarManiobrasService(d),
    cerrar: new CerrarManiobraService(d),
    consultar: new ConsultarManiobrasService(d),
  };
}

async function hastaAutorizada(s: ReturnType<typeof servicios>, objetivo = 35) {
  const m = await s.solicitar.ejecutar(cmd(objetivo), ING_A);
  await s.simular.ejecutar(m.id, ING_A);
  return s.autorizar.ejecutar(m.id, ING_B);
}

describe('Flujo completo de maniobra remota (P2)', () => {
  it('[TC-100][RF-06][RN-08] solicitar → simular → autorizar → ejecutar → ACK, todo auditado', async () => {
    const e = escenario(30);
    const s = servicios(e.deps);
    const m = await hastaAutorizada(s);
    await s.ejecutar.ejecutar(m.id, ING_B);
    assert.deepEqual(e.actuador.ordenes, [{ maniobraId: m.id, compuertaId: 'cmp-1', compuertaCodigo: 'RC-CA1', aperturaPct: 35 }]);

    const final = await s.ack.ejecutar({ maniobraId: m.id, exito: true, aperturaReportadaPct: 35 }, ACTUADOR);
    assert.equal(final.estado, 'EJECUTADA');
    assert.equal(e.compuertas.apertura('cmp-1'), 35);
    assert.deepEqual(e.audit.acciones(), [
      'MANIOBRA_SOLICITAR:OK',
      'MANIOBRA_SIMULAR:OK',
      'MANIOBRA_AUTORIZAR:OK',
      'MANIOBRA_EJECUTAR:OK',
      'MANIOBRA_EJECUTADA:OK',
    ]);
    assert.ok(e.bus.tipos().includes('CompuertaActualizada'));
  });
});

describe('Reglas de seguridad del proceso crítico', () => {
  it('[TC-110][RN-02][REQ-C01] 45 % sin evacuación: se rechaza, la compuerta no cambia y el intento queda auditado', async () => {
    const e = escenario(30);
    const s = servicios(e.deps);
    assert.equal(await codigoDe(s.solicitar.ejecutar(cmd(45), ING_A)), 'APERTURA_EXCEDE_LIMITE_SIN_EVACUACION');
    assert.equal(e.compuertas.apertura('cmp-1'), 30);
    assert.equal(e.maniobras.filas.size, 0);
    assert.deepEqual(e.audit.acciones(), ['MANIOBRA_SOLICITAR:DENEGADO']);
    assert.equal(e.audit.registros[0]!.detalle!['codigo'], 'APERTURA_EXCEDE_LIMITE_SIN_EVACUACION');
  });

  it('[TC-111][RN-02] con evacuación confirmada, 45 % recorre el flujo completo', async () => {
    const e = escenario(30);
    e.evacuacion.confirmada = true;
    const s = servicios(e.deps);
    const m = await hastaAutorizada(s, 45);
    await s.ejecutar.ejecutar(m.id, ING_B);
    await s.ack.ejecutar({ maniobraId: m.id, exito: true, aperturaReportadaPct: 45 }, ACTUADOR);
    assert.equal(e.compuertas.apertura('cmp-1'), 45);
  });

  it('[TC-112][RN-02] evacuación revocada entre autorizar y ejecutar: la orden nunca sale', async () => {
    const e = escenario(30);
    e.evacuacion.confirmada = true;
    const s = servicios(e.deps);
    const m = await hastaAutorizada(s, 45);
    e.evacuacion.confirmada = false;
    assert.equal(await codigoDe(s.ejecutar.ejecutar(m.id, ING_B)), 'APERTURA_EXCEDE_LIMITE_SIN_EVACUACION');
    assert.equal(e.actuador.ordenes.length, 0);
    assert.equal((await e.compuertas.porId('cmp-1'))!.estado, 'OPERATIVA', 'rollback: la compuerta no quedó reservada');
  });

  it('[TC-113][RN-06] el solicitante no puede autorizar su propia maniobra', async () => {
    const e = escenario();
    const s = servicios(e.deps);
    const m = await s.solicitar.ejecutar(cmd(35), ING_A);
    await s.simular.ejecutar(m.id, ING_A);
    assert.equal(await codigoDe(s.autorizar.ejecutar(m.id, ING_A)), 'SEGREGACION_FUNCIONES');
    assert.equal((await e.maniobras.porId(m.id))!.estado, 'SIMULADA');
  });

  it('[TC-114][RN-03] una segunda maniobra sobre la misma compuerta se rechaza', async () => {
    const e = escenario();
    const s = servicios(e.deps);
    await s.solicitar.ejecutar(cmd(35), ING_A);
    assert.equal(
      await codigoDe(s.solicitar.ejecutar(cmd(25, '22222222-2222-4222-8222-222222222222'), ING_B)),
      'MANIOBRA_ACTIVA_EXISTENTE',
    );
  });

  it('[TC-115][RF-06] la misma clave de idempotencia devuelve la misma maniobra (reintento de red)', async () => {
    const e = escenario();
    const s = servicios(e.deps);
    const a = await s.solicitar.ejecutar(cmd(35), ING_A);
    const b = await s.solicitar.ejecutar(cmd(35), ING_A);
    assert.equal(a.id, b.id);
    assert.equal(e.maniobras.filas.size, 1);
  });

  it('[TC-1256][RF-06][H-05] la misma clave con otra apertura u otra compuerta no devuelve la maniobra previa: responde IDEMPOTENCIA_CONFLICTO y no crea nada', async () => {
    const e = escenario();
    const s = servicios(e.deps);
    const a = await s.solicitar.ejecutar(cmd(35), ING_A);
    assert.equal(await codigoDe(s.solicitar.ejecutar(cmd(60), ING_A)), 'IDEMPOTENCIA_CONFLICTO');
    assert.equal(await codigoDe(s.solicitar.ejecutar({ ...cmd(35), compuertaId: 'cmp-otra' }, ING_A)), 'IDEMPOTENCIA_CONFLICTO');
    assert.equal(e.maniobras.filas.size, 1);
    assert.equal((await s.solicitar.ejecutar(cmd(35), ING_A)).id, a.id); // el reintento idéntico sigue devolviendo la misma
  });

  it('[TC-116][RF-02] el caso de uso verifica permisos aunque el guard HTTP no exista', async () => {
    const e = escenario();
    const s = servicios(e.deps);
    for (const quien of [ADMIN, OPERADOR, CIUDADANO]) {
      assert.equal(await codigoDe(s.solicitar.ejecutar(cmd(35), quien)), 'PERMISO_DENEGADO', quien.rol);
    }
  });

  it('[TC-117][RN-06] rechazar también exige ser distinto del solicitante', async () => {
    const e = escenario();
    const s = servicios(e.deps);
    const m = await s.solicitar.ejecutar(cmd(35), ING_A);
    assert.equal(await codigoDe(s.cerrar.ejecutar(m.id, 'RECHAZAR', 'No procede hoy', ING_A)), 'SEGREGACION_FUNCIONES');
    const r = await s.cerrar.ejecutar(m.id, 'RECHAZAR', 'Caudal aguas abajo ya elevado', ING_B);
    assert.equal(r.estado, 'RECHAZADA');
  });
});

describe('Recuperación ante fallo del actuador (P3, RNF-12)', () => {
  it('[TC-120][RN-14][RNF-12] actuador caído al enviar la orden → REQUIERE_MANUAL inmediato', async () => {
    const e = escenario();
    const s = servicios(e.deps);
    const m = await hastaAutorizada(s);
    e.actuador.falla = true;
    const r = await s.ejecutar.ejecutar(m.id, ING_B);
    assert.equal(r.estado, 'REQUIERE_MANUAL');
    assert.ok(e.bus.tipos().includes('AperturaManualRequerida'));
    assert.ok(e.audit.acciones().includes('MANIOBRA_REQUIERE_MANUAL:ERROR'));
  });

  it('[TC-121][RN-14] watchdog: sin ACK en 30 s pasa a manual; un ACK tardío no revierte el estado', async () => {
    const e = escenario();
    const s = servicios(e.deps);
    const m = await hastaAutorizada(s);
    await s.ejecutar.ejecutar(m.id, ING_B);

    e.reloj.avanzar(29);
    assert.deepEqual((await s.vigilar.ejecutar()).pasadasAManual, []);
    e.reloj.avanzar(1);
    assert.deepEqual((await s.vigilar.ejecutar()).pasadasAManual, [m.id]);

    const tarde = await s.ack.ejecutar({ maniobraId: m.id, exito: true, aperturaReportadaPct: 35 }, ACTUADOR);
    assert.equal(tarde.estado, 'REQUIERE_MANUAL');
    assert.ok(e.audit.acciones().includes('MANIOBRA_ACK_TARDIO:DENEGADO'));
  });

  it('[TC-122][RF-06][RNF-12] el operador cierra el ciclo con la confirmación manual', async () => {
    const e = escenario();
    const s = servicios(e.deps);
    const m = await hastaAutorizada(s);
    e.actuador.falla = true;
    await s.ejecutar.ejecutar(m.id, ING_B);
    assert.equal(
      await codigoDe(s.manual.ejecutar({ maniobraId: m.id, aperturaVerificadaPct: 35, observaciones: 'ok' }, ING_B)),
      'PERMISO_DENEGADO',
    );
    const r = await s.manual.ejecutar({ maniobraId: m.id, aperturaVerificadaPct: 35, observaciones: 'Apertura verificada en regla' }, OPERADOR);
    assert.equal(r.estado, 'CONFIRMADA_MANUAL');
    assert.equal(e.compuertas.apertura('cmp-1'), 35);
    assert.equal((await e.compuertas.porId('cmp-1'))!.estado, 'OPERATIVA');
  });
});

describe('Consultas', () => {
  it('[TC-130][RF-11] la lista incluye las acciones permitidas para quien consulta', async () => {
    const e = escenario();
    const s = servicios(e.deps);
    const m = await s.solicitar.ejecutar(cmd(35), ING_A);
    await s.simular.ejecutar(m.id, ING_A);
    const vistaA = await s.consultar.porId(m.id, ING_A);
    const vistaB = await s.consultar.porId(m.id, ING_B);
    assert.ok(!vistaA.accionesPermitidas.includes('AUTORIZAR'));
    assert.ok(vistaB.accionesPermitidas.includes('AUTORIZAR'));
  });
});
