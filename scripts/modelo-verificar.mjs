#!/usr/bin/env node
/**
 * Fase 5 — Ejecuta todas las verificaciones del modelo TLA+ (models/gate-control) con TLC y compara cada resultado con lo ESPERADO.
 * Guarda la salida completa de cada ejecución en docs/05-modelo-formal/resultados/ y un resumen en resumen.json.
 * Requiere tools/tla/tla2tools.jar (pnpm modelo:instalar) y Java.
 * Uso: node scripts/modelo-verificar.mjs [--solo nombre1,nombre2] [--completo]
 * Sin --completo se omiten las ejecuciones marcadas `lenta` (tardan minutos).
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const RAIZ = resolve(import.meta.dirname, '..');
const MODELO = join(RAIZ, 'models', 'gate-control');
const SALIDA = join(RAIZ, 'docs', '05-modelo-formal', 'resultados');
const JAR = join(RAIZ, 'tools', 'tla', 'tla2tools.jar');

export const ESTADOS_ALCANZABLES = ['SOLICITADA', 'SIMULADA', 'AUTORIZADA', 'EN_EJECUCION', 'EJECUTADA', 'REQUIERE_MANUAL', 'CONFIRMADA_MANUAL', 'RECHAZADA', 'CANCELADA'];

/** esperado: 'ok' = TLC no encuentra error · 'violacion' = TLC debe encontrar un contraejemplo (la propiedad se espera que falle). */
export const EJECUCIONES = [
  { nombre: 'seguridad', esperado: 'ok', que: 'Invariantes INV-01, 02, 04, 05, 06, 08 y propiedades P-01, P-04, P-05, RES-02, INV-09' },
  { nombre: 'seguridad-dos-compuertas', esperado: 'ok', lenta: true, que: 'Las mismas propiedades con 2 compuertas y 2 maniobras: una maniobra activa no bloquea a la otra compuerta' },
  { nombre: 'seguridad-tres-maniobras', esperado: 'ok', lenta: true, que: 'Las mismas propiedades con 1 compuerta y 3 maniobras seguidas (unos 24 millones de estados, unos 3 minutos)' },
  { nombre: 'vivacidad', esperado: 'ok', que: 'P-08: toda ejecución termina, con equidad del vigilante y del operador' },
  { nombre: 'sin-vigilante', esperado: 'violacion', que: 'P-08 sin el vigilante de RN-14: debe fallar (qué ocurre si no existe RN-14)' },
  { nombre: 'hallazgo-l1', esperado: 'violacion', que: 'Límite L-1: la maniobra termina EJECUTADA sobre 40 % con la evacuación revocada después de la última verificación' },
  { nombre: 'hallazgo-h04', esperado: 'violacion', que: 'Hallazgo H-04: la confirmación manual puede superar el paso máximo' },
  { nombre: 'mutante-ejecutar', esperado: 'violacion', que: 'Mutante: sin la última verificación de RN-02, P-01 debe detectarlo' },
  { nombre: 'mutante-segregacion', esperado: 'violacion', que: 'Mutante: sin RN-06, INV-04 debe detectarlo' },
  { nombre: 'mutante-vigencia', esperado: 'violacion', que: 'Mutante: sin RN-05, RES-02 debe detectarlo' },
  ...ESTADOS_ALCANZABLES.map((e) => ({ nombre: `alcanza-${e}`, esperado: 'violacion', que: `P-09: el estado ${e} es alcanzable (el contraejemplo es el camino hasta él)` })),
];

/** Interpreta la salida de TLC. */
export function interpretar(texto) {
  const estados = texto.match(/(\d+) states generated, (\d+) distinct states found/);
  const profundidad = texto.match(/depth of the complete state graph search is (\d+)/);
  const pasos = [...texto.matchAll(/^State (\d+):/gm)].length;
  let resultado = 'desconocido';
  let detalle = '';
  if (/Model checking completed\. No error has been found/.test(texto)) resultado = 'ok';
  else {
    const m = texto.match(/Error: (Invariant [^\n]+ is violated|Action property [^\n]+ is violated|Temporal propert(?:y|ies) [^\n]*violated\.?|[^\n]*is violated)/);
    if (m) { resultado = 'violacion'; detalle = m[1].trim(); }
    else if (/Error:/.test(texto)) { resultado = 'error'; detalle = (texto.match(/Error: ([^\n]+)/) ?? [])[1] ?? ''; }
  }
  return { resultado, detalle, generados: estados ? Number(estados[1]) : null, distintos: estados ? Number(estados[2]) : null, profundidad: profundidad ? Number(profundidad[1]) : null, pasosContraejemplo: pasos };
}

