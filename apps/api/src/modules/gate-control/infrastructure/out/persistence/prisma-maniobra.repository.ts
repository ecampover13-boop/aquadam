import { Prisma } from '@prisma/client';
import { DomainError } from '../../../../../shared-kernel/domain/domain-error';
import type { PrismaService } from '../../../../../platform/persistence/prisma.service';
import { Maniobra } from '../../../domain/model/maniobra';
import { AperturaPct } from '../../../domain/model/apertura-pct';
import { ESTADOS_ACTIVOS, type EstadoManiobra } from '../../../domain/model/maniobra-estado';
import type { FiltroManiobrasVista, ManiobraRepository, ManiobraVista } from '../../../application/ports/out';

const include = {
  solicitadaPor: { select: { id: true, nombre: true } },
  autorizadaPor: { select: { id: true, nombre: true } },
  confirmadaManualPor: { select: { id: true, nombre: true } },
  compuerta: { select: { codigo: true, embalseId: true } },
} satisfies Prisma.ManiobraInclude;

type Fila = Prisma.ManiobraGetPayload<{ include: typeof include }>;

/** Mapper fila ↔ agregado. Es el ÚNICO lugar que conoce la forma de la tabla maniobras_compuertas. */
function aDominio(f: Fila): Maniobra {
  return Maniobra.reconstituir({
    id: f.id,
    compuertaId: f.compuertaId,
    aperturaAnterior: AperturaPct.de(f.aperturaAnteriorPct),
    aperturaObjetivo: AperturaPct.de(f.aperturaObjetivoPct),
    estado: f.estado as EstadoManiobra,
    modo: f.modo,
    justificacion: f.justificacion,
    idempotencyKey: f.idempotencyKey,
    emergenciaId: f.emergenciaId,
    solicitadaPor: f.solicitadaPor,
    autorizadaPor: f.autorizadaPor,
    autorizadaEn: f.autorizadaEn,
    caudalSimuladoM3s: f.caudalSimuladoM3s === null ? null : Number(f.caudalSimuladoM3s),
    simuladaEn: f.simuladaEn,
    ejecucionIniciadaEn: f.ejecucionIniciadaEn,
    finalizadaEn: f.finalizadaEn,
    confirmadaManualPor: f.confirmadaManualPor,
    motivo: f.motivo,
    creadaEn: f.creadaEn,
    actualizadaEn: f.actualizadaEn,
    version: f.version,
  });
}

function aVista(f: Fila): ManiobraVista {
  return {
    id: f.id,
    compuertaId: f.compuertaId,
    compuertaCodigo: f.compuerta.codigo,
    aperturaAnteriorPct: f.aperturaAnteriorPct,
    aperturaObjetivoPct: f.aperturaObjetivoPct,
    estado: f.estado as EstadoManiobra,
    modo: f.modo,
    justificacion: f.justificacion,
    solicitadaPor: f.solicitadaPor,
    autorizadaPor: f.autorizadaPor,
    caudalSimuladoM3s: f.caudalSimuladoM3s === null ? null : Number(f.caudalSimuladoM3s),
    simuladaEn: f.simuladaEn,
    motivo: f.motivo,
    creadaEn: f.creadaEn,
    actualizadaEn: f.actualizadaEn,
    version: f.version,
  };
}

export class PrismaManiobraRepository implements ManiobraRepository {
  constructor(private readonly prisma: PrismaService) {}

  async porId(id: string) {
    const f = await this.prisma.db().maniobra.findUnique({ where: { id }, include });
    return f ? aDominio(f) : null;
  }

  async porIdempotencyKey(key: string) {
    const f = await this.prisma.db().maniobra.findUnique({ where: { idempotencyKey: key }, include });
    return f ? aDominio(f) : null;
  }

  async activaDeCompuerta(compuertaId: string) {
    const f = await this.prisma.db().maniobra.findFirst({
      where: { compuertaId, estado: { in: [...ESTADOS_ACTIVOS] } },
      include,
    });
    return f ? aDominio(f) : null;
  }

  async enEjecucionIniciadasAntesDe(limite: Date) {
    const filas = await this.prisma.db().maniobra.findMany({
      where: { estado: 'EN_EJECUCION', ejecucionIniciadaEn: { lte: limite } },
      include,
      take: 50,
    });
    return filas.map(aDominio);
  }

  /** Bloqueo optimista: UPDATE ... WHERE id = ? AND version = ? (RNF-03). */
  async guardar(m: Maniobra) {
    const s = m.snapshot();
    const datos = {
      estado: s.estado,
      modo: s.modo,
      autorizadaPorId: s.autorizadaPor?.id ?? null,
      autorizadaEn: s.autorizadaEn,
      caudalSimuladoM3s: s.caudalSimuladoM3s,
      simuladaEn: s.simuladaEn,
      ejecucionIniciadaEn: s.ejecucionIniciadaEn,
      finalizadaEn: s.finalizadaEn,
      confirmadaManualPorId: s.confirmadaManualPor?.id ?? null,
      motivo: s.motivo,
    };
    const db = this.prisma.db();
    const existe = await db.maniobra.findUnique({ where: { id: s.id }, select: { id: true } });
    if (!existe) {
      try {
        await db.maniobra.create({
          data: {
            id: s.id,
            compuertaId: s.compuertaId,
            aperturaAnteriorPct: s.aperturaAnterior.valor,
            aperturaObjetivoPct: s.aperturaObjetivo.valor,
            justificacion: s.justificacion,
            idempotencyKey: s.idempotencyKey,
            emergenciaId: s.emergenciaId,
            solicitadaPorId: s.solicitadaPor.id,
            creadaEn: s.creadaEn,
            ...datos,
          },
        });
      } catch (e) {
        // @req RN-03 Dos solicitudes simultáneas pasan la verificación del caso de uso; el índice único parcial
        // uq_maniobra_activa_por_compuerta deja pasar solo una y la otra se traduce al error del catálogo.
        if (
          e instanceof Prisma.PrismaClientKnownRequestError &&
          e.code === 'P2002' &&
          JSON.stringify(e.meta ?? {}).includes('compuerta_id')
        ) {
          throw new DomainError('MANIOBRA_ACTIVA_EXISTENTE', 'Compuerta ocupada (índice único RN-03)', {
            compuertaId: s.compuertaId,
          });
        }
        throw e;
      }
      return;
    }
    const r = await db.maniobra.updateMany({
      where: { id: s.id, version: m.version },
      data: { ...datos, version: { increment: 1 } },
    });
    if (r.count === 0) {
      throw new DomainError('CONFLICTO_CONCURRENCIA', `Maniobra ${s.id} modificada por otro proceso`);
    }
    m.versionPersistida();
  }

  async listar(f: FiltroManiobrasVista) {
    const where: Prisma.ManiobraWhereInput = {
      ...(f.id ? { id: f.id } : {}),
      ...(f.compuertaId ? { compuertaId: f.compuertaId } : {}),
      ...(f.embalseId ? { compuerta: { embalseId: f.embalseId } } : {}),
      ...(f.estado ? { estado: f.estado as EstadoManiobra } : {}),
      ...(f.desde || f.hasta ? { creadaEn: { gte: f.desde, lte: f.hasta } } : {}),
    };
    const [total, filas] = await Promise.all([
      this.prisma.db().maniobra.count({ where }),
      this.prisma.db().maniobra.findMany({
        where,
        include,
        orderBy: { creadaEn: 'desc' },
        skip: (f.pagina - 1) * f.tamano,
        take: f.tamano,
      }),
    ]);
    return { total, items: filas.map(aVista) };
  }
}
