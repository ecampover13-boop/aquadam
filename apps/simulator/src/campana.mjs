#!/usr/bin/env node
/**
 * RNF-05 · Fase 2 — Campaña controlada de confiabilidad (datos SIMULADOS y reproducibles).
 *
 * Genera, sin API ni red, el historial de fallos de los sensores del escenario durante N horas simuladas con la misma
 * máquina de fallos que usa el simulador en línea (`pasoFallos`), más una serie de órdenes al actuador con las
 * probabilidades del escenario. Misma semilla → mismos datos.
 *
 * Uso: node apps/simulator/src/campana.mjs [--horas 720] [--semilla 20261206] [--ordenes 1000] [--salida ruta] [--replicas 30]
 * No son datos de campo: sirven para calcular y justificar los indicadores, no para afirmar el comportamiento de un equipo real.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { escenario } from './escenario.mjs';
import { pasoFallos, rng } from './modelo.mjs';
import { calcularConfiabilidad } from './confiabilidad.mjs';

export const CABECERA_FALLOS = 'componente,tipo_componente,evento,modo_falla,t_sim_s,ts_real,duracion_s';

/** Historial de fallos de todos los sensores del escenario durante `horas` horas simuladas. */
export function simularFallos({ horas = 720, semilla = escenario.semilla, pasoS = 60 } = {}) {
  const aleatorio = rng(semilla);
  const hashCodigo = (c) => [...c].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) | 0, 7);
  const sensores = escenario.embalses.flatMap((e) =>
    e.sensores.map((s) => {
      const alea = s.flujoPropio ? rng(semilla ^ hashCodigo(s.codigo)) : aleatorio;
      return {
      alea,
      codigo: s.codigo, tipo: s.tipo, embalse: e.codigo, estado: 'OK', modoFalla: null, inicioFallaS: 0,
      mttfS: s.mttfH * 3600, mttrS: s.mttrMin * 60,
      proximoCambioS: -Math.log(1 - alea()) * s.mttfH * 3600,
    };
    }),
  );
  const filas = [];
  const ventanaS = horas * 3600;
  for (let t = pasoS; t <= ventanaS; t += pasoS) {
    for (const s of sensores) {
      for (const ev of pasoFallos(s, t, s.alea)) {
        filas.push({ componente: s.codigo, tipo: s.tipo, embalse: s.embalse, evento: ev.tipo, modo: ev.modo, tSimS: t, duracionS: ev.duracionS ? Math.round(ev.duracionS) : null });
      }
    }
  }
  return { filas, ventanaS, sensores: sensores.map(({ codigo, tipo, embalse, mttfS, mttrS }) => ({ codigo, tipo, embalse, mttfH: mttfS / 3600, mttrMin: mttrS / 60 })) };
}

export const aCsv = (filas) =>
  [CABECERA_FALLOS, ...filas.map((f) => [f.componente, f.tipo, f.evento, f.modo, f.tSimS, '', f.duracionS ?? ''].join(','))].join('\n') + '\n';

/** Intervalos [inicio, fin) en que cada componente estuvo caído; una falla sin reparar llega hasta el fin de la ventana. */
export function intervalosCaido(filas, ventanaS) {
  const abiertos = new Map();
  const res = new Map();
  for (const f of filas) {
    if (!res.has(f.componente)) res.set(f.componente, []);
    if (f.evento === 'INICIO') abiertos.set(f.componente, f.tSimS);
    else if (abiertos.has(f.componente)) {
      res.get(f.componente).push([abiertos.get(f.componente), f.tSimS]);
      abiertos.delete(f.componente);
    }
  }
  for (const [c, ini] of abiertos) res.get(c).push([ini, ventanaS]);
  return res;
}

const suma = (iv) => iv.reduce((a, [i, f]) => a + (f - i), 0);

/** Disponibilidad observada de un componente = tiempo en servicio ÷ ventana. */
export function disponibilidadComponente(filas, componente, ventanaS) {
  const iv = intervalosCaido(filas, ventanaS).get(componente) ?? [];
  return 1 - suma(iv) / ventanaS;
}

/**
 * Disponibilidad de una FUNCIÓN con componentes redundantes (en paralelo): está caída solo cuando TODOS los componentes
 * están caídos a la vez. Con un único componente coincide con la disponibilidad de ese componente.
 */
export function disponibilidadRedundante(filas, componentes, ventanaS) {
  const iv = intervalosCaido(filas, ventanaS);
  const eventos = [];
  for (const c of componentes) for (const [i, f] of iv.get(c) ?? []) eventos.push([i, 1], [f, -1]);
  eventos.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let caidos = 0, previo = 0, todosCaidosS = 0;
  for (const [t, d] of eventos) {
    if (caidos === componentes.length) todosCaidosS += t - previo;
    caidos += d;
    previo = t;
  }
  return 1 - todosCaidosS / ventanaS;
}

