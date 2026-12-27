/**
 * Prueba de integración contra PostgreSQL REAL: RN-10 y RF-13 (alertas de evacuación). Repositorios Prisma y consultas
 * espaciales de PostGIS: la alerta se guarda y se reconstruye, el bloqueo optimista detecta dos escrituras sobre la
 * misma versión, el ciclo EMITIDA, CONFIRMADA y CERRADA sobrevive en la base, y los ciudadanos suscritos se buscan por
 * ubicación (punto dentro de la zona y radio en metros). Borra lo que crea.
 * Requiere DATABASE_URL con los scripts SQL cargados (infra/compose.test.yml o el servicio de la integración continua).
 */
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../../../platform/persistence/prisma.service';
import { actor } from '../../../../shared-kernel/__tests__/fakes';
import { AlertaEvacuacion } from '../../domain/alerta-evacuacion';
import { PostgisSuscriptores, PrismaAlertaRepository, PrismaZonaRepository } from '../../infrastructure/out/adapters';

const prisma = new PrismaService();
const alertas = new PrismaAlertaRepository(prisma);
const zonas = new PrismaZonaRepository(prisma);
const suscriptores = new PostgisSuscriptores(prisma);
const T0 = new Date('2031-03-01T10:00:00Z');
let zonaId = '';
let usuarioId = '';
const creadas: string[] = [];
const codigoDe = async (p: Promise<unknown>) => { try { await p; return null; } catch (e) { return (e as { codigo?: string }).codigo ?? String(e); } };

const emitir = () => {
  const a = AlertaEvacuacion.emitir({
    id: randomUUID(), zonaId, nivel: 'ROJO', mensaje: 'Evacuación de prueba de integración', ahora: T0,
    emisor: actor(usuarioId, 'INGENIERO', [], 'Ingeniero de alertas'),
  });
  creadas.push(a.id);
  return a;
};

beforeAll(async () => {
  await prisma.$connect();
  const rol = await prisma.rol.findUniqueOrThrow({ where: { codigo: 'INGENIERO' } });
  usuarioId = (await prisma.usuario.create({ data: { nombre: 'Ingeniero de alertas', email: `alertas-${randomUUID()}@prueba.local`, passwordHash: 'x', rolId: rol.id } })).id;
  zonaId = (await zonas.todas())[0]!.id;
});
afterAll(async () => {
  await prisma.$executeRaw`DELETE FROM ciudadanos_suscritos WHERE usuario_id = ${usuarioId}::uuid`;
  await prisma.alertaEvacuacion.deleteMany({ where: { id: { in: creadas } } });
  await prisma.usuario.delete({ where: { id: usuarioId } });
  await prisma.$disconnect();
});

describe('[TC-1225][RN-10] Alertas de evacuación con PostgreSQL real', () => {
  it('la zona se lee con su geometría y la alerta emitida se guarda y se reconstruye igual', async () => {
    const z = await zonas.porId(zonaId);
    expect(z?.geometria.type).toBe('Polygon');
    const a = emitir();
    await alertas.guardar(a);
    const leida = await alertas.porId(a.id);
    expect(leida?.snapshot()).toMatchObject({ zonaId, nivel: 'ROJO', estado: 'EMITIDA', enviados: 0, version: 0, emitidaPor: { id: usuarioId, nombre: 'Ingeniero de alertas' } });
    expect((await alertas.activaDeZona(zonaId))?.id).toBeDefined();
  });

  it('[TC-1226] el ciclo EMITIDA, CONFIRMADA y CERRADA se persiste con su versión y su justificación', async () => {
    const a = emitir();
    await alertas.guardar(a);
    a.registrarEntrega(10, 6); // 60 %: bajo el mínimo de entrega, exige justificación
    expect(() => a.confirmar(null, T0)).toThrow(/Entrega insuficiente/);
    a.confirmar('Sirenas operativas y brigadas en terreno', new Date(T0.getTime() + 60_000));
    await alertas.guardar(a);
    const c = await alertas.porId(a.id);
    expect(c?.snapshot()).toMatchObject({ estado: 'CONFIRMADA', enviados: 10, entregados: 6, justificacion: 'Sirenas operativas y brigadas en terreno', version: 1 });
    expect((await alertas.zonasConAlertaConfirmada([zonaId])).has(zonaId)).toBe(true);
    c!.cerrar(new Date(T0.getTime() + 120_000));
    await alertas.guardar(c!);
    expect((await alertas.porId(a.id))?.snapshot()).toMatchObject({ estado: 'CERRADA', version: 2 });
    expect((await alertas.listar({ estado: 'CERRADA' })).some((x) => x.id === a.id)).toBe(true);
    expect((await alertas.listar({ estado: 'ACTIVAS' })).some((x) => x.id === a.id)).toBe(false);
  });

  it('[TC-1227] dos escrituras sobre la misma versión: la segunda se rechaza (bloqueo optimista)', async () => {
    const a = emitir();
    await alertas.guardar(a);
    const x = (await alertas.porId(a.id))!;
    const y = (await alertas.porId(a.id))!;
    x.registrarEntrega(5, 5);
    y.registrarEntrega(5, 1);
    await alertas.guardar(x);
    expect(await codigoDe(alertas.guardar(y))).toBe('CONFLICTO_CONCURRENCIA');
    expect((await alertas.porId(a.id))?.snapshot().entregados).toBe(5);
  });

  it('[TC-1228][RF-13] PostGIS elige a los suscritos por ubicación: dentro de la zona o en el radio, y no a los lejanos ni a los inactivos', async () => {
    const antes = (await alertas.suscritosPorZona()).get(zonaId) ?? 0;
    const ins = (token: string, desplazamiento: number, radio: number, activo: boolean) => prisma.$executeRaw`
      INSERT INTO ciudadanos_suscritos (usuario_id, ubicacion, radio_m, push_token, activo)
      SELECT ${usuarioId}::uuid, ST_Translate(ST_PointOnSurface(geom), ${desplazamiento}, 0), ${radio}::int, ${token}, ${activo}
      FROM zonas_riesgo WHERE id = ${zonaId}::uuid`;
    await ins('T-DENTRO', 0, 2000, true);
    await ins('T-LEJOS', 1, 2000, true); // un grado de longitud: más de 100 km
    await ins('T-INACTIVO', 0, 2000, false);
    const tokens = await suscriptores.tokensEnZona(zonaId);
    expect(tokens).toContain('T-DENTRO');
    expect(tokens).not.toContain('T-LEJOS');
    expect(tokens).not.toContain('T-INACTIVO');
    expect((await alertas.suscritosPorZona()).get(zonaId)).toBe(antes + 1); // solo el activo y contenido en la zona
  });
});