/** Quita rutas locales y marcas de tiempo para que la salida guardada no dependa de la máquina. */
export const limpiar = (t) =>
  t.replaceAll(RAIZ, '<repo>').replaceAll(RAIZ.replaceAll('\\', '/'), '<repo>')
    .replace(/\(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d\)/g, '(fecha)').replace(/at \d{4}-\d\d-\d\d \d\d:\d\d:\d\d/g, 'at (fecha)')
    .replace(/with fp \d+ and seed -?\d+ with \d+ workers on \d+ cores with [^\[]+\[pid: \d+\]/, 'con trabajadores en paralelo')
    .replace(/\[pid: \d+\]/g, '')
    .replace(/with fp \d+ and seed -?\d+ /, '').replace(/[A-Za-z]:\\[^\s]*\\Temp\\tlc-\d+/g, '<tmp>').replace(/Finished in \d+s?/g, 'Finished').replace(/\r/g, '');

/** Las verificaciones que deben terminar sin error usan todos los núcleos; las que buscan un contraejemplo usan 1 trabajador, así la búsqueda es en anchura estricta y el contraejemplo es el MÁS CORTO y siempre el mismo. */
function ejecutar(e) {
  const meta = join(RAIZ, 'reports', 'tlc', `meta-${e.nombre}`);
  mkdirSync(meta, { recursive: true });
  const r = spawnSync('java', ['-XX:+UseParallelGC', '-cp', JAR, 'tlc2.TLC', '-workers', e.esperado === 'ok' ? 'auto' : '1', '-cleanup', '-metadir', meta, '-config', `${e.nombre}.cfg`, 'GateControl.tla'], { cwd: MODELO, encoding: 'utf8', maxBuffer: 1 << 28 });
  rmSync(meta, { recursive: true, force: true });
  // TLC deja en la carpeta del modelo un archivo *_TTrace_* por cada contraejemplo: es un residuo (la traza ya está en la salida guardada).
  for (const x of readdirSync(MODELO)) if (x.includes('_TTrace_')) rmSync(join(MODELO, x), { force: true });
  return `${r.stdout ?? ''}${r.stderr ?? ''}`;
}

function principal() {
  const a = process.argv.indexOf('--solo');
  const solo = a >= 0 ? process.argv[a + 1].split(',') : null;
  mkdirSync(SALIDA, { recursive: true });
  const resumen = [];
  let fallos = 0;
  const completo = process.argv.includes('--completo');
  for (const e of EJECUCIONES.filter((x) => (solo ? solo.includes(x.nombre) : completo || !x.lenta))) {
    const salida = ejecutar(e);
    const r = interpretar(salida);
    const cumple = r.resultado === e.esperado;
    if (!cumple) fallos += 1;
    writeFileSync(join(SALIDA, `${e.nombre}.txt`), limpiar(salida));
    resumen.push({ nombre: e.nombre, que: e.que, esperado: e.esperado, ...r, cumple });
    console.log(`${cumple ? '✔' : '✘'} ${e.nombre.padEnd(30)} esperado ${e.esperado.padEnd(9)} obtenido ${r.resultado.padEnd(9)} ${r.distintos ?? '-'} estados · ${r.detalle}`);
  }
  if (!solo && completo) writeFileSync(join(SALIDA, 'resumen.json'), JSON.stringify(resumen, null, 2) + '\n');
  console.log(fallos === 0 ? `\n✔ ${resumen.length} de ${resumen.length} verificaciones con el resultado esperado` : `\n✘ ${fallos} verificaciones no dieron lo esperado`);
  process.exitCode = fallos === 0 ? 0 : 1;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replaceAll('\\', '/').split('/').pop())) principal();
