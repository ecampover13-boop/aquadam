/**
 * RNF-05 — MTTF, MTTR y MTBF por componente, calculados desde out/fallos.csv (métricas M-02, M-04).
 *
 *   MTTR = Σ duración de fallos ÷ n.º de fallos reparados
 *   MTTF = tiempo en servicio ÷ n.º de fallos           (tiempo en servicio = ventana observada − tiempo caído)
 *   MTBF = MTTF + MTTR
 *
 * La ventana observada va de t_sim = 0 al último instante registrado (o al valor `ventanaS` si se indica).
 * Uso:  node apps/simulator/src/confiabilidad.mjs [ruta/fallos.csv] [--json]
 */
import { readFileSync } from 'node:fs';

/** Convierte el texto del CSV en filas; ignora líneas vacías y encabezado. */
export function leerFallos(texto) {
  const [cab, ...lineas] = texto.split(/\r?\n/).filter((l) => l.trim() !== '');
  const cols = cab.split(',');
  return lineas.map((l) => {
    const v = l.split(',');
    const f = Object.fromEntries(cols.map((c, i) => [c, v[i] ?? '']));
    return {
      componente: f.componente,
      tipo: f.tipo_componente,
      evento: f.evento,
      modo: f.modo_falla,
      tSimS: Number(f.t_sim_s),
      duracionS: f.duracion_s === '' ? null : Number(f.duracion_s),
    };
  });
}

/** @returns {Array<{componente:string,tipo:string,fallos:number,reparados:number,caidoS:number,mttfH:number|null,mttrMin:number|null,mtbfH:number|null}>} */
export function calcularConfiabilidad(filas, ventanaS) {
  const fin = ventanaS ?? Math.max(0, ...filas.map((f) => f.tSimS));
  const porComp = new Map();
  for (const f of filas) {
    if (!porComp.has(f.componente)) porComp.set(f.componente, { componente: f.componente, tipo: f.tipo, fallos: 0, reparados: 0, caidoS: 0 });
    const c = porComp.get(f.componente);
    if (f.evento === 'INICIO') c.fallos += 1;
    else if (f.evento === 'FIN') {
      c.reparados += 1;
      c.caidoS += f.duracionS ?? 0;
    }
  }
  return [...porComp.values()]
    .map((c) => {
      const enServicioS = Math.max(0, fin - c.caidoS);
      const mttfS = c.fallos > 0 ? enServicioS / c.fallos : null;
      const mttrS = c.reparados > 0 ? c.caidoS / c.reparados : null;
      return {
        ...c,
        mttfH: mttfS === null ? null : mttfS / 3600,
        mttrMin: mttrS === null ? null : mttrS / 60,
        mtbfH: mttfS === null || mttrS === null ? null : (mttfS + mttrS) / 3600,
      };
    })
    .sort((a, b) => a.componente.localeCompare(b.componente));
}

const f1 = (n) => (n === null ? '—' : n.toFixed(1));

export function tabla(resultados) {
  const cab = ['componente', 'tipo', 'fallos', 'MTTF (h)', 'MTTR (min)', 'MTBF (h)'];
  const filas = resultados.map((r) => [r.componente, r.tipo, String(r.fallos), f1(r.mttfH), f1(r.mttrMin), f1(r.mtbfH)]);
  const w = cab.map((c, i) => Math.max(c.length, ...filas.map((f) => f[i].length)));
  const linea = (f) => f.map((x, i) => x.padEnd(w[i])).join('  ');
  return [linea(cab), linea(w.map((n) => '-'.repeat(n))), ...filas.map(linea)].join('\n');
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replaceAll('\\', '/').split('/').pop())) {
  const ruta = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? new URL('../out/fallos.csv', import.meta.url);
  const res = calcularConfiabilidad(leerFallos(readFileSync(ruta, 'utf8')));
  console.log(process.argv.includes('--json') ? JSON.stringify(res, null, 2) : tabla(res));
}
