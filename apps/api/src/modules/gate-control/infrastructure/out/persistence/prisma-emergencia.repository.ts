import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../../../../platform/persistence/prisma.service';
import { DomainError } from '../../../../../shared-kernel/domain/domain-error';
import { EmergenciaEstructural } from '../../../domain/model/emergencia';
import type { EmergenciaRepository } from '../../../application/ports/out';

const include = {
  declaradaPor: { select: { id: true, nombre: true } },
  levantadaPor: { select: { id: true, nombre: true } },
} satisfies Prisma.EmergenciaEstructuralInclude;

type Fila = Prisma.EmergenciaEstructuralGetPayload<{ include: typeof include }>;

function aDominio(f: Fila): EmergenciaEstructural {
  return EmergenciaEstructural.reconstituir({
    id: f.id,
    embalseId: f.embalseId,
    justificacion: f.justificacion,
    declaradaPor: f.declaradaPor,
    declaradaEn: f.declaradaEn,
    caducaEn: f.caducaEn,
    levantadaPor: f.levantadaPor,
    levantadaEn: f.levantadaEn,
    motivoLevantamiento: f.motivoLevantamiento,
    version: f.version,
  });
}

/** Mapper fila ↔ agregado de la tabla emergencias_estructurales (REQ-C02). */
export class PrismaEmergenciaRepository implements EmergenciaRepository {
  constructor(private readonly prisma: PrismaService) {}

  async porId(id: string) {
    const f = await this.prisma.db().emergenciaEstructural.findUnique({ where: { id }, include });
    return f ? aDominio(f) : null;
  }

  async vigenteDelEmbalse(embalseId: string, ahora: Date) {
    const f = await this.prisma.db().emergenciaEstructural.findFirst({
      where: { embalseId, levantadaEn: null, caducaEn: { gt: ahora } },
      orderBy: { declaradaEn: 'desc' },
      include,
    });
    return f ? aDominio(f) : null;
  }

  async guardar(e: EmergenciaEstructural) {
    const s = e.snapshot();
    const db = this.prisma.db();
    const existe = await db.emergenciaEstructural.findUnique({ where: { id: s.id }, select: { id: true } });
    if (!existe) {
      await db.emergenciaEstructural.create({
        data: {
          id: s.id,
          embalseId: s.embalseId,
          justificacion: s.justificacion,
          declaradaPorId: s.declaradaPor.id,
          declaradaEn: s.declaradaEn,
          caducaEn: s.caducaEn,
        },
      });
      return;
    }
    const r = await db.emergenciaEstructural.updateMany({
      where: { id: s.id, version: e.version },
      data: {
        levantadaPorId: s.levantadaPor?.id ?? null,
        levantadaEn: s.levantadaEn,
        motivoLevantamiento: s.motivoLevantamiento,
        version: { increment: 1 },
      },
    });
    if (r.count === 0) throw new DomainError('CONFLICTO_CONCURRENCIA', `Emergencia ${s.id} modificada por otro proceso`);
    e.versionPersistida();
  }
}
