import { Prisma } from '@prisma/client';
import { CONFIG_DISPOSITIVO_DEFECTO, type TipoSensor, type EstadoSensor, type ConfigDispositivoInput } from '@aquadam/contracts';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import type { PrismaService } from '../../../../platform/persistence/prisma.service';
import type { DispositivoNuevo, DispositivoRepository, DispositivoVista } from '../../application/ports/out';

const INCLUIR = {
  embalse: { select: { nombre: true } },
  registrador: { select: { nombre: true } },
  canales: { include: { sensor: true } },
} satisfies Prisma.DispositivoInclude;

type Fila = Prisma.DispositivoGetPayload<{ include: typeof INCLUIR }>;

const aVista = (f: Fila): DispositivoVista => ({
  id: f.id,
  codigo: f.codigo,
  nombre: f.nombre,
  tipo: f.tipo as DispositivoVista['tipo'],
  estado: f.estado as DispositivoVista['estado'],
  embalseId: f.embalseId,
  embalseNombre: f.embalse.nombre,
  claveVersion: f.claveVersion,
  ultimaSenal: f.ultimaSenal,
  registradoPor: f.registrador.nombre,
  creadoEn: f.creadoEn,
  revocadoEn: f.revocadoEn,
  configuracion: { ...CONFIG_DISPOSITIVO_DEFECTO, ...(f.configuracion as Partial<ConfigDispositivoInput>) },
  configVersion: f.configVersion,
  canales: f.canales
    .map((c) => ({
      sensorId: c.sensor.id,
      codigo: c.sensor.codigo,
      tipo: c.sensor.tipo as TipoSensor,
      unidad: c.sensor.unidad,
      estado: c.sensor.estado as EstadoSensor,
      ultimoValor: c.sensor.ultimoValor === null ? null : Number(c.sensor.ultimoValor),
    }))
    .sort((a, b) => a.codigo.localeCompare(b.codigo)),
});

/** Los canales son filas de `sensores_nivel` (las lee el módulo de hidrología) enlazadas al dispositivo. */
export class PrismaDispositivoRepository implements DispositivoRepository {
  constructor(private readonly prisma: PrismaService) {}

  async embalseExiste(embalseId: string) {
    return (await this.prisma.db().embalse.count({ where: { id: embalseId } })) > 0;
  }

  async crear(d: DispositivoNuevo): Promise<DispositivoVista> {
    const db = this.prisma.db();
    try {
      await db.dispositivo.create({
        data: {
          id: d.id, codigo: d.codigo, nombre: d.nombre, tipo: d.tipo, embalseId: d.embalseId, registradoPor: d.registradoPor,
          canales: {
            create: d.canales.map((c) => ({
              sensor: {
                create: {
                  codigo: c.codigo, embalseId: d.embalseId, tipo: c.tipo, unidad: c.unidad,
                  rangoMin: c.rangoMin, rangoMax: c.rangoMax, saltoMaximo: c.saltoMaximo,
                },
              },
            })),
          },
        },
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new DomainError('DISPOSITIVO_DUPLICADO', 'Código de dispositivo o de canal repetido', { codigo: d.codigo });
      }
      throw e;
    }
    return (await this.porId(d.id))!;
  }

  async porId(id: string) {
    const f = await this.prisma.db().dispositivo.findUnique({ where: { id }, include: INCLUIR });
    return f ? aVista(f) : null;
  }

  async porCodigo(codigo: string) {
    const f = await this.prisma.db().dispositivo.findUnique({ where: { codigo }, include: INCLUIR });
    return f ? aVista(f) : null;
  }

  async listar() {
    const filas = await this.prisma.db().dispositivo.findMany({ include: INCLUIR, orderBy: [{ embalse: { nombre: 'asc' } }, { codigo: 'asc' }] });
    return filas.map(aVista);
  }

  async subirVersion(id: string, version: number) {
    await this.prisma.db().dispositivo.update({ where: { id }, data: { claveVersion: version } });
  }

  async revocar(id: string, cuando: Date) {
    await this.prisma.db().dispositivo.update({ where: { id }, data: { estado: 'REVOCADO', revocadoEn: cuando } });
  }

  async guardarConfig(id: string, config: ConfigDispositivoInput, version: number) {
    await this.prisma.db().dispositivo.update({ where: { id }, data: { configuracion: config, configVersion: version } });
  }

  async tocarSenal(id: string, cuando: Date) {
    await this.prisma.db().dispositivo.update({ where: { id }, data: { ultimaSenal: cuando } });
  }
}
