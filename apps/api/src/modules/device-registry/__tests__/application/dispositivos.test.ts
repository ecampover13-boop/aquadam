import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { CONFIG_DISPOSITIVO_DEFECTO, ConfigDispositivoSchema, type ConfigDispositivoInput } from '@aquadam/contracts';
import { DispositivosService } from '../../application/use-cases/dispositivos.service';
import { ClaveDerivadaHmac } from '../../infrastructure/out/clave-derivada.adapter';
import type { DispositivoNuevo, DispositivoRepository, DispositivoVista } from '../../application/ports/out';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';

const actor = (rol: string, permisos: string[]): Actor => ({ id: '11111111-1111-4111-8111-111111111111', nombre: rol, rol, permisos: new Set(permisos) });
const ING = actor('INGENIERO', ['DISPOSITIVOS_GESTIONAR', 'LECTURAS_VER']);
const OPE = actor('OPERADOR', ['LECTURAS_VER']);
const OPE_CFG = actor('OPERADOR', ['LECTURAS_VER', 'DISPOSITIVOS_CONFIGURAR']);
const CIU = actor('CIUDADANO', ['SEMAFORO_VER']);

class RepoMemoria implements DispositivoRepository {
  readonly filas = new Map<string, DispositivoVista>();
  async embalseExiste(id: string) { return id === 'E1'; }
  async crear(d: DispositivoNuevo) {
    if ([...this.filas.values()].some((x) => x.codigo === d.codigo)) throw new DomainError('DISPOSITIVO_DUPLICADO', 'dup');
    const v: DispositivoVista = {
      id: d.id, codigo: d.codigo, nombre: d.nombre, tipo: d.tipo, estado: 'ACTIVO', embalseId: d.embalseId, embalseNombre: 'Embalse', claveVersion: 1, configuracion: { ...CONFIG_DISPOSITIVO_DEFECTO }, configVersion: 1,
      ultimaSenal: null, registradoPor: 'Ing', creadoEn: new Date(), revocadoEn: null,
      canales: d.canales.map((c) => ({ sensorId: `s-${c.codigo}`, codigo: c.codigo, tipo: c.tipo, unidad: c.unidad, estado: 'OK' as const, ultimoValor: null })),
    };
    this.filas.set(d.id, v);
    return v;
  }
  async porId(id: string) { return this.filas.get(id) ?? null; }
  async porCodigo(c: string) { return [...this.filas.values()].find((x) => x.codigo === c) ?? null; }
  async listar() { return [...this.filas.values()]; }
  async subirVersion(id: string, v: number) { this.filas.set(id, { ...this.filas.get(id)!, claveVersion: v }); }
  async revocar(id: string, c: Date) { this.filas.set(id, { ...this.filas.get(id)!, estado: 'REVOCADO', revocadoEn: c }); }
  async guardarConfig(id: string, c: ConfigDispositivoInput, v: number) { this.filas.set(id, { ...this.filas.get(id)!, configuracion: c, configVersion: v }); }
  async tocarSenal(id: string, c: Date) { this.filas.set(id, { ...this.filas.get(id)!, ultimaSenal: c }); }
}

