/**
 * Prueba de integración contra PostgreSQL REAL: RF-15 / RNF-02 (registro de dispositivos de campo). Repositorio Prisma
 * contra `dispositivos`, `dispositivo_sensores` y `sensores_nivel`: alta con canales en una sola transacción, código
 * duplicado, versión de clave, revocación, configuración y última señal. Crea sus propios datos (código `INT-…`) y los borra.
 * Requiere DATABASE_URL con los scripts SQL cargados (infra/compose.test.yml o el servicio de la integración continua).
 */
import { randomUUID } from 'node:crypto';
import { CONFIG_DISPOSITIVO_DEFECTO } from '@aquadam/contracts';
import { PrismaService } from '../../../../platform/persistence/prisma.service';
import { PrismaDispositivoRepository } from '../../infrastructure/out/prisma-dispositivos.repository';

const prisma = new PrismaService();
const repo = new PrismaDispositivoRepository(prisma);
const SUFIJO = randomUUID().slice(0, 8).toUpperCase();
let embalseId = '';
let usuarioId = '';
const ids: string[] = [];

const nuevo = (codigo: string) => ({
  id: randomUUID(),
  codigo,
  nombre: `Dispositivo de prueba ${codigo}`,
  tipo: 'SENSOR' as const,
  embalseId,
  registradoPor: usuarioId,
  canales: [
    { codigo: `${codigo}-NIV`, tipo: 'NIVEL' as const, unidad: 'm', rangoMin: 0, rangoMax: 20, saltoMaximo: 2 },
    { codigo: `${codigo}-CAU`, tipo: 'CAUDAL' as const, unidad: 'm3/s', rangoMin: 0, rangoMax: 500, saltoMaximo: 80 },
  ],
});

async function limpiar() {
  const canales = await prisma.sensorNivel.findMany({ where: { codigo: { startsWith: `INT-${SUFIJO}` } }, select: { id: true } });
  await prisma.dispositivo.deleteMany({ where: { codigo: { startsWith: `INT-${SUFIJO}` } } }); // los enlaces caen en cascada
  await prisma.sensorNivel.deleteMany({ where: { id: { in: canales.map((c) => c.id) } } });
}

beforeAll(async () => {
  await prisma.$connect();
  embalseId = (await prisma.embalse.findFirstOrThrow()).id;
  const rol = await prisma.rol.findFirstOrThrow();
  usuarioId = (await prisma.usuario.create({ data: { nombre: 'Registrador de prueba', email: `int-${randomUUID()}@prueba.local`, passwordHash: 'x', rolId: rol.id } })).id;
});
afterAll(async () => {
  await limpiar();
  await prisma.usuario.delete({ where: { id: usuarioId } });
  await prisma.$disconnect();
});

describe('[TC-1242][RF-15][RNF-02] Registro de dispositivos con PostgreSQL real', () => {
  it('el alta guarda el dispositivo y sus canales juntos, con los valores por defecto y los canales ordenados por código', async () => {
    const d = await repo.crear(nuevo(`INT-${SUFIJO}-A`));
    ids.push(d.id);
    expect(d.estado).toBe('ACTIVO');
    expect(d.claveVersion).toBe(1);
    expect(d.configVersion).toBe(1);
    expect(d.configuracion).toEqual(CONFIG_DISPOSITIVO_DEFECTO);
    expect(d.registradoPor).toBe('Registrador de prueba');
    expect(d.canales.map((c) => c.codigo)).toEqual([`INT-${SUFIJO}-A-CAU`, `INT-${SUFIJO}-A-NIV`]);
    expect(d.canales.every((c) => c.ultimoValor === null && c.estado === 'OK')).toBe(true);
    expect(await prisma.sensorNivel.count({ where: { codigo: { startsWith: `INT-${SUFIJO}-A-` } } })).toBe(2);
  });

  it('[TC-1243] un código repetido se rechaza con DISPOSITIVO_DUPLICADO y no deja canales huérfanos (transacción)', async () => {
    const antes = await prisma.sensorNivel.count({ where: { codigo: { startsWith: `INT-${SUFIJO}` } } });
    await expect(repo.crear(nuevo(`INT-${SUFIJO}-A`))).rejects.toMatchObject({ codigo: 'DISPOSITIVO_DUPLICADO' });
    expect(await prisma.sensorNivel.count({ where: { codigo: { startsWith: `INT-${SUFIJO}` } } })).toBe(antes);
  });

  it('[TC-1244] se busca por id y por código; uno inexistente da null; el embalse se valida en la base', async () => {
    const d = (await repo.porCodigo(`INT-${SUFIJO}-A`))!;
    expect((await repo.porId(d.id))?.codigo).toBe(`INT-${SUFIJO}-A`);
    expect(await repo.porId(randomUUID())).toBeNull();
    expect(await repo.porCodigo('NO-EXISTE')).toBeNull();
    expect(await repo.embalseExiste(embalseId)).toBe(true);
    expect(await repo.embalseExiste(randomUUID())).toBe(false);
  });

  it('[TC-1245] subir la versión de clave, guardar la configuración y registrar la última señal quedan persistidos', async () => {
    const d = (await repo.porCodigo(`INT-${SUFIJO}-A`))!;
    await repo.subirVersion(d.id, 2);
    await repo.guardarConfig(d.id, { ...CONFIG_DISPOSITIVO_DEFECTO, intervaloS: 60, enPausa: true }, 3);
    const cuando = new Date('2031-04-01T12:00:00Z');
    await repo.tocarSenal(d.id, cuando);
    const r = (await repo.porId(d.id))!;
    expect(r.claveVersion).toBe(2);
    expect(r.configVersion).toBe(3);
    expect(r.configuracion).toMatchObject({ intervaloS: 60, enPausa: true });
    expect(r.ultimaSenal?.toISOString()).toBe(cuando.toISOString());
  });

  it('[TC-1246] revocar marca el estado y la fecha, y el listado incluye el dispositivo ordenado', async () => {
    const b = await repo.crear(nuevo(`INT-${SUFIJO}-B`));
    ids.push(b.id);
    const cuando = new Date('2031-04-02T08:00:00Z');
    await repo.revocar(b.id, cuando);
    const r = (await repo.porId(b.id))!;
    expect(r.estado).toBe('REVOCADO');
    expect(r.revocadoEn?.toISOString()).toBe(cuando.toISOString());
    const codigos = (await repo.listar()).map((x) => x.codigo).filter((c) => c.startsWith(`INT-${SUFIJO}`));
    expect(codigos).toEqual([`INT-${SUFIJO}-A`, `INT-${SUFIJO}-B`]);
  });
});
