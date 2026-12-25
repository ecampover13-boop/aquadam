#!/usr/bin/env node
/**
 * Fase 10 — Matriz maestra de evidencia (10 columnas):
 *   Requisito → Riesgo → Control → Especificación → Modelo → Prueba → Configuración → Versión → Métrica → Evidencia
 *
 * Se GENERA leyendo los artefactos reales del repositorio (catálogo, matriz de riesgos, especificación, expediente del modelo, pruebas,
 * inventario de configuración, tags, métricas y documentos); no se escribe a mano. Uso:
 *   node scripts/matriz-maestra.mjs            → escribe docs/10-matriz/matriz-maestra.md y .csv
 *   node scripts/matriz-maestra.mjs --verificar → falla (código 1) si lo guardado no coincide con lo que se generaría hoy
 *   node scripts/matriz-maestra.mjs --huecos    → imprime solo los huecos y las contradicciones
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { CATALOGO as METRICAS } from './metricas.mjs';
import { asignar, leerInventario } from './scm.mjs';

const RAIZ = resolve(import.meta.dirname, '..');
const leer = (r) => readFileSync(join(RAIZ, r), 'utf8').replace(/\r\n/g, '\n');
const git = (...a) => spawnSync('git', a, { cwd: RAIZ, encoding: 'utf8', maxBuffer: 1 << 28 });
const re = (id) => new RegExp(`(?<![A-Za-z0-9-])${id}(?![0-9A-Za-z])`);

/** Requisitos que se descomponen en otros: lo que se verifica en el hijo cuenta para el padre (se marca «vía»). */
export const DERIVA = {
  'RF-06': ['REQ-C01', 'RN-02', 'RN-03', 'RN-04', 'RN-05', 'RN-06', 'RN-13', 'RN-14'],
  'RF-05': ['RN-01', 'RN-02', 'RN-03', 'RN-04', 'RN-05', 'RN-06', 'RN-07', 'RN-08', 'RN-09', 'RN-10', 'RN-11', 'RN-12', 'RN-13', 'RN-14'],
};
/** REQ-C01 es la restricción de seguridad de RN-02: comparten riesgos y controles. */
const ALIAS = { 'REQ-C01': ['RN-02'] };
/** Críticos con especificación formal y modelo (Fases 4 y 5). El resto de críticos no se formalizó. */
export const FORMALIZADOS = ['RF-06', 'RN-02', 'RN-03', 'RN-05', 'RN-06', 'RN-14', 'REQ-C01'];

/** Huecos que se conocen y se declaran, con la razón y dónde se cierran. Un hueco que no esté aquí es un hueco real. */
export const DECLARADOS = [
  { req: 'RF-01', col: 'Especificación', razon: 'No formalizado: la Fase 4 pide al menos 3 requisitos críticos y se formalizaron los de la maniobra (RF-06)' },
  { req: 'RF-01', col: 'Modelo', razon: 'Idem: el modelo formal es del proceso de maniobra' },
  { req: 'RF-02', col: 'Especificación', razon: 'No formalizado (ver RF-01)' },
  { req: 'RF-02', col: 'Modelo', razon: 'No formalizado (ver RF-01)' },
  { req: 'RF-10', col: 'Especificación', razon: 'No formalizado (ver RF-01)' },
  { req: 'RF-10', col: 'Modelo', razon: 'No formalizado (ver RF-01)' },
  { req: 'RN-08', col: 'Especificación', razon: 'No formalizado (ver RF-01)' },
  { req: 'RN-08', col: 'Modelo', razon: 'No formalizado (ver RF-01)' },
  ...['RF-01', 'RF-02', 'RF-10', 'RN-08'].map((req) => ({ req, col: 'Métrica', razon: 'Sin métrica cuantitativa en el catálogo: la evidencia de seguridad es cualitativa (pruebas y matriz de riesgos), según el perfil de calidad de docs/09-metricas, sección 6' })),
];