const AHORA = new Date('2026-12-14T12:00:00Z');
let n = 0;
function crear() {
  const repo = new RepoMemoria();
  const auditoria: string[] = [];
  const claves = new ClaveDerivadaHmac('secreto-maestro-de-prueba');
  const svc = new DispositivosService({
    repo, claves,
    uow: { run: (fn) => fn() },
    audit: { registrar: async (r) => void auditoria.push(`${r.accion}:${r.resultado}`) },
    clock: { now: () => AHORA },
    ids: { uuid: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` },
  });
  return { repo, svc, auditoria, claves };
}
const REGISTRO = {
  codigo: 'ESP32-RC-01', nombre: 'Nivel Río Claro', tipo: 'SENSOR' as const, embalseId: 'E1',
  canales: [{ codigo: 'NV-RC-9', tipo: 'NIVEL' as const, unidad: 'm', rangoMin: 0, rangoMax: 20, saltoMaximo: 2 }],
};
const firmar = (clave: string, ts: number, nonce: string, cuerpo: string) => createHmac('sha256', clave).update(`${ts}.${nonce}.${cuerpo}`).digest('hex');
const lote = (codigo: string) => JSON.stringify({ lecturas: [{ sensorCodigo: codigo, valor: 5.2, ts: AHORA.toISOString() }] });

test('[TC-1013][RF-15][RF-02] solo ADMIN/INGENIERO registran; el operador ve la lista y el ciudadano no ve nada', async () => {
  const { svc, auditoria } = crear();
  await assert.rejects(svc.registrar(REGISTRO, OPE), { codigo: 'PERMISO_DENEGADO' });
  const r = await svc.registrar(REGISTRO, ING);
  assert.equal(r.clave.length, 64);
  assert.equal((await svc.listar(OPE)).length, 1);
  await assert.rejects(svc.listar(CIU), { codigo: 'PERMISO_DENEGADO' });
  assert.ok(auditoria.includes('DISPOSITIVO_REGISTRAR:OK'));
});

test('[TC-1014][RF-15] no se registra un dispositivo repetido, con canales repetidos ni en un sitio inexistente', async () => {
  const { svc } = crear();
  await svc.registrar(REGISTRO, ING);
  await assert.rejects(svc.registrar({ ...REGISTRO, canales: [] }, ING), { codigo: 'DISPOSITIVO_DUPLICADO' });
  await assert.rejects(svc.registrar({ ...REGISTRO, codigo: 'OTRO-01', canales: [REGISTRO.canales[0], { ...REGISTRO.canales[0] }] }, ING), { codigo: 'DISPOSITIVO_DUPLICADO' });
  await assert.rejects(svc.registrar({ ...REGISTRO, codigo: 'OTRO-02', embalseId: 'NO' }, ING), { codigo: 'NO_ENCONTRADO' });
});

test('[TC-1015][RN-D4][RF-15] una firma correcta autentica al dispositivo; una repetida, errónea o vencida se rechaza', async () => {
  const { svc } = crear();
  const { clave } = await svc.registrar(REGISTRO, ING);
  const ts = AHORA.getTime();
  const cuerpo = lote('NV-RC-9');
  const base = { dispositivo: 'ESP32-RC-01', ts, cuerpo };
  const ok = await svc.autenticar({ ...base, nonce: 'a1', firma: firmar(clave, ts, 'a1', cuerpo) });
  assert.equal(ok?.nombre, 'dispositivo:ESP32-RC-01');
  assert.ok(ok?.permisos.has('LECTURAS_INGESTAR'));
  await assert.rejects(svc.autenticar({ ...base, nonce: 'a1', firma: firmar(clave, ts, 'a1', cuerpo) }), { codigo: 'FIRMA_REPETIDA' });
  await assert.rejects(svc.autenticar({ ...base, nonce: 'a2', firma: firmar('0'.repeat(64), ts, 'a2', cuerpo) }), { codigo: 'FIRMA_DISPOSITIVO_INVALIDA' });
  await assert.rejects(svc.autenticar({ ...base, ts: ts - 120_000, nonce: 'a3', firma: firmar(clave, ts - 120_000, 'a3', cuerpo) }), { codigo: 'FIRMA_DISPOSITIVO_INVALIDA' });
  await assert.rejects(svc.autenticar({ ...base, nonce: 'a4', firma: firmar(clave, ts, 'a4', cuerpo + ' ') }), { codigo: 'FIRMA_DISPOSITIVO_INVALIDA' }); // cuerpo alterado
});

test('[TC-1016][RN-D3][RF-15] al rotar la clave, la anterior deja de valer y la nueva sí', async () => {
  const { svc } = crear();
  const { clave: vieja, dispositivo } = await svc.registrar(REGISTRO, ING);
  const { clave: nueva } = await svc.rotarClave(dispositivo.id, ING);
  assert.notEqual(vieja, nueva);
  const ts = AHORA.getTime();
  const cuerpo = lote('NV-RC-9');
  await assert.rejects(svc.autenticar({ dispositivo: 'ESP32-RC-01', ts, nonce: 'b1', cuerpo, firma: firmar(vieja, ts, 'b1', cuerpo) }), { codigo: 'FIRMA_DISPOSITIVO_INVALIDA' });
  assert.ok(await svc.autenticar({ dispositivo: 'ESP32-RC-01', ts, nonce: 'b2', cuerpo, firma: firmar(nueva, ts, 'b2', cuerpo) }));
});

test('[TC-1017][RN-D1][RF-15] un dispositivo revocado no puede enviar aunque su firma sea válida, y no se revoca dos veces', async () => {
  const { svc, auditoria } = crear();
  const { clave, dispositivo } = await svc.registrar(REGISTRO, ING);
  await svc.revocar(dispositivo.id, ING);
  const ts = AHORA.getTime();
  const cuerpo = lote('NV-RC-9');
  await assert.rejects(svc.autenticar({ dispositivo: 'ESP32-RC-01', ts, nonce: 'c1', cuerpo, firma: firmar(clave, ts, 'c1', cuerpo) }), { codigo: 'DISPOSITIVO_REVOCADO' });
  await assert.rejects(svc.revocar(dispositivo.id, ING), { codigo: 'DISPOSITIVO_REVOCADO' });
  assert.ok(auditoria.includes('DISPOSITIVO_REVOCAR:OK'));
});

test('[TC-1018][RN-D2][RF-15] un dispositivo no puede enviar lecturas de un canal que no es suyo', async () => {
  const { svc } = crear();
  const { clave } = await svc.registrar(REGISTRO, ING);
  const ts = AHORA.getTime();
  const cuerpo = lote('NV-DE-OTRO');
  await assert.rejects(svc.autenticar({ dispositivo: 'ESP32-RC-01', ts, nonce: 'd1', cuerpo, firma: firmar(clave, ts, 'd1', cuerpo) }), { codigo: 'CANAL_AJENO' });
});

test('[TC-1019][RF-15] un código que no es de un dispositivo registrado devuelve null (camino heredado del simulador)', async () => {
  const { svc } = crear();
  assert.equal(await svc.autenticar({ dispositivo: 'simulador-campo', ts: AHORA.getTime(), nonce: '', firma: '', cuerpo: '{}' }), null);
});

test('[TC-1020][RNF-02][RF-15] la clave derivada es estable por versión, distinta por dispositivo y por versión', () => {
  const c = new ClaveDerivadaHmac('maestro');
  assert.equal(c.derivar('d1', 1), c.derivar('d1', 1));
  assert.notEqual(c.derivar('d1', 1), c.derivar('d1', 2));
  assert.notEqual(c.derivar('d1', 1), c.derivar('d2', 1));
  assert.notEqual(c.derivar('d1', 1), new ClaveDerivadaHmac('otro').derivar('d1', 1));
});

test('[TC-1023][RF-15][RF-02] el operador con permiso de configurar ajusta el equipo pero no lo registra ni lo revoca; sin el permiso no puede ajustar', async () => {
  const { svc, auditoria } = crear();
  const { dispositivo } = await svc.registrar(REGISTRO, ING);
  const nueva = { ...CONFIG_DISPOSITIVO_DEFECTO, intervaloS: 60, ajusteM: -0.15 };
  const r = await svc.configurar(dispositivo.id, nueva, OPE_CFG);
  assert.equal(r.configVersion, 2);
  assert.equal(r.configuracion.intervaloS, 60);
  await assert.rejects(svc.configurar(dispositivo.id, nueva, OPE), { codigo: 'PERMISO_DENEGADO' });
  await assert.rejects(svc.revocar(dispositivo.id, OPE_CFG), { codigo: 'PERMISO_DENEGADO' });
  await assert.rejects(svc.registrar({ ...REGISTRO, codigo: 'X-0001' }, OPE_CFG), { codigo: 'PERMISO_DENEGADO' });
  assert.ok(auditoria.includes('DISPOSITIVO_CONFIGURAR:OK'));
});

test('[TC-1024][RF-15][RN-D1] el equipo descarga su configuración vigente con la versión; un revocado ya no puede configurarse ni descargarla', async () => {
  const { svc } = crear();
  const { dispositivo } = await svc.registrar(REGISTRO, ING);
  await svc.configurar(dispositivo.id, { ...CONFIG_DISPOSITIVO_DEFECTO, enPausa: true }, ING);
  const c = await svc.paraDispositivo('ESP32-RC-01');
  assert.equal(c.enPausa, true);
  assert.equal(c.version, 2);
  assert.equal(c.horaServidorMs, AHORA.getTime());
  await svc.revocar(dispositivo.id, ING);
  await assert.rejects(svc.paraDispositivo('ESP32-RC-01'), { codigo: 'DISPOSITIVO_REVOCADO' });
  await assert.rejects(svc.configurar(dispositivo.id, CONFIG_DISPOSITIVO_DEFECTO, ING), { codigo: 'DISPOSITIVO_REVOCADO' });
});

test('[TC-1025][RF-15] los ajustes se validan: intervalo entre 5 y 3600 s, muestras 1..15 y calibración acotada', () => {
  const ok = (c: Partial<ConfigDispositivoInput>) => ConfigDispositivoSchema.safeParse({ ...CONFIG_DISPOSITIVO_DEFECTO, ...c }).success;
  assert.equal(ok({}), true);
  assert.equal(ok({ intervaloS: 4 }), false);
  assert.equal(ok({ intervaloS: 3601 }), false);
  assert.equal(ok({ intervaloS: 10.5 }), false);
  assert.equal(ok({ muestras: 0 }), false);
  assert.equal(ok({ muestras: 16 }), false);
  assert.equal(ok({ ajusteM: 51 }), false);
  assert.equal(ok({ alturaSensorM: -1 }), false);
});
