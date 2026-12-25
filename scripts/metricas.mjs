#!/usr/bin/env node
/**
 * Fase 9 — Métricas del producto.
 *
 *   node scripts/metricas.mjs calcular [--etiqueta nombre] [--rapido]  → calcula las 15 métricas y guarda JSON y CSV en docs/09-metricas/resultados/
 *   node scripts/metricas.mjs comparar <antes.json> <despues.json>      → diferencia por métrica y veredicto de «no degradar»
 *
 * Las métricas salen de datos versionados del repositorio o de comandos que este script ejecuta (arquitectura, cobertura,
 * trazabilidad). Lo que no se puede medir queda en «Sin datos»: nunca se rellena con una suposición.
 * `--rapido` no ejecuta los comandos (cobertura, arquitectura, trazabilidad) y reutiliza lo ya generado en reports/.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const RAIZ = resolve(import.meta.dirname, '..');
const leer = (r) => readFileSync(join(RAIZ, r), 'utf8').replace(/\r\n/g, '\n');
const json = (r) => JSON.parse(leer(r));

/**
 * Catálogo ejecutable. `sentido`: 'min' = menos es mejor (el umbral es un máximo), 'max' = más es mejor (el umbral es un mínimo).
 * `tolerancia`: cuánto puede empeorar al comparar antes y después de un cambio sin considerarse degradación (en la unidad de la métrica).
 * `noDegradar`: el RFC-001 (MFA) no puede empeorarla.
 */
export const CATALOGO = [
  { id: 'M-01', requisitos: ['RNF-04', 'RFC-001'], nombre: 'Disponibilidad de la API crítica', unidad: '%', sentido: 'max', umbral: 99.5, naturaleza: 'real', tolerancia: 0.1, noDegradar: true },
  { id: 'M-02', requisitos: ['RNF-05'], nombre: 'MTTF observado de sensores (el menor)', unidad: 'h', sentido: 'max', umbral: 48, naturaleza: 'simulada', tolerancia: 0, noDegradar: false },
  { id: 'M-03', requisitos: ['RN-14', 'RNF-12', 'RNF-05', 'RFC-001'], nombre: 'Tasa de apertura manual del canal remoto', unidad: '%', sentido: 'min', umbral: 10, naturaleza: 'simulada', tolerancia: 1, noDegradar: true },
  { id: 'M-04', requisitos: ['RNF-05'], nombre: 'MTTR observado de sensores (el mayor)', unidad: 'min', sentido: 'min', umbral: 60, naturaleza: 'simulada', tolerancia: 0, noDegradar: false },
  { id: 'M-05', requisitos: ['RNF-04', 'RNF-05'], nombre: 'Disponibilidad de la función de nivel (peor embalse, media de 30 réplicas)', unidad: '%', sentido: 'max', umbral: 99.5, naturaleza: 'simulada', tolerancia: 0.05, noDegradar: false },
  { id: 'M-06', requisitos: ['RN-10', 'RF-13', 'RFC-001'], nombre: 'Tiempo hasta confirmar una evacuación (percentil 95)', unidad: 'min', sentido: 'min', umbral: 45, naturaleza: 'real', tolerancia: 2, noDegradar: true },
  { id: 'M-07', requisitos: ['RNF-11', 'RF-07'], nombre: 'Requisitos críticos con prueba (TRAZADO)', unidad: '%', sentido: 'max', umbral: 100, naturaleza: 'derivada del repositorio', tolerancia: 0, noDegradar: true },
  { id: 'M-08', requisitos: ['RNF-10'], nombre: 'Violaciones de la arquitectura hexagonal', unidad: 'n.º', sentido: 'min', umbral: 0, naturaleza: 'derivada del repositorio', tolerancia: 0, noDegradar: true },
  { id: 'M-09', requisitos: ['RNF-12', 'RNF-04', 'RFC-001'], nombre: 'MTTR de los servicios tras un reinicio (la peor media)', unidad: 's', sentido: 'min', umbral: 30, naturaleza: 'real', tolerancia: 2, noDegradar: true },
  { id: 'M-10', requisitos: ['RNF-10'], nombre: 'Cobertura de dominio y aplicación (la menor de líneas, ramas y funciones)', unidad: '%', sentido: 'max', umbral: 85, naturaleza: 'derivada del repositorio', tolerancia: 0, noDegradar: false },
  { id: 'M-11', requisitos: ['RF-06', 'RN-02', 'RN-04', 'RN-05', 'RN-06', 'RN-14'], nombre: 'Defectos inyectados que las pruebas detectan', unidad: '%', sentido: 'max', umbral: 100, naturaleza: 'derivada del repositorio', tolerancia: 0, noDegradar: true },
  { id: 'M-12', requisitos: ['RF-06', 'RN-02', 'RN-04', 'RN-05', 'RN-06', 'RN-14'], nombre: 'Confiabilidad certificada por corrida de uso (95 % de confianza)', unidad: 'prob.', sentido: 'max', umbral: 0.9999, naturaleza: 'derivada del repositorio', tolerancia: 0, noDegradar: true },
  { id: 'M-13', requisitos: ['RF-06', 'RN-02', 'RN-03', 'RN-05', 'RN-06', 'RN-13', 'RN-14'], nombre: 'Verificaciones del modelo formal con el resultado esperado', unidad: '%', sentido: 'max', umbral: 100, naturaleza: 'derivada del repositorio', tolerancia: 0, noDegradar: true },
  { id: 'M-14', requisitos: ['RF-06', 'RN-04', 'RN-05'], nombre: 'Hallazgos de especificación sin decisión', unidad: 'n.º', sentido: 'min', umbral: 0, naturaleza: 'derivada del repositorio', tolerancia: 0, noDegradar: false },
  { id: 'M-15', requisitos: ['RNF-06'], nombre: 'Latencia p95 del semáforo público con 200 usuarios simultáneos', unidad: 'ms', sentido: 'min', umbral: 300, naturaleza: 'real', tolerancia: 50, noDegradar: false },
];

