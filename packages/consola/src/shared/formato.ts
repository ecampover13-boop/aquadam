import { Pipe, type PipeTransform } from '@angular/core';

const nf = new Map<number, Intl.NumberFormat>();
export function num(v: number | null | undefined, dec = 2): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  if (!nf.has(dec)) nf.set(dec, new Intl.NumberFormat('es-EC', { minimumFractionDigits: dec, maximumFractionDigits: dec }));
  return nf.get(dec)!.format(v);
}

const fh = new Intl.DateTimeFormat('es-EC', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
const hm = new Intl.DateTimeFormat('es-EC', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });

export function fechaHora(v: string | Date | null | undefined): string {
  return v ? fh.format(new Date(v)) : '—';
}

export function hora(v: string | Date | null | undefined): string {
  return v ? hm.format(new Date(v)) : '—';
}

export function haceCuanto(v: string | Date | null | undefined, ahora = Date.now()): string {
  if (!v) return 'sin datos';
  // Un reloj del dispositivo atrasado respecto al servidor daría un tiempo negativo («hace -2 s»): se muestra 0.
  const s = Math.max(0, Math.round((ahora - new Date(v).getTime()) / 1000));
  if (s < 60) return `hace ${s} s`;
  if (s < 3600) return `hace ${Math.round(s / 60)} min`;
  if (s < 86400) return `hace ${Math.round(s / 3600)} h`;
  return fechaHora(v);
}

@Pipe({ name: 'num', standalone: true })
export class NumPipe implements PipeTransform {
  transform(v: number | null | undefined, dec = 2): string {
    return num(v, dec);
  }
}

@Pipe({ name: 'fechaHora', standalone: true })
export class FechaHoraPipe implements PipeTransform {
  transform(v: string | Date | null | undefined): string {
    return fechaHora(v);
  }
}

@Pipe({ name: 'haceCuanto', standalone: true })
export class HaceCuantoPipe implements PipeTransform {
  transform(v: string | Date | null | undefined): string {
    return haceCuanto(v);
  }
}

/** Nombres legibles de estados (la interfaz habla el idioma del usuario, no el del código). */
export const ETIQUETAS: Record<string, string> = {
  VERDE: 'Normal',
  AMARILLO: 'Vigilancia',
  NARANJA: 'Alerta',
  ROJO: 'Emergencia',
  SOLICITADA: 'Solicitada',
  SIMULADA: 'Simulada',
  AUTORIZADA: 'Autorizada',
  EN_EJECUCION: 'En ejecución',
  EJECUTADA: 'Ejecutada',
  REQUIERE_MANUAL: 'Requiere apertura manual',
  CONFIRMADA_MANUAL: 'Confirmada en campo',
  RECHAZADA: 'Rechazada',
  CANCELADA: 'Cancelada',
  OPERATIVA: 'Operativa',
  EN_MANIOBRA: 'En maniobra',
  FUERA_SERVICIO: 'Fuera de servicio',
  OK: 'En servicio',
  DEGRADADO: 'Degradado',
  FALLA: 'Falla',
  MANTENIMIENTO: 'Mantenimiento',
  EMITIDA: 'Emitida',
  CONFIRMADA: 'Evacuación confirmada',
  CERRADA: 'Cerrada',
  ACTIVO: 'Activo',
  REVOCADO: 'Revocado',
  SENSOR: 'Sensor',
  ESTACION: 'Estación',
  ACTUADOR: 'Actuador',
  GENERICO: 'Genérico',
  NIVEL: 'Nivel',
  CAUDAL: 'Caudal',
  PRECIPITACION: 'Lluvia',
  PIEZOMETRO: 'Piezómetro',
  SISMICO: 'Sísmico',
  BLOQUEADO: 'Bloqueado',
  SUSPENDIDO: 'Suspendido',
  VALIDA: 'Válida',
  SOSPECHOSA: 'Sospechosa',
  DESCARTADA: 'Descartada',
  INGENIERO: 'Ingeniero hidrólogo',
  OPERADOR: 'Operador de campo',
  ADMIN: 'Administrador',
  CIUDADANO: 'Ciudadano',
  VISITANTE: 'Visitante',
  ALTO: 'Riesgo alto',
  MEDIO: 'Riesgo medio',
  BAJO: 'Riesgo bajo',
  OK_AUD: 'Correcto',
  DENEGADO: 'Denegado',
  ERROR: 'Error',
};

@Pipe({ name: 'etiqueta', standalone: true })
export class EtiquetaPipe implements PipeTransform {
  transform(v: string | null | undefined): string {
    return v ? (ETIQUETAS[v] ?? v) : '—';
  }
}
