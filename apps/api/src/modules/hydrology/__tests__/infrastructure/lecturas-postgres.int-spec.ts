/**
 * Prueba de integración contra PostgreSQL REAL: RF-02 (lecturas hidrológicas). Repositorios Prisma de sensores y
 * lecturas contra la tabla `lecturas_hidrologicas`: reenvíos sin duplicar (restricción única sensor+ts), series crudas
 * y agregadas con `date_bin` en la base, exclusión de lecturas descartadas y heartbeat del sensor.
 * Usa fechas del año 2031 para no mezclarse con datos del simulador y borra lo que crea.
 * Requiere DATABASE_URL con los scripts SQL cargados (infra/compose.test.yml o el servicio de la integración continua).
 */
import { PrismaService } from '../../../../platform/persistence/prisma.service';
import { PrismaLecturaRepository, PrismaSensorRepository } from '../../infrastructure/out/prisma-hidrologia.repositories';

const prisma = new PrismaService();
const lecturas = new PrismaLecturaRepository(prisma);
const sensores = new PrismaSensorRepository(prisma);
const T0 = new Date('2031-03-01T10:00:00Z');
const min = (n: number) => new Date(T0.getTime() + n * 60_000);
let sensorId = '';
let anterior: { ultimoHeartbeat: Date | null; ultimoValor: unknown } = { ultimoHeartbeat: null, ultimoValor: null };

const borrar = () => prisma.lecturaHidrologica.deleteMany({ where: { sensorId, ts: { gte: new Date('2031-01-01'), lt: new Date('2032-01-01') } } });

beforeAll(async () => {
  await prisma.$connect();
  const s = await prisma.sensorNivel.findFirstOrThrow({ orderBy: { codigo: 'asc' } });
  sensorId = s.id;
  anterior = { ultimoHeartbeat: s.ultimoHeartbeat, ultimoValor: s.ultimoValor };
  await borrar();
});
afterAll(async () => {
  await borrar();
  await prisma.sensorNivel.update({ where: { id: sensorId }, data: { ultimoHeartbeat: anterior.ultimoHeartbeat, ultimoValor: anterior.ultimoValor as never, estado: 'OK' } });
  await prisma.$disconnect();
});

describe('[TC-1220][RF-02] Lecturas hidrológicas con PostgreSQL real', () => {
  it('un lote se inserta y el mismo lote reenviado no duplica nada (restricción única sensor + instante)', async () => {
    const lote = [0, 1, 2, 3, 4].map((i) => ({ sensorId, ts: min(i), valor: 100 + i, calidad: 'VALIDA' as const }));
    expect(await lecturas.insertarLote(lote)).toBe(5);
    expect(await lecturas.insertarLote(lote)).toBe(0);
    expect(await lecturas.insertarLote([{ sensorId, ts: min(4), valor: 999, calidad: 'VALIDA' }, { sensorId, ts: min(5), valor: 105, calidad: 'VALIDA' }])).toBe(1);
    const filas = await prisma.lecturaHidrologica.findMany({ where: { sensorId, ts: { gte: T0, lt: min(60) } }, orderBy: { ts: 'asc' } });
    expect(filas).toHaveLength(6);
    expect(Number(filas[4]!.valor)).toBe(104); // el reenvío con otro valor no pisó el original
    expect(await lecturas.insertarLote([])).toBe(0);
  });

  it('[TC-1221] la serie cruda sale ordenada, acotada por el rango pedido y con los valores guardados', async () => {
    const s = await lecturas.serie(sensorId, min(1), min(3), 'RAW');
    expect(s.map((p) => p.valor)).toEqual([101, 102, 103]);
    expect(s.every((p, i) => i === 0 || p.ts > s[i - 1]!.ts)).toBe(true);
  });

  it('[TC-1222] la serie de 5 minutos se agrega en la base, promedia y marca el intervalo sospechoso; las descartadas no cuentan', async () => {
    await lecturas.insertarLote([
      { sensorId, ts: min(6), valor: 106, calidad: 'SOSPECHOSA' },
      { sensorId, ts: min(7), valor: 5000, calidad: 'DESCARTADA' },
      { sensorId, ts: min(10), valor: 110, calidad: 'VALIDA' },
      { sensorId, ts: min(11), valor: 112, calidad: 'VALIDA' },
    ]);
    const s = await lecturas.serie(sensorId, T0, min(14), '5M');
    expect(s).toHaveLength(3); // 10:00–10:04, 10:05–10:09, 10:10–10:14
    expect(s[0]!.valor).toBeCloseTo(102, 5); // 100..104
    expect(s[0]!.calidad).toBe('VALIDA');
    expect(s[1]!.valor).toBeCloseTo((105 + 106) / 2, 5); // sin el 5000 descartado
    expect(s[1]!.calidad).toBe('SOSPECHOSA');
    expect(s[2]!.valor).toBeCloseTo(111, 5);
    const hora = await lecturas.serie(sensorId, T0, min(59), '1H');
    expect(hora).toHaveLength(1);
  });

  it('[TC-1223] «últimas» devuelve solo lo posterior al instante pedido y de los sensores indicados', async () => {
    const u = await lecturas.ultimas([sensorId], min(10));
    expect(u.map((p) => p.valor)).toEqual([110, 112]);
    expect(await lecturas.ultimas([], min(0))).toEqual([]);
  });

  it('[TC-1224] el heartbeat y el cambio de estado del sensor quedan en la base y los ve otra instancia', async () => {
    await sensores.registrarHeartbeat(sensorId, min(12), 123.456);
    await sensores.cambiarEstado(sensorId, 'FALLA');
    const otro = await new PrismaSensorRepository(prisma).porId(sensorId);
    expect(otro).toMatchObject({ estado: 'FALLA', ultimoValor: 123.456 });
    expect(otro!.ultimoHeartbeat!.getTime()).toBe(min(12).getTime());
    await sensores.cambiarEstado(sensorId, 'OK');
    expect((await sensores.porCodigo(otro!.codigo))!.estado).toBe('OK');
  });
});