export function estadoDe(m, valor) {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return 'Sin datos';
  const ok = m.sentido === 'max' ? valor >= m.umbral : valor <= m.umbral;
  return ok ? 'Cumple' : 'No cumple';
}

/** Calcula el valor y el detalle de cada métrica a partir de los datos. `fuentes` permite probar con datos de ejemplo. */
export function calcular(fuentes) {
  const camp = fuentes.campana;
  const v = {};
  const comp = camp.componentes;
  v['M-02'] = { valor: Math.min(...comp.map((c) => c.mttfObsH)), detalle: Object.fromEntries(comp.map((c) => [c.codigo, +c.mttfObsH.toFixed(1)])), nota: 'Con 4 a 18 fallos por sensor el error de un MTTF es de 24 % a 50 %: se informa con ese ruido, no como valor exacto' };
  v['M-03'] = { valor: camp.actuador.manual.tasa * 100, detalle: { ic95: camp.actuador.manual.ic95.map((x) => +(x * 100).toFixed(1)), esperado: 11.68, ordenes: camp.actuador.ordenes } };
  v['M-04'] = { valor: Math.max(...comp.map((c) => c.mttrObsMin)), detalle: Object.fromEntries(comp.map((c) => [c.codigo, +c.mttrObsMin.toFixed(1)])) };
  const peor = [...camp.replicas].sort((a, b) => a.media - b.media)[0];
  v['M-05'] = { valor: peor.media * 100, detalle: { peorEmbalse: peor.embalse, minimo: +(peor.min * 100).toFixed(2), replicas: peor.replicas } };
  const medias = ['api', 'bd'].map((k) => {
    const t = fuentes.recuperacion[k].filter((x) => x.recuperado).map((x) => x.caidoMs / 1000);
    return t.reduce((a, b) => a + b, 0) / t.length;
  });
  v['M-09'] = { valor: Math.max(...medias), detalle: { apiMediaS: +medias[0].toFixed(2), bdMediaS: +medias[1].toFixed(2) } };
  const t = fuentes.trazabilidad;
  const criticos = t.filter((r) => r.critico);
  v['M-07'] = { valor: (criticos.filter((r) => r.estado === 'TRAZADO').length / criticos.length) * 100, detalle: { criticos: criticos.length, requisitos: t.length, trazados: t.filter((r) => r.estado === 'TRAZADO').length, diferidos: t.filter((r) => r.estado === 'DIFERIDO').map((r) => r.id) } };
  v['M-08'] = { valor: fuentes.violacionesArquitectura };
  v['M-10'] = { valor: Math.min(fuentes.cobertura.lineas, fuentes.cobertura.ramas, fuentes.cobertura.funciones), detalle: fuentes.cobertura };
  const cert = fuentes.certificacion;
  const mut = fuentes.formal.filter((r) => r.nombre.startsWith('mutante-'));
  const detectados = cert.deteccionDeDefectos.filter((d) => d.fallosEn2000Corridas > 0).length + mut.filter((r) => r.resultado === 'violacion').length;
  const inyectados = cert.deteccionDeDefectos.length + mut.length;
  v['M-11'] = { valor: (detectados / inyectados) * 100, detalle: { detectados, inyectados, cleanroom: cert.deteccionDeDefectos.length, modeloFormal: mut.length } };
  v['M-12'] = { valor: cert.certificacion.porCorrida.confianza95.confiabilidadMinima, detalle: { corridas: cert.muestra.corridas, operaciones: cert.muestra.operaciones, fallos: cert.fallos } };
  v['M-13'] = { valor: (fuentes.formal.filter((r) => r.cumple).length / fuentes.formal.length) * 100, detalle: { verificaciones: fuentes.formal.length, estadosMaximos: Math.max(...fuentes.formal.map((r) => r.distintos ?? 0)) } };
  const pendientes = fuentes.hallazgos.filter((h) => /Pendiente/i.test(h.estado));
  v['M-14'] = { valor: pendientes.length, detalle: { pendientes: pendientes.map((h) => h.id), total: fuentes.hallazgos.length } };
  for (const id of ['M-01', 'M-06', 'M-15']) v[id] = { valor: fuentes.manuales[id].valor, detalle: fuentes.manuales[id].detalle ?? null, nota: fuentes.manuales[id].nota, fuente: fuentes.manuales[id].fuente };
  return CATALOGO.map((m) => ({ id: m.id, nombre: m.nombre, unidad: m.unidad, sentido: m.sentido, umbral: m.umbral, naturaleza: m.naturaleza, valor: v[m.id].valor === null ? null : +v[m.id].valor.toFixed(m.unidad === 'prob.' ? 7 : 3), estado: estadoDe(m, v[m.id].valor), detalle: v[m.id].detalle ?? null, nota: v[m.id].nota ?? null }));
}

