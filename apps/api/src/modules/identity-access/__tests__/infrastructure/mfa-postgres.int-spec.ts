/**
 * Prueba de integración contra PostgreSQL REAL: RFC-001 (MFA). Usa el repositorio Prisma (tabla mfa_tokens), el
 * TOTP RFC 6238 y el cifrado AES-256-GCM reales; solo el reloj es controlado. Comprueba lo que las pruebas con
 * memoria no pueden: que el secreto se guarda cifrado, que el último paso aceptado y el bloqueo sobreviven en la
 * base y que otra instancia del servicio (otra petición) ve el mismo estado.
 * Requiere DATABASE_URL con los scripts SQL cargados (infra/compose.test.yml o el servicio de la integración continua).
 */
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../../../platform/persistence/prisma.service';
import { AuditoriaEnMemoria, RelojFijo, UoWEnMemoria, actor } from '../../../../shared-kernel/__tests__/fakes';
import { MfaService, type MfaDeps } from '../../application/use-cases/mfa.service';
import { CifradoAesGcm, PrismaFactorMfaRepository, TotpRfc6238, base32Decodificar, codigoTotp } from '../../infrastructure/out/mfa-adapters';
import { CryptoSecretos } from '../../infrastructure/out/adapters';

const prisma = new PrismaService();
let usuarioId = '';
const reloj = new RelojFijo();
const cifrado = new CifradoAesGcm('material-de-prueba-de-32-caracteres-xx');

/** Un servicio nuevo por «petición»: comparte solo la base de datos, como en producción. */
const servicio = () => new MfaService({
  factores: new PrismaFactorMfaRepository(prisma), totp: new TotpRfc6238(), cifrado, secretos: new CryptoSecretos(),
  uow: new UoWEnMemoria(), audit: new AuditoriaEnMemoria(), clock: reloj,
  cuentaDe: async () => 'prueba@aquadam.local', cerrarSesionesDe: async () => undefined,
} as MfaDeps);
const codigo = (secreto: string, desfase = 0) => codigoTotp(base32Decodificar(secreto), Math.floor(reloj.now().getTime() / 30_000) + desfase);
const codigoDe = async (p: Promise<unknown>) => { try { await p; return null; } catch (e) { return (e as { codigo?: string }).codigo ?? String(e); } };
const yo = () => actor(usuarioId, 'INGENIERO', ['MANIOBRA_SOLICITAR'], 'Ingeniero de prueba');

beforeAll(async () => {
  await prisma.$connect();
  const rol = await prisma.rol.findFirstOrThrow();
  const u = await prisma.usuario.create({ data: { nombre: 'Ingeniero MFA', email: `mfa-${randomUUID()}@prueba.local`, passwordHash: 'x', rolId: rol.id } });
  usuarioId = u.id;
});
afterAll(async () => {
  await prisma.usuario.delete({ where: { id: usuarioId } }); // mfa_tokens cae en cascada
  await prisma.$disconnect();
});

describe('[TC-1197][RFC-001] MFA con PostgreSQL real', () => {
  let secreto = '';

  it('el secreto se guarda cifrado, el factor se activa y otra instancia del servicio lo ve activo', async () => {
    const r = await servicio().iniciarEnrolamiento(yo());
    secreto = r.secreto;
    const fila = await prisma.mfaToken.findUniqueOrThrow({ where: { usuarioId } });
    expect(fila.secretoCifrado).not.toContain(secreto);
    expect(cifrado.descifrar(fila.secretoCifrado)).toBe(secreto);
    expect(fila.confirmadoEn).toBeNull();
    await servicio().confirmarEnrolamiento(codigo(secreto), yo());
    expect((await servicio().estado(yo())).activo).toBe(true);
    const guardados = (await prisma.mfaToken.findUniqueOrThrow({ where: { usuarioId } })).codigosRecuperacion as string[];
    expect(guardados).toHaveLength(8);
    for (const c of r.codigosRecuperacion) expect(guardados).not.toContain(c); // solo se guardan los hashes
  });

  it('[TC-1198] una operación crítica exige la verificación y la ventana de 10 minutos se aplica desde la base', async () => {
    expect(await codigoDe(servicio().exigirVerificado(yo()))).toBeNull(); // confirmar el enrolamiento cuenta como verificación
    reloj.avanzar(11 * 60);
    expect(await codigoDe(servicio().exigirVerificado(yo()))).toBe('MFA_NO_VERIFICADA');
    reloj.avanzar(30);
    await servicio().verificar(codigo(secreto), yo());
    expect(await codigoDe(servicio().exigirVerificado(yo()))).toBeNull();
    reloj.avanzar(11 * 60);
    expect(await codigoDe(servicio().exigirVerificado(yo()))).toBe('MFA_NO_VERIFICADA');
  });

  it('[TC-1199] un código ya usado no se acepta otra vez: el último paso aceptado queda en la base', async () => {
    reloj.avanzar(30);
    const c = codigo(secreto);
    await servicio().verificar(c, yo());
    const paso = (await prisma.mfaToken.findUniqueOrThrow({ where: { usuarioId } })).ultimoPaso;
    expect(Number(paso)).toBe(Math.floor(reloj.now().getTime() / 30_000));
    expect(await codigoDe(servicio().verificar(c, yo()))).toBe('MFA_CODIGO_INVALIDO');
  });

  it('[TC-1200] 5 códigos incorrectos bloquean 15 minutos, también con el código correcto, y el bloqueo está en la base', async () => {
    reloj.avanzar(120);
    for (let i = 0; i < 4; i++) expect(await codigoDe(servicio().verificar('000000', yo()))).toBe('MFA_CODIGO_INVALIDO');
    expect(await codigoDe(servicio().verificar('000000', yo()))).toBe('MFA_BLOQUEADO'); // el quinto fallo bloquea
    const fila = await prisma.mfaToken.findUniqueOrThrow({ where: { usuarioId } });
    expect(fila.bloqueadoHasta).not.toBeNull();
    expect(await codigoDe(servicio().verificar(codigo(secreto), yo()))).toBe('MFA_BLOQUEADO');
    reloj.avanzar(16 * 60);
    await servicio().verificar(codigo(secreto), yo());
  });
});
