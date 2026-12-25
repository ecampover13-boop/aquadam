/** RFC-001 — Dominio del segundo factor: verificación, anti-repetición, bloqueo y recuperación. */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import { FactorMfa, REGLAS_MFA } from '../../domain/factor-mfa';

const T0 = new Date('2026-12-24T10:00:00Z');
const min = (n: number, base = T0) => new Date(base.getTime() + n * 60_000);
const codigo = (f: () => unknown): string => {
  try { f(); } catch (e) { assert.ok(e instanceof DomainError); return e.codigo; }
  return assert.fail('Se esperaba un error de dominio');
};
const nuevo = () => FactorMfa.iniciar({ usuarioId: 'u1', secretoCifrado: 'x.y.z', codigosRecuperacionHash: ['h1', 'h2'], ahora: T0 });
const activo = () => { const f = nuevo(); f.confirmar(100, T0); return f; };

describe('RFC-001 · FactorMfa', () => {
  it('[TC-1168][RFC-001] un enrolamiento sin confirmar no cuenta como segundo factor', () => {
    const f = nuevo();
    assert.equal(f.activo, false);
    assert.equal(f.estaVerificado(T0), false);
  });

  it('[TC-1169][RFC-001] confirmar activa el factor y abre la ventana de verificación; no se confirma dos veces', () => {
    const f = nuevo();
    f.confirmar(100, T0);
    assert.equal(f.activo, true);
    assert.equal(f.estaVerificado(min(1)), true);
    assert.equal(codigo(() => f.confirmar(101, T0)), 'MFA_YA_ACTIVO');
  });

  it('[TC-1170][RFC-001] la verificación vale exactamente 10 minutos (frontera estricta, como RN-05)', () => {
    const f = activo();
    assert.equal(REGLAS_MFA.VENTANA_VERIFICACION_MIN, 10);
    assert.equal(f.estaVerificado(new Date(min(10).getTime() - 1)), true);
    assert.equal(f.estaVerificado(min(10)), false, 'en el instante exacto ya venció');
  });

  it('[TC-1171][RFC-001] un código no se puede reutilizar: el mismo intervalo o uno anterior se rechaza (anti-repetición)', () => {
    const f = activo();
    assert.equal(codigo(() => f.verificarCodigo(100, min(1))), 'MFA_CODIGO_INVALIDO');
    assert.equal(codigo(() => f.verificarCodigo(99, min(1))), 'MFA_CODIGO_INVALIDO');
    f.verificarCodigo(101, min(1));
    assert.equal(f.ultimoPaso, 101);
    assert.equal(codigo(() => f.verificarCodigo(101, min(2))), 'MFA_CODIGO_INVALIDO');
  });

  it('[TC-1172][RFC-001][RN-11] 5 códigos incorrectos seguidos bloquean 15 minutos y un acierto reinicia el conteo', () => {
    const f = activo();
    for (let i = 0; i < REGLAS_MFA.MAX_FALLOS - 1; i += 1) f.registrarFallo(min(1));
    f.verificarCodigo(101, min(1));
    for (let i = 0; i < REGLAS_MFA.MAX_FALLOS; i += 1) f.registrarFallo(min(2));
    assert.equal(f.estaBloqueado(min(3)), true);
    assert.equal(codigo(() => f.exigirNoBloqueado(min(3))), 'MFA_BLOQUEADO');
    assert.equal(f.estaBloqueado(min(17)), false, 'pasados 15 minutos desde el bloqueo');
  });

  it('[TC-1173][RFC-001] un código de recuperación sirve una sola vez y se descuenta', () => {
    const f = activo();
    assert.equal(f.codigosRestantes, 2);
    f.verificarRecuperacion('h1', min(1));
    assert.equal(f.codigosRestantes, 1);
    assert.equal(f.estaVerificado(min(2)), true);
    assert.equal(codigo(() => f.verificarRecuperacion('h1', min(3))), 'MFA_CODIGO_INVALIDO');
    assert.equal(codigo(() => f.verificarRecuperacion('nada', min(3))), 'MFA_CODIGO_INVALIDO');
  });

  it('[TC-1174][RFC-001] invalidar la verificación (cerrar sesión) la pierde sin desactivar el factor', () => {
    const f = activo();
    f.invalidarVerificacion();
    assert.equal(f.estaVerificado(min(1)), false);
    assert.equal(f.activo, true);
  });
});