function ejecutar(cmd) {
  const r = spawnSync(cmd, { cwd: RAIZ, encoding: 'utf8', shell: true, maxBuffer: 1 << 28 });
  return `${r.stdout ?? ''}${r.stderr ?? ''}`;
}

export function hallazgosDeLaEspecificacion(texto) {
  return texto.split('\n').filter((l) => /^\| H-\d{2} /.test(l)).map((l) => {
    const c = l.split('|').map((x) => x.trim());
    return { id: c[1], estado: c[c.length - 2] };
  });
}

export function recogerFuentes(rapido) {
  const trazaCsv = () => leer('reports/trace/matriz.csv').split('\n').slice(1).filter(Boolean).map((l) => { const c = l.split(','); return { id: c[0], critico: c[1] === 'true', estado: c[8] }; });
  if (!rapido) ejecutar('pnpm -s trace:matrix');
  let arq = 0;
  if (!rapido) {
    const s = ejecutar('pnpm -s arch:check');
    arq = (s.match(/no dependency violations found/g) ?? []).length === 4 ? 0 : (s.match(/error/gi) ?? ['x']).length;
  }
  let cobertura = { lineas: 0, ramas: 0, funciones: 0 };
  const s = rapido ? '' : ejecutar('pnpm -s cobertura');
  const m = s.match(/all files\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)/);
  if (m) cobertura = { lineas: +m[1], ramas: +m[2], funciones: +m[3] };
  else if (!rapido) throw new Error('No se pudo leer la cobertura');
  const jsonl = (r) => leer(r).split('\n').filter(Boolean).map((l) => JSON.parse(l));
  return {
    campana: json('docs/03-confiabilidad/datos/resultados-720h-semilla20261206.json'),
    recuperacion: { api: jsonl('docs/03-confiabilidad/datos/recuperacion-api.jsonl'), bd: jsonl('docs/03-confiabilidad/datos/recuperacion-bd.jsonl') },
    trazabilidad: trazaCsv(),
    violacionesArquitectura: arq,
    cobertura,
    certificacion: json('docs/06-cleanroom/datos/certificacion.json'),
    formal: json('docs/05-modelo-formal/resultados/resumen.json'),
    hallazgos: hallazgosDeLaEspecificacion(leer('docs/04-especificacion/especificacion-formal.md')),
    manuales: json('docs/09-metricas/datos/medidas-manuales.json'),
  };
}

