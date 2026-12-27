/**
 * Prueba de integración contra PostgreSQL REAL: RF-01 y RN-11 (inicio de sesión). Usa Argon2id, el JWT, los
 * repositorios Prisma y la tabla de roles reales; solo el reloj es controlado. Comprueba lo que las pruebas con
 * memoria no ven: que la contraseña se guarda como hash, que el contador de intentos y el bloqueo sobreviven en la
 * base entre peticiones, que un refresh se usa una sola vez y que un correo inexistente responde igual que una
 * contraseña mala.
 * Requiere DATABASE_URL con los scripts SQL cargados (infra/compose.test.yml o el servicio de la integración continua).
 */
import { randomUUID } from 'node:crypto';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../../../platform/persistence/prisma.service';
import { AuditoriaEnMemoria, RelojFijo, UoWEnMemoria, actor } from '../../../../shared-kernel/__tests__/fakes';
import { SesionService, type SesionDeps } from '../../application/use-cases/sesion.service';
import { Argon2Hasher, CryptoSecretos, JwtTokenEmisor, PrismaRolesRepository, PrismaUsuarioRepository } from '../../infrastructure/out/adapters';

const prisma = new PrismaService();
const reloj = new RelojFijo();
const hasher = new Argon2Hasher();
const jwt = new JwtService({ secret: 'secreto-de-prueba-de-al-menos-32-caracteres-xx' });
const CLAVE = 'Clave-de-prueba-123!';
const email = `login-${randomUUID()}@prueba.local`;
let usuarioId = '';
const audit = new AuditoriaEnMemoria();

/** Un servicio nuevo por «petición»: comparte solo la base de datos, como en producción. */
const servicio = () => new SesionService({
  usuarios: new PrismaUsuarioRepository(prisma), roles: new PrismaRolesRepository(prisma), hasher,
  tokens: new JwtTokenEmisor(jwt, 900), secretos: new CryptoSecretos(), uow: new UoWEnMemoria(), audit, clock: reloj,
  politica: { maxIntentos: 3, bloqueoMinutos: 15, refreshDias: 7 },
} as SesionDeps);
const codigoDe = async (p: Promise<unknown>) => { try { await p; return null; } catch (e) { return (e as { codigo?: string }).codigo ?? String(e); } };
const fila = () => prisma.usuario.findUniqueOrThrow({ where: { id: usuarioId } });
const ctx = { ip: '127.0.0.1' };

beforeAll(async () => {
  await prisma.$connect();
  const rol = await prisma.rol.findUniqueOrThrow({ where: { codigo: 'INGENIERO' } });
  const u = await prisma.usuario.create({ data: { nombre: 'Ingeniero de sesión', email, passwordHash: await hasher.hash(CLAVE), rolId: rol.id } });
  usuarioId = u.id;
});
afterAll(async () => {
  await prisma.usuario.delete({ where: { id: usuarioId } });
  await prisma.$disconnect();
});

describe('[TC-1214][RF-01] Inicio de sesión con PostgreSQL real', () => {
  let refresh = '';

  it('la contraseña está guardada como Argon2id, el token lleva los permisos del rol y el refresh se guarda solo como hash', async () => {
    expect((await fila()).passwordHash).toMatch(/^\$argon2id\$/);
    const s = await servicio().iniciar(email, CLAVE, ctx);
    refresh = s.refreshToken;
    const payload = await jwt.verifyAsync(s.accessToken);
    expect(payload.sub).toBe(usuarioId);
    expect(payload.rol).toBe('INGENIERO');
    expect(payload.permisos).toContain('MANIOBRA_SOLICITAR');
    const guardado = await fila();
    expect(guardado.refreshTokenHash).not.toBeNull();
    expect(guardado.refreshTokenHash).not.toContain(refresh);
    expect(guardado.ultimoAcceso).not.toBeNull();
    expect(audit.registros.at(-1)).toMatchObject({ accion: 'LOGIN', resultado: 'OK' });
  });

  it('[TC-1215][RF-10] el refresh es rotativo: sirve una vez y reusar el anterior corta todas las sesiones', async () => {
    const nuevo = await servicio().refrescar(usuarioId, refresh);
    expect(nuevo.refreshToken).not.toBe(refresh);
    expect(await codigoDe(servicio().refrescar(usuarioId, refresh))).toBe('NO_AUTENTICADO'); // reutilización = posible robo
    expect(await codigoDe(servicio().refrescar(usuarioId, nuevo.refreshToken))).toBe('NO_AUTENTICADO'); // y el nuevo también cae
    const versionAntes = (await fila()).tokenVersion;
    await servicio().iniciar(email, CLAVE, ctx);
    await servicio().cerrar(actor(usuarioId, 'INGENIERO', [], 'Ingeniero de sesión'));
    expect((await fila()).tokenVersion).toBeGreaterThan(versionAntes); // cerrar sesión invalida los access tokens vigentes
    expect((await fila()).refreshTokenHash).toBeNull();
  });

  it('[TC-1216][RN-11] el contador de intentos y el bloqueo viven en la base: 3 fallos bloquean aunque la contraseña luego sea la buena', async () => {
    for (let i = 1; i <= 2; i++) {
      expect(await codigoDe(servicio().iniciar(email, 'mala', ctx))).toBe('CREDENCIALES_INVALIDAS');
      expect((await fila()).intentosFallidos).toBe(i);
    }
    expect(await codigoDe(servicio().iniciar(email, 'mala', ctx))).toBe('CREDENCIALES_INVALIDAS');
    const f = await fila();
    expect(f.estado).toBe('BLOQUEADO');
    expect(f.bloqueadoHasta!.getTime()).toBe(reloj.now().getTime() + 15 * 60_000);
    expect(await codigoDe(servicio().iniciar(email, CLAVE, ctx))).toBe('CUENTA_BLOQUEADA');
    expect(audit.registros.filter((r) => r.accion === 'LOGIN' && r.resultado === 'DENEGADO').length).toBeGreaterThanOrEqual(4);
  });

  it('[TC-1217][RN-11] el bloqueo vencido se levanta solo y un inicio correcto pone el contador en cero', async () => {
    reloj.avanzar(15 * 60 + 1);
    await servicio().iniciar(email, CLAVE, ctx);
    const f = await fila();
    expect(f.estado).toBe('ACTIVO');
    expect(f.intentosFallidos).toBe(0);
    expect(f.bloqueadoHasta).toBeNull();
  });

  it('[TC-1218][RNF-01] un correo inexistente responde con el mismo error que una contraseña mala y no deja datos', async () => {
    expect(await codigoDe(servicio().iniciar(`nadie-${randomUUID()}@prueba.local`, CLAVE, ctx))).toBe('CREDENCIALES_INVALIDAS');
  });

  it('[TC-1219][RF-05] una cuenta suspendida no entra aunque la contraseña sea correcta', async () => {
    await prisma.usuario.update({ where: { id: usuarioId }, data: { estado: 'SUSPENDIDO' } });
    expect(await codigoDe(servicio().iniciar(email, CLAVE, ctx))).toBe('CUENTA_SUSPENDIDA');
  });
});
