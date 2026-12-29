// Réplicas adicionales de M-02, M-03 y M-04 (SC-052). Ejecutar desde la raíz: node docs/03-confiabilidad/datos/replicas-30-m02-m03-m04.mjs
// Semillas consecutivas 20261207 a 20261236, fijadas de antemano (misma regla que las réplicas de M-05). Datos simulados.
import { simularFallos, simularOrdenes, tasaManual } from '../../../apps/simulator/src/campana.mjs';
import { calcularConfiabilidad } from '../../../apps/simulator/src/confiabilidad.mjs';
const BASE = 20261206, N = 30, HORAS = 720, ORDENES = 1000;
const res = [];
for (let i = 0; i < N; i++) {
  const semilla = BASE + 1 + i;
  const { filas, ventanaS, sensores } = simularFallos({ horas: HORAS, semilla });
  const conf = calcularConfiabilidad(filas.map(f => ({ componente: f.componente, tipo: f.tipo, evento: f.evento, modo: f.modo, tSimS: f.tSimS, duracionS: f.duracionS })), ventanaS);
  const por = sensores.map(s => conf.find(c => c.componente === s.codigo) ?? { fallos: 0, mttfH: null, mttrMin: null });
  // M-02: el sensor con el menor MTTF observado (solo sensores con al menos 1 fallo); M-04: el peor MTTR
  const mttf = por.filter(c => c.mttfH != null).map(c => c.mttfH);
  const mttr = por.filter(c => c.mttrMin != null).map(c => c.mttrMin);
  const m02 = mttf.length ? Math.min(...mttf) : null;
  const m04 = mttr.length ? Math.max(...mttr) : null;
  const o = simularOrdenes({ ordenes: ORDENES, semilla });
  const m = tasaManual(o);
  res.push({ semilla, m02_mttf_min_h: m02, m04_mttr_max_min: m04, m03_manual_pct: m.tasa * 100, sensoresSinFallos: por.filter(c => !c.fallos).length });
}
const est = (k) => { const v = res.map(r => r[k]).filter(x => x != null); const n = v.length, mu = v.reduce((a, b) => a + b, 0) / n; const sd = Math.sqrt(v.reduce((a, b) => a + (b - mu) ** 2, 0) / (n - 1)); const t = 2.045; const h = t * sd / Math.sqrt(n); const s = [...v].sort((a, b) => a - b); return { n, media: +mu.toFixed(2), sd: +sd.toFixed(2), ic95: [+(mu - h).toFixed(2), +(mu + h).toFixed(2)], min: +s[0].toFixed(2), mediana: +s[Math.floor(n / 2)].toFixed(2), max: +s[n - 1].toFixed(2) }; };
const out = { parametros: { semillas: `${BASE + 1}..${BASE + N}`, replicas: N, horas: HORAS, ordenes: ORDENES }, M02: est('m02_mttf_min_h'), M03: est('m03_manual_pct'), M04: est('m04_mttr_max_min'),
  cumplen: { M02_ge_48h: res.filter(r => r.m02_mttf_min_h >= 48).length, M03_le_10pct: res.filter(r => r.m03_manual_pct <= 10).length, M04_le_60min: res.filter(r => r.m04_mttr_max_min <= 60).length }, replicas: res };
console.log(JSON.stringify({ ...out, replicas: undefined }, null, 2));
import { writeFileSync } from 'node:fs';
writeFileSync('docs/03-confiabilidad/datos/replicas-30-m02-m03-m04.json', JSON.stringify(out, null, 2));