function leerTabla(texto, desde, hasta) {
  const a = texto.indexOf(desde);
  const b = hasta ? texto.indexOf(hasta, a + desde.length) : texto.length;
  return texto.slice(a, b).split('\n').filter((l) => l.startsWith('|') && !/^\|[-| :]+\|$/.test(l)).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
}

export function recoger() {
  // 1. Requisitos
  const cat = leer('docs/01-requisitos/catalogo-requisitos.md');
  const requisitos = [];
  for (const l of cat.split('\n')) {
    const m = l.match(/^\| \**(RF-\d\d|RN-\d\d|RNF-\d\d|REQ-C\d\d|RFC-\d\d\d)\** \| ([^|]+)\|/) ?? l.match(/^### (REQ-C\d\d) \/ [A-Z0-9-]+ — (.+)$/);
    if (m && !requisitos.some((r) => r.id === m[1])) {
      requisitos.push({ id: m[1], nombre: m[2].trim().replace(/\*\*/g, ''), diferido: /Pendiente|diferid/i.test(l) });
    }
  }
  const criticos = (leer('scripts/trace-matrix.ts').match(/const CRITICOS = \[([^\]]*)\]/)[1].match(/'([^']+)'/g) ?? []).map((x) => x.slice(1, -1));

  // 2. Riesgos y controles
  const riesgos = leerTabla(leer('docs/02-seguridad/matriz-riesgos.md'), '## 3. Matriz 1', '### 3.1 Vínculo')
    .filter((c) => /^R-\d\d$/.test(c[0]))
    .map((c) => ({ id: c[0], riesgo: c[4], nivel: c[6].replace(/\*/g, ''), control: c[7], implementado: c[8], evidencia: c[9], requisitos: [] }));
  for (const c of leerTabla(leer('docs/02-seguridad/matriz-riesgos.md'), '### 3.1 Vínculo', '## 4.')) {
    const k = riesgos.find((x) => x.id === c[0]);
    if (k) k.requisitos = c[1].split(',').map((x) => x.trim()).filter(Boolean);
  }

  // 3. Especificación
  const spec = leer('docs/04-especificacion/especificacion-formal.md');
  const especificacion = {};
  for (const c of leerTabla(spec, '## 5. Matriz', '## 6.')) {
    if (!/^(REQ-C\d\d|RN-\d\d|RF-\d\d)/.test(c[0])) continue;
    for (const id of c[0].match(/(?:REQ-C\d\d|RN-\d\d|RF-\d\d)/g)) {
      const e = (especificacion[id] ??= { ops: new Set(), invs: new Set() });
      for (const o of c[1].match(/OP-\d/g) ?? []) e.ops.add(o);
      for (const i of c[4].match(/INV-\d\d/g) ?? []) e.invs.add(i);
    }
  }

  // 4. Modelo
  const modelo = {};
  for (const c of leerTabla(leer('docs/05-modelo-formal/expediente-verificacion.md'), '## 4. Matriz', '## 5.')) {
    if (!/^(REQ-C\d\d|RN-\d\d|RF-\d\d|RNF-\d\d)/.test(c[0])) continue;
    for (const id of c[0].match(/(?:REQ-C\d\d|RN-\d\d|RF-\d\d|RNF-\d\d)/g)) (modelo[id] ??= []).push({ propiedad: c[1].replace(/\s*\(`[^)]*\)\s*$/, '').slice(0, 70), resultado: c[3].replace(/\*/g, '').split(',')[0] });
  }

  // 5. Pruebas (por requisito) y código con @req
  const archivos = git('ls-files', '-z', '--cached', '--others', '--exclude-standard').stdout.split('\0').filter(Boolean).sort();
  const pruebas = {};
  const archivosPorReq = {};
  const esPrueba = (f) => /\.(ts|mjs|js)$/.test(f) && (/__tests__|\.test\.|\.spec\./.test(f) || f.startsWith('tests/'));
  for (const f of archivos.filter((x) => /\.(ts|mjs|js)$/.test(x) && !x.startsWith('docs/') && !x.includes('/node_modules/'))) {
    const t = leer(f);
    if (esPrueba(f)) {
      for (const l of t.split('\n')) {
        const m = l.match(/\[(TC-\d{3,4})\]((?:\[[A-Za-z0-9-]+\])*)/);
        if (!m) continue;
        for (const r of m[2].matchAll(/\[((?:RF|RN|RNF)-\d\d|REQ-C\d\d|RFC-\d{3})\]/g)) {
          (pruebas[r[1]] ??= new Set()).add(m[1]);
          (archivosPorReq[r[1]] ??= new Set()).add(f);
        }
      }
    } else {
      for (const r of t.matchAll(/@req (?:[A-Za-z]+ )?((?:RF|RN|RNF)-\d\d|REQ-C\d\d|RFC-\d{3})/g)) (archivosPorReq[r[1]] ??= new Set()).add(f);
    }
  }

  // 6. Configuración
  const inventario = leerInventario();
  const dueño = new Map();
  for (const [ci, fs] of asignar(archivos, inventario).porCI) for (const f of fs) dueño.set(f, ci);

  // 7. Versión: primer tag en el que ya existe una prueba o código del requisito
  const tags = ['v0.1.0', 'v0.2.0', 'v1.0.0', 'v2.0.0'];
  const primerTag = (id) => tags.find((t) => git('grep', '-q', '-E', `(\\[${id}\\]|@req ([A-Za-z]+ )?${id}([^0-9A-Za-z-]|$))`, t, '--', 'apps', 'packages', 'tests').status === 0) ?? null;

  // 8. Métricas
  const resultados = JSON.parse(leer('docs/09-metricas/resultados/metricas-pre-lb1.json')).metricas;

  // 9. Evidencia: documentos y artefactos que mencionan el requisito (se excluyen los que lo definen o lo resumen)
  const excluidos = (f) => /^docs\/(01-requisitos|07-scm|10-matriz)\//.test(f) || ['docs/auditoria-cumplimiento-proyecto-final.md', 'docs/CONTEXTO.md', 'docs/09-metricas/catalogo-metricas.md'].includes(f);
  const docs = archivos.filter((f) => f.startsWith('docs/') && !excluidos(f));
  const textoDe = new Map(docs.filter((f) => /\.(md|txt|json|jsonl|csv)$/.test(f)).map((f) => [f, leer(f)]));
  const evidenciaDe = (id) => docs.filter((f) => (textoDe.has(f) ? re(id).test(textoDe.get(f)) || re(id).test(f) : re(id).test(f))).sort();

  return { requisitos, criticos, riesgos, especificacion, modelo, pruebas, archivosPorReq, dueño, primerTag, resultados, evidenciaDe, inventario };
}

export function construir(d = recoger()) {
  const filas = d.requisitos.map((r) => {
    const hijos = DERIVA[r.id] ?? [];
    const fuentes = [r.id, ...(ALIAS[r.id] ?? [])];
    const unir = (obtener) => {
      const propios = fuentes.flatMap((f) => obtener(f) ?? []);
      const deHijos = [...new Set(hijos.flatMap((h) => obtener(h) ?? []))].filter((x) => !propios.includes(x));
      return { propios: [...new Set(propios)], deHijos };
    };
    const riesgos = unir((id) => d.riesgos.filter((k) => k.requisitos.includes(id)).map((k) => k.id));
    const tcs = unir((id) => [...(d.pruebas[id] ?? [])]);
    const cis = new Set(['CI-REQ-01']);
    for (const id of [...fuentes, ...hijos]) for (const f of d.archivosPorReq[id] ?? []) { const c = d.dueño.get(f); if (c) cis.add(c); }
    if ((d.especificacion[r.id] || FORMALIZADOS.includes(r.id)) ) { cis.add('CI-ESP-01'); }
    if (d.modelo[r.id] || FORMALIZADOS.includes(r.id)) { cis.add('CI-MOD-01'); cis.add('CI-MOD-02'); }
    const espec = fuentes.map((f) => d.especificacion[f]).filter(Boolean);
    const esp = espec.length ? { ops: [...new Set(espec.flatMap((e) => [...e.ops]))].sort(), invs: [...new Set(espec.flatMap((e) => [...e.invs]))].sort() } : null;
    const mod = fuentes.flatMap((f) => d.modelo[f] ?? []);
    const metricas = METRICAS.filter((m) => fuentes.some((x) => m.requisitos.includes(x))).map((m) => m.id);
    const metricasHijos = METRICAS.filter((m) => hijos.some((h) => m.requisitos.includes(h)) && !fuentes.some((x) => m.requisitos.includes(x))).map((m) => m.id);
    const tag = [...fuentes, ...hijos].map((id) => d.primerTag(id)).filter(Boolean).sort()[0] ?? null;
    const evidencia = [...new Set([...fuentes, ...hijos].flatMap((id) => d.evidenciaDe(id)))];
    const controles = riesgos.propios.map((id) => d.riesgos.find((k) => k.id === id));
    return {
      id: r.id, nombre: r.nombre, critico: d.criticos.includes(r.id), diferido: r.diferido,
      riesgos, controles: controles.map((k) => ({ id: k.id, texto: k.control, implementado: k.implementado, nivel: k.nivel })),
      especificacion: esp, modelo: mod, pruebas: tcs, configuracion: [...cis].sort(), version: tag,
      metricas, metricasHijos, evidencia,
    };
  });
  return { filas, huecos: huecosDe(filas), contradicciones: contradiccionesDe(filas, d) };
}

/** Columnas que un requisito debe tener llenas para considerarse con evidencia suficiente. */
function columnasExigidas(f) {
  if (f.diferido) return [];
  if (!f.critico && !FORMALIZADOS.includes(f.id)) return [];
  const base = ['Riesgo', 'Control', 'Prueba', 'Configuración', 'Versión', 'Métrica', 'Evidencia'];
  return FORMALIZADOS.includes(f.id) ? ['Riesgo', 'Control', 'Especificación', 'Modelo', 'Prueba', 'Configuración', 'Versión', 'Métrica', 'Evidencia'] : [...base, 'Especificación', 'Modelo'];
}
const llena = (f, col) => ({
  Riesgo: f.riesgos.propios.length + f.riesgos.deHijos.length > 0,
  Control: f.controles.length > 0 || f.riesgos.deHijos.length > 0,
  Especificación: !!f.especificacion || FORMALIZADOS.includes(f.id) && (DERIVA[f.id] ?? []).length > 0,
  Modelo: f.modelo.length > 0 || (DERIVA[f.id] ?? []).length > 0 && FORMALIZADOS.includes(f.id),
  Prueba: f.pruebas.propios.length + f.pruebas.deHijos.length > 0,
  Configuración: f.configuracion.length > 1,
  Versión: f.version !== null,
  Métrica: f.metricas.length + f.metricasHijos.length > 0,
  Evidencia: f.evidencia.length > 0,
}[col]);

export function huecosDe(filas) {
  const huecos = [];
  for (const f of filas) {
    for (const col of columnasExigidas(f)) {
      if (llena(f, col)) continue;
      const decl = DECLARADOS.find((d) => d.req === f.id && d.col === col);
      huecos.push({ req: f.id, col, declarado: !!decl, razon: decl?.razon ?? 'Sin vínculo en ese artefacto: es un hueco por cerrar o por declarar' });
    }
  }
  return huecos;
}

export function contradiccionesDe(filas, d) {
  const c = [];
  for (const f of filas) {
    const tienePrueba = f.pruebas.propios.length > 0 || f.pruebas.deHijos.length > 0;
    if (!f.diferido && !tienePrueba && ['RF', 'RN'].some((p) => f.id.startsWith(p + '-'))) c.push({ req: f.id, texto: 'Está en el catálogo como vigente y no tiene ninguna prueba con su ID y un TC' });
    // Un requisito diferido puede tener pruebas del análisis (modelo formal, herramientas); solo contradice al catálogo si hay pruebas del PRODUCTO.
    const enProducto = [...(d.archivosPorReq[f.id] ?? [])].some((x) => /^(apps|packages)\//.test(x));
    if (f.diferido && enProducto) c.push({ req: f.id, texto: 'Está marcado como diferido y ya tiene código o pruebas del producto: el catálogo está desactualizado' });
  }
  for (const id of Object.keys(d.especificacion)) if (!d.modelo[id] && !(ALIAS[id] ?? []).some((a) => d.modelo[a])) c.push({ req: id, texto: 'Tiene especificación formal pero ninguna propiedad en el expediente del modelo' });
  for (const k of d.riesgos.filter((r) => r.implementado === 'Sí')) if (!/TC-|prueba|`|CI|docs\//.test(k.evidencia)) c.push({ req: k.id, texto: 'Control marcado como implementado sin evidencia citada' });
  const sinControl = d.riesgos.filter((r) => r.implementado === 'No').map((r) => r.id);
  c.push(...[]);
  return { inconsistencias: c, riesgosSinControl: sinControl };
}

const corto = (t, n) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);
const lista = (propios, hijos, max = 6) => {
  const p = propios.slice(0, max).join(', ');
  const extra = propios.length > max ? ` +${propios.length - max}` : '';
  const h = hijos.length ? `${p ? ' · ' : ''}vía hijos: ${hijos.slice(0, 4).join(', ')}${hijos.length > 4 ? ` +${hijos.length - 4}` : ''}` : '';
  return (p + extra + h) || '—';
};
function celdas(f, resMetricas) {
  const st = (id) => `${id} (${resMetricas.find((m) => m.id === id)?.estado ?? '?'})`;
  const evid = f.evidencia.filter((x) => !x.endsWith('.png'));
  const png = f.evidencia.length - evid.length;
  const carpetas = [...new Set(f.evidencia.map((x) => x.split('/').slice(0, 2).join('/')))];
  return [
    `**${f.id}**${f.critico ? ' ★' : ''}${f.diferido ? ' (diferido)' : ''} ${corto(f.nombre, 40)}`,
    [f.riesgos.propios.join(', '), f.riesgos.deHijos.length ? `vía ${f.riesgos.deHijos.slice(0, 4).join(', ')}` : ''].filter(Boolean).join(' · ') || '—',
    f.controles.length ? f.controles.slice(0, 3).map((k) => `${k.id} ${k.implementado}`).join(', ') + (f.controles.length > 3 ? ` +${f.controles.length - 3}` : '') : (f.riesgos.deHijos.length ? 'vía hijos' : '—'),
    f.especificacion ? `${f.especificacion.ops.join(', ') || '—'}; ${f.especificacion.invs.slice(0, 4).join(', ')}` : (FORMALIZADOS.includes(f.id) ? 'vía hijos' : '—'),
    f.modelo.length ? `${f.modelo.length} propiedades` : (FORMALIZADOS.includes(f.id) ? 'vía hijos' : '—'),
    lista(f.pruebas.propios, f.pruebas.deHijos.slice(0, 0)).replace(/(TC-\d+(?:, TC-\d+){3}).*/, '$1…') + (f.pruebas.deHijos.length ? ` · ${f.pruebas.deHijos.length} vía hijos` : '') + (f.pruebas.propios.length > 4 ? ` (${f.pruebas.propios.length})` : ''),
    f.configuracion.filter((x) => x !== 'CI-REQ-01').slice(0, 4).join(', ') || '—',
    f.version ?? 'sin tag (develop)',
    [...f.metricas, ...f.metricasHijos.map((m) => `${m}*`)].map((m) => st(m.replace('*', '')) + (m.endsWith('*') ? '*' : '')).join(', ') || '—',
    `${f.evidencia.length} (${carpetas.slice(0, 3).map((c) => c.replace('docs/', '')).join(', ') || '—'}${png ? `; ${png} capturas` : ''})`,
  ];
}

export function aMarkdown({ filas, huecos, contradicciones }, resMetricas) {
  const out = [];
  out.push('# Matriz maestra de evidencia (Fase 10)');
  out.push('');
  out.push('Elemento de configuración **CI-TRZ-01**. **Archivo generado**: no se edita a mano. Se regenera con `pnpm matriz:maestra` y `pnpm matriz:maestra:verificar` falla si quedó desactualizado.');
  out.push('');
  out.push('Cadena: **Requisito → Riesgo → Control → Especificación → Modelo → Prueba → Configuración → Versión → Métrica → Evidencia**. Una fila por requisito del catálogo (★ = crítico).');
  out.push('');
  out.push('Cómo leer las celdas: «vía hijos» = lo verifica un requisito en que se descompone (RF-06 se descompone en RN-02 a RN-06, RN-13, RN-14 y REQ-C01); `*` en métrica = métrica de un requisito hijo; «Versión» es el primer tag que ya contiene una prueba o código del requisito, y «sin tag (develop)» significa que todavía no está en ninguna línea base; «Evidencia» cuenta los documentos y artefactos de `docs/` que mencionan el requisito (sin contar el catálogo, la gestión de configuración ni esta matriz). El detalle completo está en `matriz-maestra.csv`.');
  out.push('');
  out.push('| Requisito | Riesgo | Control | Especificación | Modelo | Prueba | Configuración | Versión | Métrica | Evidencia |');
  out.push('|---|---|---|---|---|---|---|---|---|---|');
  for (const f of filas) out.push(`| ${celdas(f, resMetricas).join(' | ')} |`);
  out.push('');
  out.push('## Huecos de trazabilidad');
  out.push('');
  const reales = huecos.filter((h) => !h.declarado);
  const decl = huecos.filter((h) => h.declarado);
  out.push(`Se exigen todas las columnas a los requisitos formalizados (${FORMALIZADOS.join(', ')}) y todas menos Especificación y Modelo a los demás críticos. Resultado: **${reales.length} huecos sin declarar** y **${decl.length} declarados**.`);
  out.push('');
  out.push('| Requisito | Columna | Tipo | Razón |');
  out.push('|---|---|---|---|');
  for (const h of [...reales, ...decl]) out.push(`| ${h.req} | ${h.col} | ${h.declarado ? 'Declarado' : '**Hueco**'} | ${h.razon} |`);
  if (huecos.length === 0) out.push('| — | — | — | Ninguno |');
  out.push('');
  out.push('## Contradicciones entre artefactos');
  out.push('');
  if (contradicciones.inconsistencias.length === 0) out.push('Ninguna detectada por las comprobaciones: (1) un requisito vigente sin prueba, (2) un requisito diferido con pruebas, (3) especificación sin modelo y (4) control marcado como implementado sin evidencia.');
  else { out.push('| Elemento | Contradicción |'); out.push('|---|---|'); for (const c of contradicciones.inconsistencias) out.push(`| ${c.req} | ${c.texto} |`); }
  out.push('');
  out.push(`Riesgos con control **No implementado** (coherentes con los requisitos diferidos): ${contradicciones.riesgosSinControl.join(', ') || 'ninguno'}.`);
  out.push('');
  const n = (p) => filas.filter(p).length;
  out.push('## Resumen');
  out.push('');
  out.push(`- Requisitos en la matriz: **${filas.length}** (críticos: ${n((f) => f.critico)}; diferidos: ${n((f) => f.diferido)}).`);
  out.push(`- Con al menos una prueba (propia o vía hijos): **${n((f) => f.pruebas.propios.length + f.pruebas.deHijos.length > 0)}**.`);
  out.push(`- Con riesgo asociado: **${n((f) => f.riesgos.propios.length + f.riesgos.deHijos.length > 0)}**; con métrica: **${n((f) => f.metricas.length + f.metricasHijos.length > 0)}**; con versión en un tag: **${n((f) => f.version)}**.`);
  out.push(`- Huecos sin declarar en requisitos críticos: **${reales.length}**.`);
  out.push('');
  return out.join('\n') + '\n';
}

export function aCsv({ filas }, resMetricas) {
  const esc = (x) => `"${String(x ?? '').replaceAll('"', '""')}"`;
  const enc = ['requisito', 'critico', 'riesgos', 'controles', 'especificacion', 'modelo', 'pruebas', 'configuracion', 'version', 'metricas', 'evidencia'];
  const filasCsv = filas.map((f) => [
    f.id, f.critico, [...f.riesgos.propios, ...f.riesgos.deHijos.map((x) => `${x}(vía hijos)`)].join(' '),
    f.controles.map((k) => `${k.id}[${k.implementado}]: ${k.texto}`).join(' | '),
    f.especificacion ? `${f.especificacion.ops.join(' ')} ${f.especificacion.invs.join(' ')}`.trim() : '',
    f.modelo.map((m) => `${m.propiedad} → ${m.resultado}`).join(' | '),
    [...f.pruebas.propios, ...f.pruebas.deHijos.map((x) => `${x}(vía hijos)`)].join(' '),
    f.configuracion.join(' '), f.version ?? '',
    [...f.metricas, ...f.metricasHijos.map((m) => `${m}(vía hijos)`)].map((m) => { const id = m.slice(0, 4); return `${m}=${resMetricas.find((x) => x.id === id)?.estado}`; }).join(' '),
    f.evidencia.join(' '),
  ].map(esc).join(';'));
  return [enc.join(';'), ...filasCsv].join('\n') + '\n';
}

function principal() {
  const resMetricas = JSON.parse(leer('docs/09-metricas/resultados/metricas-pre-lb1.json')).metricas;
  const m = construir();
  const md = aMarkdown(m, resMetricas);
  const csv = aCsv(m, resMetricas);
  const dir = join(RAIZ, 'docs', '10-matriz');
  if (process.argv.includes('--huecos')) {
    for (const h of m.huecos) console.log(`${h.declarado ? 'declarado' : 'HUECO    '}  ${h.req.padEnd(8)} ${h.col.padEnd(14)} ${h.razon}`);
    for (const c of m.contradicciones.inconsistencias) console.log(`CONTRADICCIÓN ${c.req}: ${c.texto}`);
    return;
  }
  if (process.argv.includes('--verificar')) {
    let ok = true;
    for (const [n, texto] of [['matriz-maestra.md', md], ['matriz-maestra.csv', csv]]) {
      let actual = '';
      try { actual = readFileSync(join(dir, n), 'utf8').replace(/\r\n/g, '\n'); } catch { /* no existe */ }
      if (actual !== texto) { console.log(`✘ docs/10-matriz/${n} está desactualizado: ejecute pnpm matriz:maestra`); ok = false; }
    }
    const sinDeclarar = m.huecos.filter((h) => !h.declarado);
    if (sinDeclarar.length) { for (const h of sinDeclarar) console.log(`✘ hueco sin declarar: ${h.req} · ${h.col}`); ok = false; }
    if (m.contradicciones.inconsistencias.length) { for (const c of m.contradicciones.inconsistencias) console.log(`✘ contradicción ${c.req}: ${c.texto}`); ok = false; }
    if (ok) console.log(`✔ Matriz maestra al día: ${m.filas.length} requisitos, ${m.huecos.length} huecos declarados, 0 sin declarar, 0 contradicciones`);
    process.exitCode = ok ? 0 : 1;
    return;
  }
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'matriz-maestra.md'), md);
  writeFileSync(join(dir, 'matriz-maestra.csv'), csv);
  console.log(`Matriz maestra: ${m.filas.length} requisitos · ${m.huecos.filter((h) => !h.declarado).length} huecos sin declarar · ${m.huecos.filter((h) => h.declarado).length} declarados · ${m.contradicciones.inconsistencias.length} contradicciones`);
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replaceAll('\\', '/').split('/').pop())) principal();
