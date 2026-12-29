// M-06 (RNF-11) · Simulacro de evacuación: percentil 95 de (confirmada_en - emitida_en) leído de la base del servidor local.
// Uso, desde la raíz: node docs/09-metricas/datos/m06-simulacro.mjs [--contenedor aquadam-servidor-db-1] [--desde 2026-12-29T00:00:00] [--hasta 2026-12-29T23:50:00] [--salida docs/09-metricas/resultados/m06-simulacro-2026-12-29.json]
// Ronda 1: --hasta 2026-12-29T23:50:00 (valores por defecto de la salida). Ronda 2: --desde 2026-12-29T23:50:00 --salida docs/09-metricas/resultados/m06-simulacro-ronda2-2026-12-29.json (horas UTC del servidor).
// Solo lectura: el usuario y la base se toman de las variables del propio contenedor; no se imprime ninguna credencial.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const a = Object.fromEntries(process.argv.slice(2).reduce((acc, x, i, v) => (x.startsWith('--') ? [...acc, [x.slice(2), v[i + 1]]] : acc), []));
const contenedor = a.contenedor ?? 'aquadam-servidor-db-1';
const desde = a.desde ?? '2026-12-29';
const hasta = a.hasta ?? '2999-01-01';
const salida = a.salida ?? 'docs/09-metricas/resultados/m06-simulacro-2026-12-29.json';
const sql = `select z.nombre, a.estado, to_char(a.emitida_en,'YYYY-MM-DD"T"HH24:MI:SS.MS'), coalesce(to_char(a.confirmada_en,'YYYY-MM-DD"T"HH24:MI:SS.MS'),''), coalesce(to_char(a.cerrada_en,'YYYY-MM-DD"T"HH24:MI:SS.MS'),''), a.enviados, a.entregados, coalesce(round(extract(epoch from (a.confirmada_en - a.emitida_en))::numeric,3)::text,'') from alertas_evacuacion a join zonas_riesgo z on z.id=a.zona_id where a.emitida_en >= '${desde}' and a.emitida_en < '${hasta}' order by a.emitida_en`;
const out = execFileSync('docker', ['exec', contenedor, 'sh', '-c', `psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -At -F '|' -c "${sql.replace(/"/g, '\\"')}"`], { encoding: 'utf8' });
const filas = out.trim().split('\n').filter(Boolean).map((l) => {
  const [zona, estado, emitida, confirmada, cerrada, enviados, entregados, seg] = l.split('|');
  return { zona, estado, emitida, confirmada: confirmada || null, cerrada: cerrada || null, enviados: +enviados, entregados: +entregados, segundos: seg === '' ? null : +seg };
});
const v = filas.filter((f) => f.segundos !== null).map((f) => f.segundos).sort((x, y) => x - y);
/** Percentil por interpolación lineal (equivale a PERCENTILE.INC de una hoja de cálculo). */
const pct = (arr, p) => { const k = (arr.length - 1) * p, i = Math.floor(k); return arr[i] + (k - i) * ((arr[i + 1] ?? arr[i]) - arr[i]); };
const resumen = {
  metrica: 'M-06', naturaleza: 'simulacro (una sola persona en los dos papeles)', ventanaUtc: { desde, hasta }, generado: new Date().toISOString(),
  alertas: filas.length, confirmadas: v.length, sinConfirmar: filas.length - v.length,
  zonasDistintas: new Set(filas.map((f) => f.zona)).size,
  segundos: { min: v[0], mediana: pct(v, 0.5), p95: pct(v, 0.95), max: v[v.length - 1] },
  p95Minutos: pct(v, 0.95) / 60, metaMinutos: 45,
};
writeFileSync(salida, JSON.stringify({ resumen, alertas: filas }, null, 2) + '\n');
console.log(JSON.stringify(resumen, null, 2));
