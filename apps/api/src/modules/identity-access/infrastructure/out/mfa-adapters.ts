import { createCipheriv, createDecipheriv, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import type { PrismaService } from '../../../../platform/persistence/prisma.service';
import { FactorMfa } from '../../domain/factor-mfa';
import type { CifradoPort, FactorMfaRepository, TotpPort } from '../../application/ports/out';

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const INTERVALO_MS = 30_000;

export function base32Codificar(b: Buffer): string {
  let bits = 0;
  let valor = 0;
  let out = '';
  for (const byte of b) {
    valor = (valor << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(valor >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(valor << (5 - bits)) & 31];
  return out;
}

export function base32Decodificar(s: string): Buffer {
  let bits = 0;
  let valor = 0;
  const bytes: number[] = [];
  for (const ch of s.replace(/=+$/, '').toUpperCase()) {
    const i = BASE32.indexOf(ch);
    if (i < 0) throw new Error('Base32 inválido');
    valor = (valor << 5) | i;
    bits += 5;
    if (bits >= 8) {
      bytes.push((valor >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/** Código HOTP/TOTP de `digitos` dígitos para un intervalo (RFC 4226 / RFC 6238, HMAC-SHA1). */
export function codigoTotp(secreto: Buffer, paso: number, digitos = 6): string {
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(paso));
  const h = createHmac('sha1', secreto).update(contador).digest();
  const o = h[h.length - 1]! & 0x0f;
  const n = ((h[o]! & 0x7f) << 24) | (h[o + 1]! << 16) | (h[o + 2]! << 8) | h[o + 3]!;
  return String(n % 10 ** digitos).padStart(digitos, '0');
}

const iguales = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** @req RFC-001 — TOTP estándar: compatible con Google Authenticator, Microsoft Authenticator, Authy, etc. */
export class TotpRfc6238 implements TotpPort {
  constructor(private readonly emisor = 'AquaDam Control') {}

  generarSecreto(): string {
    return base32Codificar(randomBytes(20));
  }

  /** Acepta el intervalo actual y uno antes o después (desfase del reloj del teléfono). */
  verificar(secreto: string, codigo: string, ahora: Date): number | null {
    if (!/^\d{6}$/.test(codigo)) return null;
    const clave = base32Decodificar(secreto);
    const actual = Math.floor(ahora.getTime() / INTERVALO_MS);
    let aceptado: number | null = null;
    for (const d of [-1, 0, 1]) {
      // sin cortocircuito: el tiempo de respuesta no revela cuál intervalo coincidió
      if (iguales(codigoTotp(clave, actual + d), codigo) && aceptado === null) aceptado = actual + d;
    }
    return aceptado;
  }

  uriOtpauth(secreto: string, cuenta: string): string {
    const e = encodeURIComponent(this.emisor);
    return `otpauth://totp/${e}:${encodeURIComponent(cuenta)}?secret=${secreto}&issuer=${e}&algorithm=SHA1&digits=6&period=30`;
  }

  codigosRecuperacion(cantidad: number): string[] {
    return Array.from({ length: cantidad }, () => {
      const h = randomBytes(4).toString('hex').toUpperCase();
      return `${h.slice(0, 4)}-${h.slice(4)}`;
    });
  }
}

/** AES-256-GCM: el secreto TOTP no se guarda en claro. La clave sale de MFA_CLAVE_CIFRADO o, si falta, de JWT_ACCESS_SECRET. */
export class CifradoAesGcm implements CifradoPort {
  private readonly clave: Buffer;
  constructor(material: string) {
    this.clave = scryptSync(material, 'aquadam-mfa-v1', 32);
  }
  cifrar(plano: string): string {
    const iv = randomBytes(12);
    const c = createCipheriv('aes-256-gcm', this.clave, iv);
    const datos = Buffer.concat([c.update(plano, 'utf8'), c.final()]);
    return [iv, c.getAuthTag(), datos].map((b) => b.toString('base64')).join('.');
  }
  descifrar(cifrado: string): string {
    const [iv, tag, datos] = cifrado.split('.').map((s) => Buffer.from(s, 'base64'));
    if (!iv || !tag || !datos) throw new Error('Secreto MFA con formato inválido');
    const d = createDecipheriv('aes-256-gcm', this.clave, iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(datos), d.final()]).toString('utf8');
  }
}

type Fila = Prisma.MfaTokenGetPayload<Record<string, never>>;

const aDominio = (f: Fila) =>
  FactorMfa.reconstituir({
    usuarioId: f.usuarioId,
    secretoCifrado: f.secretoCifrado,
    confirmadoEn: f.confirmadoEn,
    ultimoPaso: Number(f.ultimoPaso),
    fallos: f.fallos,
    bloqueadoHasta: f.bloqueadoHasta,
    verificadoHasta: f.verificadoHasta,
    codigosRecuperacion: (f.codigosRecuperacion as string[]) ?? [],
    creadoEn: f.creadoEn,
    version: f.version,
  });

/** Tabla 16: mfa_tokens (RFC-001 → LB-2). */
export class PrismaFactorMfaRepository implements FactorMfaRepository {
  constructor(private readonly prisma: PrismaService) {}

  async porUsuario(usuarioId: string) {
    const f = await this.prisma.db().mfaToken.findUnique({ where: { usuarioId } });
    return f ? aDominio(f) : null;
  }

  async guardar(m: FactorMfa) {
    const s = m.snapshot();
    const db = this.prisma.db();
    const datos = {
      confirmadoEn: s.confirmadoEn,
      ultimoPaso: BigInt(s.ultimoPaso),
      fallos: s.fallos,
      bloqueadoHasta: s.bloqueadoHasta,
      verificadoHasta: s.verificadoHasta,
      codigosRecuperacion: s.codigosRecuperacion,
    };
    const existe = await db.mfaToken.findUnique({ where: { usuarioId: s.usuarioId }, select: { usuarioId: true } });
    if (!existe) {
      await db.mfaToken.create({ data: { usuarioId: s.usuarioId, secretoCifrado: s.secretoCifrado, creadoEn: s.creadoEn, ...datos } });
      return;
    }
    const r = await db.mfaToken.updateMany({ where: { usuarioId: s.usuarioId, version: m.version }, data: { ...datos, version: { increment: 1 } } });
    if (r.count === 0) throw new DomainError('CONFLICTO_CONCURRENCIA', 'Factor MFA modificado por otro proceso');
    m.versionPersistida();
  }

  async eliminar(usuarioId: string) {
    await this.prisma.db().mfaToken.deleteMany({ where: { usuarioId } });
  }
}
