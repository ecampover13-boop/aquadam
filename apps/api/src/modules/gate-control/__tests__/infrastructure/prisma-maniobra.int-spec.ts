/**
 * Prueba de integración contra PostgreSQL REAL (sin simulacros): RN-03, una sola maniobra activa por compuerta.
 * La regla se apoya en dos capas: el caso de uso (`activaDeCompuerta`) y el índice único parcial
 * `uq_maniobra_activa_por_compuerta` (apps/api/database/01_estructura.sql). Con dos solicitudes simultáneas
 * el caso de uso puede pasar las dos; entonces solo el índice las distingue.
 * Requiere DATABASE_URL (infra/compose.test.yml o el servicio de CI) con los scripts SQL cargados.
 */
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../../../platform/persistence/prisma.service';
import { PrismaManiobraRepository } from '../../infrastructure/out/persistence/prisma-maniobra.repository';
import { Maniobra } from '../../domain/model/maniobra';
import { AperturaPct } from '../../domain/model/apertura-pct';

const prisma = new PrismaService();
const repo = new PrismaManiobraRepository(prisma);
let compuertaId = '';
let usuario = { id: '', nombre: 'Ingeniero de prueba' };

function nueva(estado: 'SOLICITADA' | 'CANCELADA' = 'SOLICITADA') {
  return Maniobra.reconstituir({
    id: randomUUID(),
    compuertaId,
    aperturaAnterior: AperturaPct.de(0),
    aperturaObjetivo: AperturaPct.de(20),
    estado,
    modo: 'REMOTO',
    justificacion: 'prueba de concurrencia RN-03',
    idempotencyKey: randomUUID(),
    emergenciaId: null,
    solicitadaPor: usuario,
    autorizadaPor: null,
    autorizadaEn: null,
    caudalSimuladoM3s: null,
    simuladaEn: null,
    ejecucionIniciadaEn: null,
    finalizadaEn: null,
    confirmadaManualPor: null,
    motivo: null,
    creadaEn: new Date(),
    actualizadaEn: new Date(),
    version: 0,
  } as never);
}

beforeAll(async () => {
  await prisma.$connect();
  const c = await prisma.compuerta.findFirstOrThrow();
  compuertaId = c.id;
  const rol = await prisma.rol.findFirstOrThrow();
  const u = await prisma.usuario.create({
    data: { nombre: usuario.nombre, email: `int-${randomUUID()}@prueba.local`, passwordHash: 'x', rolId: rol.id },
  });
  usuario = { id: u.id, nombre: u.nombre };
  await prisma.maniobra.deleteMany({ where: { compuertaId } });
});

afterAll(async () => {
  await prisma.maniobra.deleteMany({ where: { compuertaId } });
  await prisma.usuario.delete({ where: { id: usuario.id } });
  await prisma.$disconnect();
});

describe('[TC-1193][RN-03][R-10] una maniobra activa por compuerta, con PostgreSQL real', () => {
  it('dos solicitudes simultáneas sobre la misma compuerta: una se acepta y la otra se rechaza con MANIOBRA_ACTIVA_EXISTENTE', async () => {
    const r = await Promise.allSettled([repo.guardar(nueva()), repo.guardar(nueva())]);
    const ok = r.filter((x) => x.status === 'fulfilled');
    const mal = r.filter((x): x is PromiseRejectedResult => x.status === 'rejected');
    expect(ok).toHaveLength(1);
    expect(mal).toHaveLength(1);
    expect(mal[0].reason).toMatchObject({ codigo: 'MANIOBRA_ACTIVA_EXISTENTE' });
    const activas = await prisma.maniobra.count({ where: { compuertaId, estado: { in: ['SOLICITADA', 'SIMULADA', 'AUTORIZADA', 'EN_EJECUCION', 'REQUIERE_MANUAL'] } } });
    expect(activas).toBe(1);
  });

  it('[TC-1194][RN-03] una maniobra terminada o cancelada no ocupa la compuerta', async () => {
    await prisma.maniobra.deleteMany({ where: { compuertaId } });
    await repo.guardar(nueva('CANCELADA'));
    await repo.guardar(nueva('SOLICITADA'));
    await expect(repo.guardar(nueva('SOLICITADA'))).rejects.toMatchObject({ codigo: 'MANIOBRA_ACTIVA_EXISTENTE' });
  });
});
