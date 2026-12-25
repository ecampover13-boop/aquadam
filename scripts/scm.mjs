#!/usr/bin/env node
/**
 * Fase 6 y 7 — Herramienta de gestión de configuración (solo LEE el repositorio; nunca escribe en Git).
 *
 *   node scripts/scm.mjs auditar                    → valida docs/07-scm/inventario-ci.md contra el repositorio
 *   node scripts/scm.mjs manifiesto <ref> [--salida archivo]  → huella SHA-256 de cada elemento de configuración en un tag o commit
 *   node scripts/scm.mjs comparar <refA> <refB>     → qué elementos cambiaron, cuáles se mantuvieron y cuáles aparecieron
 *
 * La pertenencia de un archivo a un elemento sale del inventario: gana el primer elemento (por orden de la tabla) cuya ubicación lo contiene.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const RAIZ = resolve(import.meta.dirname, '..');
export const INVENTARIO = join(RAIZ, 'docs', '07-scm', 'inventario-ci.md');
export const ESTADOS = ['Borrador', 'En revisión', 'Aprobado', 'Obsoleto'];
const TIPOS = ['REQ', 'ARQ', 'SEG', 'CNF', 'ESP', 'MOD', 'CLN', 'MET', 'COD', 'DB', 'CON', 'SIM', 'FW', 'TST', 'CFG', 'SCM', 'TRZ', 'HER', 'EVD', 'CUM', 'DOC'];

function git(args, opciones = {}) {
  const r = spawnSync('git', args, { cwd: RAIZ, encoding: opciones.buffer ? 'buffer' : 'utf8', maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} falló: ${String(r.stderr).trim()}`);
  return r.stdout;
}

/** Lee las filas de la tabla «Elementos de configuración» del inventario. */
export function leerInventario(texto = readFileSync(INVENTARIO, 'utf8')) {
  const seccion = texto.replace(/\r\n/g, '\n').split(/^## 1\. Elementos de configuración\s*$/m)[1]?.split(/^## /m)[0] ?? '';
  const filas = [];
  for (const linea of seccion.split('\n')) {
    if (!linea.startsWith('| CI-')) continue;
    const c = linea.split('|').slice(1, -1).map((x) => x.trim());
    if (c.length !== 6) throw new Error(`Fila con ${c.length} columnas (se esperaban 6): ${linea.slice(0, 60)}`);
    filas.push({
      id: c[0], nombre: c[1],
      ubicaciones: [...c[2].matchAll(/`([^`]+)`/g)].map((m) => m[1]),
      responsable: c[3],
      depende: c[4] === '—' ? [] : c[4].split(',').map((x) => x.trim()),
      estado: c[5],
    });
  }
  return filas;
}

/** Convierte una ubicación del inventario en una expresión regular sobre rutas con «/». */
export function patron(ubicacion) {
  const base = ubicacion.endsWith('/') ? `${ubicacion}**` : ubicacion;
  const re = base
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*\//g, '\u0000')
    .replace(/\*\*/g, '\u0001')
    .replace(/\*/g, '[^/]*')
    .replace(/\u0000/g, '(?:.*/)?')
    .replace(/\u0001/g, '.*');
  return new RegExp(`^${re}$`);
}

/** Asigna cada archivo al primer elemento del inventario que lo contiene. */
export function asignar(archivos, inventario) {
  const reglas = inventario.map((ci) => ({ id: ci.id, res: ci.ubicaciones.map(patron) }));
  const porCI = new Map(inventario.map((ci) => [ci.id, []]));
  const sinElemento = [];
  for (const a of archivos) {
    const dueño = reglas.find((r) => r.res.some((re) => re.test(a)));
    if (dueño) porCI.get(dueño.id).push(a); else sinElemento.push(a);
  }
  return { porCI, sinElemento };
}

/** Busca un ciclo en las dependencias; devuelve la ruta o null. */
export function buscarCiclo(inventario) {
  const dep = new Map(inventario.map((c) => [c.id, c.depende]));
  const estado = new Map();
  const ruta = [];
  const visitar = (id) => {
    if (estado.get(id) === 2) return null;
    if (estado.get(id) === 1) return [...ruta.slice(ruta.indexOf(id)), id];
    estado.set(id, 1); ruta.push(id);
    for (const d of dep.get(id) ?? []) { const c = visitar(d); if (c) return c; }
    ruta.pop(); estado.set(id, 2);
    return null;
  };
  for (const id of dep.keys()) { const c = visitar(id); if (c) return c; }
  return null;
}

export function archivosVersionados(ref) {
  if (!ref) return git(['ls-files', '-z']).split('\0').filter(Boolean);
  return git(['ls-tree', '-r', '-z', '--name-only', ref]).split('\0').filter(Boolean);
}

export function auditar() {
  const inv = leerInventario();
  const hallazgos = [];
  const ids = new Set();
  for (const ci of inv) {
    if (ids.has(ci.id)) hallazgos.push(`${ci.id}: identificador repetido`);
    ids.add(ci.id);
    if (!new RegExp(`^CI-(${TIPOS.join('|')})-\\d{2}$`).test(ci.id)) hallazgos.push(`${ci.id}: identificador fuera de la nomenclatura`);
    if (!ESTADOS.includes(ci.estado)) hallazgos.push(`${ci.id}: estado «${ci.estado}» no es uno de ${ESTADOS.join(', ')}`);
    if (ci.ubicaciones.length === 0) hallazgos.push(`${ci.id}: sin ubicación`);
    if (!ci.responsable) hallazgos.push(`${ci.id}: sin responsable`);
  }
  for (const ci of inv) for (const d of ci.depende) if (!ids.has(d)) hallazgos.push(`${ci.id}: depende de ${d}, que no existe`);
  const ciclo = buscarCiclo(inv);
  if (ciclo) hallazgos.push(`ciclo de dependencias: ${ciclo.join(' → ')}`);

  const archivos = archivosVersionados();
  const { porCI, sinElemento } = asignar(archivos, inv);
  for (const ci of inv) if (porCI.get(ci.id).length === 0) hallazgos.push(`${ci.id}: ninguna de sus ubicaciones contiene archivos versionados`);
  for (const a of sinElemento) hallazgos.push(`${a}: archivo versionado que no pertenece a ningún elemento de configuración`);
  return { elementos: inv.length, archivos: archivos.length, hallazgos, porCI };
}

const sha = (t) => createHash('sha256').update(t).digest('hex');

/** Huella de cada elemento en un tag o commit: SHA-256 de las líneas «ruta blob» ordenadas. */
export function manifiesto(ref) {
  const inv = leerInventario();
  const commit = git(['rev-parse', `${ref}^{commit}`]).trim();
  const fecha = git(['log', '-1', '--format=%cI', commit]).trim();
  const filas = git(['ls-tree', '-r', '-z', commit]).split('\0').filter(Boolean).map((l) => {
    const [meta, ruta] = l.split('\t');
    return { ruta, blob: meta.split(' ')[2] };
  });
  const { porCI } = asignar(filas.map((f) => f.ruta), inv);
  const blob = new Map(filas.map((f) => [f.ruta, f.blob]));
  const elementos = {};
  for (const ci of inv) {
    const rutas = porCI.get(ci.id).sort();
    elementos[ci.id] = { archivos: rutas.length, sha256: rutas.length ? sha(rutas.map((r) => `${r} ${blob.get(r)}`).join('\n')) : null };
  }
  const global = sha(Object.entries(elementos).map(([k, v]) => `${k} ${v.sha256}`).join('\n'));
  return { ref, commit, fecha, inventarioDe: 'inventario vigente al generar el manifiesto', elementos, sha256Global: global };
}

export function comparar(a, b) {
  const ma = manifiesto(a);
  const mb = manifiesto(b);
  const filas = Object.keys(mb.elementos).map((id) => {
    const x = ma.elementos[id];
    const y = mb.elementos[id];
    const estado = !x.sha256 && !y.sha256 ? 'inexistente en ambos' : !x.sha256 ? 'nuevo' : !y.sha256 ? 'eliminado' : x.sha256 === y.sha256 ? 'sin cambios' : 'modificado';
    return { id, estado, archivosA: x.archivos, archivosB: y.archivos };
  });
  return { a: { ref: a, commit: ma.commit }, b: { ref: b, commit: mb.commit }, filas };
}

function principal() {
  const [, , cmd, ...resto] = process.argv;
  if (cmd === 'auditar') {
    const r = auditar();
    console.log(`Inventario: ${r.elementos} elementos · ${r.archivos} archivos versionados`);
    if (r.hallazgos.length === 0) console.log('✔ Auditoría de configuración sin hallazgos');
    else { for (const h of r.hallazgos) console.log(`✘ ${h}`); console.log(`\n✘ ${r.hallazgos.length} hallazgos`); }
    process.exitCode = r.hallazgos.length === 0 ? 0 : 1;
  } else if (cmd === 'manifiesto') {
    const ref = resto[0];
    if (!ref) throw new Error('Uso: manifiesto <tag|commit> [--salida archivo]');
    const m = manifiesto(ref);
    const i = resto.indexOf('--salida');
    const texto = JSON.stringify(m, null, 2) + '\n';
    if (i >= 0) {
      const ruta = resolve(RAIZ, resto[i + 1]);
      mkdirSync(dirname(ruta), { recursive: true });
      writeFileSync(ruta, texto);
      console.log(`Manifiesto de ${ref} (${m.commit.slice(0, 7)}) guardado en ${resto[i + 1]} · global ${m.sha256Global.slice(0, 12)}…`);
    } else process.stdout.write(texto);
  } else if (cmd === 'comparar') {
    const [a, b] = resto;
    if (!a || !b) throw new Error('Uso: comparar <refA> <refB>');
    const r = comparar(a, b);
    console.log(`Comparación ${a} (${r.a.commit.slice(0, 7)}) → ${b} (${r.b.commit.slice(0, 7)})`);
    for (const f of r.filas) console.log(`${f.estado.padEnd(22)} ${f.id}  (${f.archivosA} → ${f.archivosB} archivos)`);
    const n = (e) => r.filas.filter((f) => f.estado === e).length;
    console.log(`\nSin cambios: ${n('sin cambios')} · modificados: ${n('modificado')} · nuevos: ${n('nuevo')} · eliminados: ${n('eliminado')}`);
  } else {
    console.log('Uso: node scripts/scm.mjs auditar | manifiesto <ref> [--salida archivo] | comparar <refA> <refB>');
    process.exitCode = 2;
  }
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replaceAll('\\', '/').split('/').pop())) principal();
