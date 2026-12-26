/**
 * Prueba de integración contra PostgreSQL REAL: REQ-C02 (emergencia estructural). Repositorio Prisma real sobre la
 * tabla emergencias_estructurales y su vínculo con maniobras_compuertas. Comprueba vigencia y caducidad (con `<`),
 * levantamiento, bloqueo optimista y la maniobra de emergencia con su clave foránea.
 * Requiere DATABASE_URL con los scripts SQL cargados.
 */
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../../../platform/persistence/prisma.service';
import { actor } from '../../../../shared-kernel/__tests__/fakes';
import { PrismaEmergenciaRepository } from '../../infrastructure/out/persistence/prisma-emergencia.repository';
import { PrismaManiobraRepository } from '../../infrastructure/out/persistence/prisma-maniobra.repository';
import { EmergenciaEstructural } from '../../domain/model/emergencia';
import { Maniobra } from '../../domain/model/maniobra';
import { AperturaPct } from '../../domain/model/apertura-pct';

const prisma = new PrismaService();
const emergencias = new PrismaEmergenciaRepository(prisma);
const maniobras = new PrismaManiobraRepository(prisma);
let embalseId = '';
let compuertaId = '';
let usuario = { id: '', nombre: 'Ingeniero de emergencia' };
const T0 = new Date('2026-12-26T10:00:00Z');
const min = (n: number) => new Date(T0.getTime() + n * 60_000);
const declarar = () => EmergenciaEstructural.declarar({ id: randomUUID(), embalseId, justificacion: 'Fisura en el cuerpo de la presa, riesgo de colapso', declarante: actor(usuario.id, 'INGENIERO', [], usuario.nombre), ahora: T0 });

beforeAll(async () => {
  await prisma.$connect();
  const c = await prisma.compuerta.findFirstOrThrow();
  compuertaId = c.id;
  embalseId = c.embalseId;
  const rol = await prisma.rol.findFirstOrThrow();
  const u = await prisma.usuario.create({ data: { nombre: usuario.nombre, email: `em-${randomUUID()}@prueba.local`, passwordHash: 'x', rolId: rol.id } });
  usuario = { id: u.id, nombre: u.nombre };
  await prisma.maniobra.deleteMany({ where: { compuertaId } });
  await prisma.emergenciaEstructural.deleteMany({ where: { embalseId } });
});
afterAll(async () => {
  await prisma.maniobra.deleteMany({ where: { compuertaId } });
  await prisma.emergenciaEstructural.deleteMany({ where: { embalseId } });
  await prisma.usuario.delete({ where: { id: usuario.id } });
  await prisma.$disconnect();
});

describe('[TC-1201][REQ-C02] emergencia estructural con PostgreSQL real', () => {
  it('declarada y guardada, es la vigente del embalse hasta 60 minutos; en el minuto 60 exacto ya venció', async () => {
    const e = declarar();
    await emergencias.guardar(e);
    expect((await emergencias.vigenteDelEmbalse(embalseId, min(59)))?.id).toBe(e.id);
    expect(await emergencias.vigenteDelEmbalse(embalseId, min(60))).toBeNull();
    const leida = await emergencias.porId(e.id);
    expect(leida?.caducaEn.toISOString()).toBe(min(60).toISOString());
  });

  it('[TC-1202] levantarla la deja de dar como vigente y no se levanta dos veces', async () => {
    await prisma.emergenciaEstructural.deleteMany({ where: { embalseId } });
    const e = declarar();
    await emergencias.guardar(e);
    e.levantar(actor(usuario.id, 'INGENIERO', [], usuario.nombre), 'Se confirmó que la fisura es superficial', min(5));
    await emergencias.guardar(e);
    expect(await emergencias.vigenteDelEmbalse(embalseId, min(6))).toBeNull();
    const leida = await emergencias.porId(e.id);
    expect(() => leida!.levantar(actor(usuario.id, 'INGENIERO', [], usuario.nombre), 'otra vez', min(7))).toThrow(/ya fue levantada/);
  });

  it('[TC-1203] dos levantamientos simultáneos sobre la misma versión: uno se guarda y el otro da CONFLICTO_CONCURRENCIA', async () => {
    await prisma.emergenciaEstructural.deleteMany({ where: { embalseId } });
    const e = declarar();
    await emergencias.guardar(e);
    const a = (await emergencias.porId(e.id))!;
    const b = (await emergencias.porId(e.id))!;
    const quien = actor(usuario.id, 'INGENIERO', [], usuario.nombre);
    a.levantar(quien, 'Levantamiento A', min(5));
    b.levantar(quien, 'Levantamiento B', min(5));
    const r = await Promise.allSettled([emergencias.guardar(a), emergencias.guardar(b)]);
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    const rechazo = r.find((x): x is PromiseRejectedResult => x.status === 'rejected');
    expect(rechazo?.reason).toMatchObject({ codigo: 'CONFLICTO_CONCURRENCIA' });
  });

  it('[TC-1204] una maniobra de emergencia se guarda ligada a su emergencia por clave foránea y se lee como emergencia', async () => {
    await prisma.emergenciaEstructural.deleteMany({ where: { embalseId } });
    const e = declarar();
    await emergencias.guardar(e);
    const m = Maniobra.reconstituir({
      id: randomUUID(), compuertaId, aperturaAnterior: AperturaPct.de(0), aperturaObjetivo: AperturaPct.de(60), estado: 'SOLICITADA',
      modo: 'REMOTO', justificacion: 'apertura de emergencia', idempotencyKey: randomUUID(), emergenciaId: e.id,
      solicitadaPor: usuario, autorizadaPor: null, autorizadaEn: null, caudalSimuladoM3s: null, simuladaEn: null, ejecucionIniciadaEn: null,
      finalizadaEn: null, confirmadaManualPor: null, motivo: null, creadaEn: T0, actualizadaEn: T0, version: 0,
    } as never);
    await maniobras.guardar(m);
    const leida = await maniobras.porId(m.id);
    expect(leida?.esEmergencia).toBe(true);
    expect(leida?.aperturaObjetivo.valor).toBe(60);
    // una emergencia inexistente viola la clave foránea
    const huerfana = Maniobra.reconstituir({ ...m.snapshot(), id: randomUUID(), idempotencyKey: randomUUID(), emergenciaId: randomUUID(), estado: 'CANCELADA' } as never);
    await expect(maniobras.guardar(huerfana)).rejects.toBeDefined();
  });
});
