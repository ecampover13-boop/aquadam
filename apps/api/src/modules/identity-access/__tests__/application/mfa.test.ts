/** RFC-001 — TOTP (RFC 6238), cifrado del secreto y casos de uso del segundo factor con adaptadores en memoria. */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import { AuditoriaEnMemoria, RelojFijo, UoWEnMemoria, actor } from '../../../../shared-kernel/__tests__/fakes';
import { MfaService, type MfaDeps } from '../../application/use-cases/mfa.service';
import type { FactorMfaRepository } from '../../application/ports/out';
import type { FactorMfa } from '../../domain/factor-mfa';
import { CifradoAesGcm, TotpRfc6238, base32Codificar, base32Decodificar, codigoTotp } from '../../infrastructure/out/mfa-adapters';
import { CryptoSecretos } from '../../infrastructure/out/adapters';

class FactoresMem implements FactorMfaRepository {
  filas = new Map<string, FactorMfa>();
  async porUsuario(id: string) { return this.filas.get(id) ?? null; }
  async guardar(f: FactorMfa) { this.filas.set(f.usuarioId, f); }
  async eliminar(id: string) { this.filas.delete(id); }
}
const rechazo = async (p: Promise<unknown>) => {
  try { await p; } catch (e) { assert.ok(e instanceof DomainError, String(e)); return e.codigo; }
  return assert.fail('Se esperaba un error de dominio');
};

const ING = actor('ing-1', 'INGENIERO', ['MANIOBRA_SOLICITAR'], 'Ing. Uno');
const ADM = actor('adm-1', 'ADMIN', ['MFA_RESTABLECER'], 'Admin');
const totp = new TotpRfc6238();
/** El código que mostraría la aplicación autenticadora en el instante del reloj. */
const codigoActual = (secreto: string, ahora: Date, desfase = 0) => codigoTotp(base32Decodificar(secreto), Math.floor(ahora.getTime() / 30_000) + desfase);

function escenario() {
  const factores = new FactoresMem();
  const audit = new AuditoriaEnMemoria();
  const reloj = new RelojFijo();
  const sesionesCerradas: string[] = [];
  const deps: MfaDeps = {
    factores, totp, cifrado: new CifradoAesGcm('material-de-prueba-de-32-caracteres-xx'), secretos: new CryptoSecretos(),
    uow: new UoWEnMemoria(), audit, clock: reloj,
    cuentaDe: async (a) => `${a.id}@aquadam.local`,
    cerrarSesionesDe: async (id) => { sesionesCerradas.push(id); },
  };
  return { svc: new MfaService(deps), factores, audit, reloj, sesionesCerradas };
}
async function activar(e: ReturnType<typeof escenario>) {
  const r = await e.svc.iniciarEnrolamiento(ING);
  await e.svc.confirmarEnrolamiento(codigoActual(r.secreto, e.reloj.now()), ING);
  return r;
}

