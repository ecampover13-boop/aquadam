import type { AccionManiobra, ManiobraDto } from '@aquadam/contracts';
import type { Actor } from '../../../../../shared-kernel/domain/actor';
import { Maniobra } from '../../../domain/model/maniobra';
import type { ManiobraVista } from '../../../application/ports/out';

/** Traduce el agregado o el modelo de lectura al contrato HTTP (ManiobraDto). */
export function presentarAgregado(m: Maniobra, actor: Actor, compuertaCodigo = ''): ManiobraDto {
  const s = m.snapshot();
  return {
    id: s.id,
    compuertaId: s.compuertaId,
    compuertaCodigo,
    aperturaAnteriorPct: s.aperturaAnterior.valor,
    aperturaObjetivoPct: s.aperturaObjetivo.valor,
    estado: s.estado,
    modo: s.modo,
    justificacion: s.justificacion,
    solicitadaPor: s.solicitadaPor,
    autorizadaPor: s.autorizadaPor,
    simulacion: s.simuladaEn && s.caudalSimuladoM3s !== null
      ? { caudalM3s: s.caudalSimuladoM3s, simuladaEn: s.simuladaEn.toISOString() }
      : null,
    motivo: s.motivo,
    creadaEn: s.creadaEn.toISOString(),
    actualizadaEn: s.actualizadaEn.toISOString(),
    accionesPermitidas: Maniobra.accionesPara(s.estado, s.solicitadaPor.id, actor) as AccionManiobra[],
    esEmergencia: s.emergenciaId !== null,
    version: m.version,
  };
}

export function presentarVista(v: ManiobraVista & { accionesPermitidas: string[] }): ManiobraDto {
  return {
    id: v.id,
    compuertaId: v.compuertaId,
    compuertaCodigo: v.compuertaCodigo,
    aperturaAnteriorPct: v.aperturaAnteriorPct,
    aperturaObjetivoPct: v.aperturaObjetivoPct,
    estado: v.estado,
    modo: v.modo,
    justificacion: v.justificacion,
    solicitadaPor: v.solicitadaPor,
    autorizadaPor: v.autorizadaPor,
    simulacion: v.simuladaEn && v.caudalSimuladoM3s !== null
      ? { caudalM3s: v.caudalSimuladoM3s, simuladaEn: v.simuladaEn.toISOString() }
      : null,
    motivo: v.motivo,
    creadaEn: v.creadaEn.toISOString(),
    actualizadaEn: v.actualizadaEn.toISOString(),
    accionesPermitidas: v.accionesPermitidas as AccionManiobra[],
    version: v.version,
  };
}