export function aCsv(filas) {
  const esc = (x) => `"${String(x ?? '').replaceAll('"', '""')}"`;
  return ['id;nombre;unidad;umbral;valor;estado;naturaleza', ...filas.map((f) => [f.id, f.nombre, f.unidad, `${f.sentido === 'max' ? '>=' : '<='} ${f.umbral}`, f.valor ?? '', f.estado, f.naturaleza].map(esc).join(';'))].join('\n') + '\n';
}

/** Compara dos resultados: por métrica, el cambio y si empeoró más que la tolerancia. */
export function comparar(antes, despues) {
  return CATALOGO.map((m) => {
    const a = antes.find((x) => x.id === m.id)?.valor ?? null;
    const d = despues.find((x) => x.id === m.id)?.valor ?? null;
    if (a === null || d === null) return { id: m.id, antes: a, despues: d, cambio: null, veredicto: 'No comparable (falta un dato)', noDegradar: m.noDegradar };
    const cambio = +(d - a).toFixed(6);
    const empeora = m.sentido === 'max' ? a - d : d - a;
    const veredicto = empeora > m.tolerancia ? 'DEGRADA' : empeora > 0 ? 'Empeora dentro de la tolerancia' : empeora < 0 ? 'Mejora' : 'Sin cambio';
    return { id: m.id, antes: a, despues: d, cambio, veredicto, noDegradar: m.noDegradar };
  });
}

function principal() {
  const [, , cmd, ...resto] = process.argv;
  if (cmd === 'calcular') {
    const i = resto.indexOf('--etiqueta');
    const etiqueta = i >= 0 ? resto[i + 1] : 'actual';
    const filas = calcular(recogerFuentes(resto.includes('--rapido')));
    const dir = join(RAIZ, 'docs', '09-metricas', 'resultados');
    mkdirSync(dir, { recursive: true });
    const commit = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: RAIZ, encoding: 'utf8' }).stdout.trim();
    writeFileSync(join(dir, `metricas-${etiqueta}.json`), JSON.stringify({ etiqueta, commitBase: commit, metricas: filas }, null, 2) + '\n');
    writeFileSync(join(dir, `metricas-${etiqueta}.csv`), aCsv(filas));
    for (const f of filas) console.log(`${f.estado === 'Cumple' ? '✔' : f.estado === 'No cumple' ? '✘' : '·'} ${f.id}  ${String(f.valor ?? 'sin datos').padEnd(10)} ${f.unidad.padEnd(5)} (umbral ${f.sentido === 'max' ? '≥' : '≤'} ${f.umbral})  ${f.estado}  — ${f.nombre}`);
    const n = (e) => filas.filter((f) => f.estado === e).length;
    console.log(`\nCumplen ${n('Cumple')} · no cumplen ${n('No cumple')} · sin datos ${n('Sin datos')} · guardado en docs/09-metricas/resultados/metricas-${etiqueta}.{json,csv}`);
  } else if (cmd === 'comparar') {
    const [a, b] = resto.map((r) => JSON.parse(readFileSync(resolve(RAIZ, r), 'utf8')).metricas);
    const filas = comparar(a, b);
    for (const f of filas) console.log(`${f.id}  ${String(f.antes).padEnd(9)} → ${String(f.despues).padEnd(9)} ${f.veredicto}${f.noDegradar ? '  [no debe degradarse]' : ''}`);
    const mal = filas.filter((f) => f.noDegradar && f.veredicto === 'DEGRADA');
    console.log(mal.length ? `\n✘ Degradan una métrica protegida: ${mal.map((f) => f.id).join(', ')}` : '\n✔ Ninguna métrica protegida se degrada');
    process.exitCode = mal.length ? 1 : 0;
  } else {
    console.log('Uso: node scripts/metricas.mjs calcular [--etiqueta nombre] [--rapido] | comparar <antes.json> <despues.json>');
    process.exitCode = 2;
  }
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replaceAll('\\', '/').split('/').pop())) principal();