describe('RFC-001 · TOTP y cifrado', () => {
  it('[TC-1175][RFC-001] coincide con el vector de prueba de la RFC 6238 y el base32 va y vuelve', () => {
    const clave = Buffer.from('12345678901234567890');
    assert.equal(codigoTotp(clave, Math.floor(59 / 30), 8), '94287082');
    assert.equal(codigoTotp(clave, Math.floor(1111111109 / 30), 8), '07081804');
    assert.equal(base32Codificar(clave), 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
    assert.deepEqual(base32Decodificar('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'), clave);
    const s = totp.generarSecreto();
    assert.match(s, /^[A-Z2-7]{32}$/);
  });

  it('[TC-1176][RFC-001] acepta el intervalo actual y uno de tolerancia, y nada más lejano', () => {
    const s = totp.generarSecreto();
    const t = new Date('2026-12-24T10:00:10Z');
    const paso = Math.floor(t.getTime() / 30_000);
    assert.equal(totp.verificar(s, codigoActual(s, t), t), paso);
    assert.equal(totp.verificar(s, codigoActual(s, t, -1), t), paso - 1);
    assert.equal(totp.verificar(s, codigoActual(s, t, 1), t), paso + 1);
    assert.equal(totp.verificar(s, codigoActual(s, t, 2), t), null);
    assert.equal(totp.verificar(s, codigoActual(s, t, -2), t), null);
    for (const malo of ['', '12345', '1234567', 'abcdef', '12 456']) assert.equal(totp.verificar(s, malo, t), null, malo);
  });

  it('[TC-1177][RFC-001] el secreto se cifra (no aparece en claro), se descifra y una alteración se detecta', () => {
    const c = new CifradoAesGcm('material-de-prueba-de-32-caracteres-xx');
    const x = c.cifrar('JBSWY3DPEHPK3PXP');
    assert.ok(!x.includes('JBSWY3DPEHPK3PXP'));
    assert.equal(c.descifrar(x), 'JBSWY3DPEHPK3PXP');
    assert.notEqual(c.cifrar('JBSWY3DPEHPK3PXP'), x, 'cada cifrado usa un vector de inicio nuevo');
    const [iv, tag, datos] = x.split('.');
    assert.throws(() => c.descifrar([iv, tag, Buffer.from('otro').toString('base64')].join('.')));
    assert.throws(() => new CifradoAesGcm('otra-clave-distinta-de-32-caracteres-x').descifrar(x));
    assert.ok(datos);
  });

  it('[TC-1178][RFC-001] la URI otpauth y los códigos de recuperación tienen el formato esperado', () => {
    const u = totp.uriOtpauth('ABC234', 'ing@aquadam.local');
    assert.match(u, /^otpauth:\/\/totp\/AquaDam%20Control:ing%40aquadam\.local\?secret=ABC234&issuer=AquaDam%20Control&algorithm=SHA1&digits=6&period=30$/);
    const c = totp.codigosRecuperacion(8);
    assert.equal(new Set(c).size, 8);
    for (const x of c) assert.match(x, /^[0-9A-F]{4}-[0-9A-F]{4}$/);
  });
});

describe('RFC-001 · casos de uso del segundo factor', () => {
  it('[TC-1179][RFC-001][RF-10] enrolar devuelve secreto, URI y 8 códigos una sola vez; guarda solo el secreto cifrado y los hashes; audita', async () => {
    const e = escenario();
    const r = await e.svc.iniciarEnrolamiento(ING);
    assert.equal(r.codigosRecuperacion.length, 8);
    assert.match(r.uriOtpauth, new RegExp(`secret=${r.secreto}`));
    const guardado = JSON.stringify(e.factores.filas.get(ING.id)!.snapshot());
    assert.ok(!guardado.includes(r.secreto), 'el secreto no se guarda en claro');
    for (const c of r.codigosRecuperacion) assert.ok(!guardado.includes(c), 'los códigos de recuperación no se guardan en claro');
    assert.deepEqual(await e.svc.estado(ING), { activo: false, pendiente: true, verificadoHasta: null, codigosRecuperacionRestantes: 0 });
    assert.deepEqual(e.audit.acciones(), ['MFA_ENROLAR:OK']);
  });

  it('[TC-1180][RFC-001] confirmar con el código de la aplicación activa el factor; con uno incorrecto no', async () => {
    const e = escenario();
    const r = await e.svc.iniciarEnrolamiento(ING);
    assert.equal(await rechazo(e.svc.confirmarEnrolamiento('000000', ING)), 'MFA_CODIGO_INVALIDO');
    assert.equal((await e.svc.estado(ING)).activo, false);
    await e.svc.confirmarEnrolamiento(codigoActual(r.secreto, e.reloj.now()), ING);
    const st = await e.svc.estado(ING);
    assert.equal(st.activo, true);
    assert.equal(st.codigosRecuperacionRestantes, 8);
    assert.deepEqual(e.audit.acciones(), ['MFA_ENROLAR:OK', 'MFA_CONFIRMAR:DENEGADO', 'MFA_CONFIRMAR:OK']);
  });

  it('[TC-1181][RFC-001] no se enrola dos veces una cuenta con el factor activo', async () => {
    const e = escenario();
    await activar(e);
    assert.equal(await rechazo(e.svc.iniciarEnrolamiento(ING)), 'MFA_YA_ACTIVO');
  });

  it('[TC-1182][RFC-001] exigirVerificado: sin enrolar → MFA_REQUERIDO; enrolada pero vencida la ventana → MFA_NO_VERIFICADA; verificada → pasa', async () => {
    const e = escenario();
    assert.equal(await rechazo(e.svc.exigirVerificado(ING)), 'MFA_REQUERIDO');
    const r = await activar(e);
    await e.svc.exigirVerificado(ING);
    e.reloj.avanzar(10 * 60);
    assert.equal(await rechazo(e.svc.exigirVerificado(ING)), 'MFA_NO_VERIFICADA');
    // El código del mismo intervalo ya se usó al confirmar: hay que esperar al siguiente
    e.reloj.avanzar(30);
    await e.svc.verificar(codigoActual(r.secreto, e.reloj.now()), ING);
    await e.svc.exigirVerificado(ING);
  });

  it('[TC-1183][RFC-001] un código ya usado no sirve otra vez (anti-repetición) aunque siga dentro de la tolerancia de tiempo', async () => {
    const e = escenario();
    const r = await activar(e);
    e.reloj.avanzar(35); // el código del intervalo del enrolamiento ya se usó: se espera al siguiente
    const c = codigoActual(r.secreto, e.reloj.now());
    await e.svc.verificar(c, ING);
    assert.equal(await rechazo(e.svc.verificar(c, ING)), 'MFA_CODIGO_INVALIDO');
  });

  it('[TC-1184][RFC-001][RN-11] 5 códigos incorrectos bloquean 15 minutos, incluso con el código correcto después; luego se recupera', async () => {
    const e = escenario();
    const r = await activar(e);
    for (let i = 0; i < 5; i += 1) assert.equal(await rechazo(e.svc.verificar('111111', ING)), 'MFA_CODIGO_INVALIDO');
    e.reloj.avanzar(35);
    assert.equal(await rechazo(e.svc.verificar(codigoActual(r.secreto, e.reloj.now()), ING)), 'MFA_BLOQUEADO');
    e.reloj.avanzar(15 * 60);
    await e.svc.verificar(codigoActual(r.secreto, e.reloj.now()), ING);
    assert.equal((await e.svc.estado(ING)).activo, true);
  });

  it('[TC-1185][RFC-001] un código de recuperación abre la verificación una sola vez', async () => {
    const e = escenario();
    const r = await activar(e);
    e.reloj.avanzar(11 * 60);
    const rec = r.codigosRecuperacion[0]!;
    await e.svc.verificar(rec, ING);
    assert.equal((await e.svc.estado(ING)).codigosRecuperacionRestantes, 7);
    e.reloj.avanzar(11 * 60);
    assert.equal(await rechazo(e.svc.verificar(rec, ING)), 'MFA_CODIGO_INVALIDO');
  });

  it('[TC-1186][RFC-001][RN-12] solo un administrador restablece el factor de otra persona, nunca el propio; cierra sus sesiones y queda auditado', async () => {
    const e = escenario();
    await activar(e);
    assert.equal(await rechazo(e.svc.restablecer(ING.id, ING)), 'PERMISO_DENEGADO');
    assert.equal(await rechazo(e.svc.restablecer(ADM.id, ADM)), 'AUTOGESTION_NO_PERMITIDA');
    await e.svc.restablecer(ING.id, ADM);
    assert.equal((await e.svc.estado(ING)).activo, false);
    assert.deepEqual(e.sesionesCerradas, [ING.id]);
    assert.ok(e.audit.acciones().includes('MFA_RESTABLECER:OK'));
    assert.equal(await rechazo(e.svc.exigirVerificado(ING)), 'MFA_REQUERIDO');
  });
});