/** Órdenes al actuador con las probabilidades del escenario (pérdida de ACK y desvío de apertura). */
export function simularOrdenes({ ordenes = 1000, semilla = escenario.semilla } = {}) {
  const aleatorio = rng(semilla ^ 0xa5a5a5);
  const { probSinAck, probDesvio } = escenario.actuador;
  const cuenta = { OK: 0, SIN_ACK: 0, DESVIO: 0 };
  for (let i = 0; i < ordenes; i++) {
    if (aleatorio() < probSinAck) cuenta.SIN_ACK += 1;
    else if (aleatorio() < probDesvio) cuenta.DESVIO += 1;
    else cuenta.OK += 1;
  }
  return { ordenes, ...cuenta };
}

/** Intervalo de confianza de Wilson (95 %) para una proporción. */
export function wilson(k, n, z = 1.96) {
  if (n === 0) return [0, 0];
  const p = k / n, d = 1 + (z * z) / n;
  const c = (p + (z * z) / (2 * n)) / d;
  const m = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [c - m, c + m];
}

/** Tasa de órdenes que terminan en apertura manual (M-03): SIN_ACK (watchdog) y DESVIO (ACK con otra apertura, TC-032). */
export function tasaManual(o) {
  const k = o.SIN_ACK + o.DESVIO;
  return { k, n: o.ordenes, tasa: k / o.ordenes, ic95: wilson(k, o.ordenes) };
}

function principal() {
  const a = Object.fromEntries(process.argv.slice(2).reduce((acc, x, i, v) => (x.startsWith('--') ? [...acc, [x.slice(2), v[i + 1]]] : acc), []));
  const horas = Number(a.horas ?? 720), semilla = Number(a.semilla ?? escenario.semilla), ordenes = Number(a.ordenes ?? 1000), replicas = Number(a.replicas ?? 30);
  const { filas, ventanaS, sensores } = simularFallos({ horas, semilla });
  const conf = calcularConfiabilidad(
    filas.map((f) => ({ componente: f.componente, tipo: f.tipo, evento: f.evento, modo: f.modo, tSimS: f.tSimS, duracionS: f.duracionS })),
    ventanaS,
  );
  const comp = sensores.map((s) => {
    const r = conf.find((c) => c.componente === s.codigo) ?? { fallos: 0, reparados: 0, mttfH: null, mttrMin: null, mtbfH: null };
    return { ...s, fallos: r.fallos, reparados: r.reparados, mttfObsH: r.mttfH, mttrObsMin: r.mttrMin, mtbfObsH: r.mtbfH, disponibilidadObs: disponibilidadComponente(filas, s.codigo, ventanaS), disponibilidadTeorica: s.mttfH / (s.mttfH + s.mttrMin / 60) };
  });
  const funciones = escenario.embalses.map((e) => {
    const niv = e.sensores.filter((s) => s.tipo === 'NIVEL').map((s) => s.codigo);
    return { embalse: e.codigo, sensoresNivel: niv, disponibilidadObs: disponibilidadRedundante(filas, niv, ventanaS) };
  });
  const rep = escenario.embalses.map((e) => {
    const niv = e.sensores.filter((s) => s.tipo === 'NIVEL').map((s) => s.codigo);
    const v = Array.from({ length: replicas }, (_, i) => { const r = simularFallos({ horas, semilla: semilla + 1 + i }); return disponibilidadRedundante(r.filas, niv, r.ventanaS); }).sort((x, y) => x - y);
    return { embalse: e.codigo, replicas, media: v.reduce((x, y) => x + y, 0) / v.length, min: v[0], max: v[v.length - 1] };
  });
  const ord = simularOrdenes({ ordenes, semilla });
  const salida = { parametros: { horas, semilla, ordenes, replicas, pasoS: 60 }, componentes: comp, funciones, replicas: rep, actuador: { ...ord, manual: tasaManual(ord) } };
  if (a.salida) {
    mkdirSync(a.salida, { recursive: true });
    writeFileSync(`${a.salida}/fallos-${horas}h-semilla${semilla}.csv`, aCsv(filas));
    writeFileSync(`${a.salida}/resultados-${horas}h-semilla${semilla}.json`, JSON.stringify(salida, null, 2) + '\n');
  }
  console.log(JSON.stringify(salida, null, 2));
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replaceAll('\\', '/').split('/').pop())) principal();
