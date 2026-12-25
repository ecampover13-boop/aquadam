#!/usr/bin/env node
/**
 * Fase 7 — Escenario de integración controlada con un conflicto real de Git.
 *
 * Todo ocurre en un repositorio TEMPORAL creado con `git init` en la carpeta del sistema; NO toca el repositorio del
 * proyecto, su historial ni sus ramas. Se parte del archivo real `reglas.ts` tal como estaba en LB-1 (`scripts/fixtures/reglas-lb1.ts.txt`: parámetros de RN-02, RN-04 y RN-05).
 * Dos líneas de trabajo cambian la misma zona del archivo:
 *   - rama A (ilustrativa del incidente REQ-C02): agrega un parámetro nuevo después de la vigencia de la simulación;
 *   - rama B (réplica del cambio real a76b166, RN-05): deja explícita la frontera estricta de la vigencia.
 * Se integra B, luego A → CONFLICTO → la compuerta de calidad lo detiene → se resuelve → se verifica → se demuestra la marcha atrás.
 *
 * Uso: node scripts/escenario-integracion.mjs [--salida docs/07-scm/evidencias/escenario-integracion.txt]
 * Es determinista: fechas e identidad fijas, así que repetirlo produce los mismos identificadores de commit.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const RAIZ = resolve(import.meta.dirname, '..');
const REGLAS = 'apps/api/src/modules/gate-control/domain/model/reglas.ts';
const salida = process.argv.includes('--salida') ? resolve(RAIZ, process.argv[process.argv.indexOf('--salida') + 1]) : null;

const tmp = mkdtempSync(join(tmpdir(), 'aquadam-integracion-'));
const entorno = (fecha) => ({
  ...process.env,
  GIT_AUTHOR_NAME: 'Escenario', GIT_AUTHOR_EMAIL: 'escenario@ejemplo.invalid',
  GIT_COMMITTER_NAME: 'Escenario', GIT_COMMITTER_EMAIL: 'escenario@ejemplo.invalid',
  GIT_AUTHOR_DATE: fecha, GIT_COMMITTER_DATE: fecha, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: process.platform === 'win32' ? 'NUL' : '/dev/null',
});
let reloj = Date.parse('2026-12-24T12:00:00Z');
const transcripcion = [];
const decir = (t = '') => { transcripcion.push(t); console.log(t); };

function git(args, { permitirFallo = false, mostrar = true } = {}) {
  reloj += 60_000;
  const r = spawnSync('git', ['-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', '-c', 'init.defaultBranch=main', '-c', 'core.safecrlf=false', ...args], {
    cwd: tmp, encoding: 'utf8', env: entorno(new Date(reloj).toISOString()),
  });
  const texto = `${r.stdout ?? ''}${r.stderr ?? ''}`.replaceAll(tmp, '<temporal>').trimEnd();
  if (mostrar) { decir(`$ git ${args.join(' ')}`); if (texto) decir(texto); }
  if (r.status !== 0 && !permitirFallo) throw new Error(`git ${args.join(' ')} falló:\n${texto}`);
  return { estado: r.status, texto };
}

/** Compuerta de calidad del escenario: lo que haría el CI sobre este archivo. */
function compuerta(etapa, { conCambios = true } = {}) {
  const t = readFileSync(join(tmp, REGLAS), 'utf8');
  const fallos = [];
  if (/^(<<<<<<<|=======|>>>>>>>)/m.test(t)) fallos.push('el archivo contiene marcas de conflicto');
  const v = (k) => Number(t.match(new RegExp(`${k}:\\s*(\\d+)`))?.[1]);
  if (v('LIMITE_APERTURA_SIN_EVACUACION_PCT') !== 40) fallos.push('RN-02: el límite debe seguir en 40');
  if (v('PASO_MAXIMO_PCT') !== 20) fallos.push('RN-04: el paso máximo debe seguir en 20');
  if (v('VIGENCIA_SIMULACION_MIN') !== 15) fallos.push('RN-05: la vigencia debe seguir en 15');
  if (conCambios && !/frontera estricta/.test(t)) fallos.push('RN-05: falta dejar explícita la frontera estricta (cambio de la rama B)');
  if (conCambios && !/APERTURA_EMERGENCIA_PCT:\s*80/.test(t)) fallos.push('REQ-C02: falta el parámetro nuevo (cambio de la rama A)');
  decir(`[compuerta de calidad · ${etapa}] ${fallos.length === 0 ? 'APROBADA' : `RECHAZADA: ${fallos.join('; ')}`}`);
  return fallos.length === 0;
}

function resolverCon(texto) { writeFileSync(join(tmp, REGLAS), texto); }
const leer = () => readFileSync(join(tmp, REGLAS), 'utf8');

try {
  decir('ESCENARIO DE INTEGRACIÓN CONTROLADA (Fase 7)');
  decir('Repositorio temporal; no se toca el repositorio del proyecto. Archivo de partida: ' + REGLAS);
  decir('');

  // ── 1. Línea base de partida ──
  // Se parte de `reglas.ts` tal como estaba en la línea base LB-1 (v1.0.0), guardado como fixture: el archivo vivo ya cambió (REQ-C02) y el escenario debe seguir siendo repetible.
  const base = readFileSync(join(RAIZ, 'scripts', 'fixtures', 'reglas-lb1.ts.txt'), 'utf8').replace(/\r\n/g, '\n');
  decir('── 1. Punto de partida (se toma el archivo real del proyecto) ──');
  git(['init', '--quiet']);
  mkdirSync(dirname(join(tmp, REGLAS)), { recursive: true });
  writeFileSync(join(tmp, REGLAS), base);
  git(['add', '.']);
  git(['commit', '--quiet', '-m', 'chore: línea base del escenario con reglas.ts real']);
  git(['tag', 'LB-ejemplo']);
  git(['branch', 'develop']);
  git(['checkout', '--quiet', 'develop']);
  compuerta('partida: solo las reglas vigentes', { conCambios: false });
  decir('');

  const lineaVigencia = /^(\s*)VIGENCIA_SIMULACION_MIN: 15,$/m;
  if (!lineaVigencia.test(base)) throw new Error('El archivo real cambió: no se encuentra VIGENCIA_SIMULACION_MIN en una línea propia');

  // ── 2. Dos ramas desde el mismo punto ──
  decir('── 2. Dos líneas de trabajo parten del mismo commit de develop ──');
  git(['checkout', '--quiet', '-b', 'feature/REQ-C02-parametro-emergencia']);
  resolverCon(base.replace(lineaVigencia, (_, s) => `${s}VIGENCIA_SIMULACION_MIN: 15,\n${s}/** REQ-C02 (ilustrativo): apertura de emergencia por riesgo estructural; no está implementada. */\n${s}APERTURA_EMERGENCIA_PCT: 80,`));
  git(['commit', '--quiet', '-am', 'feat(gate-control): parámetro de apertura de emergencia [REQ-C02]']);
  git(['checkout', '--quiet', 'develop']);
  git(['checkout', '--quiet', '-b', 'feature/SC-008-frontera-vigencia']);
  resolverCon(base.replace(lineaVigencia, (_, s) => `${s}VIGENCIA_SIMULACION_MIN: 15, // frontera estricta: con 15 minutos exactos ya está vencida (H-01)`));
  git(['commit', '--quiet', '-am', 'fix(gate-control): frontera estricta de la vigencia de la simulación [RN-05]']);
  decir('');

  // ── 3. Primera integración: sin conflicto ──
  decir('── 3. Integración 1: la rama de RN-05 entra a develop (sin conflicto) ──');
  git(['checkout', '--quiet', 'develop']);
  git(['merge', '--no-ff', '--no-edit', 'feature/SC-008-frontera-vigencia']);
  git(['branch', '-d', 'feature/SC-008-frontera-vigencia']);
  decir('');

  // ── 4. Segunda integración: conflicto ──
  decir('── 4. Integración 2: la rama de REQ-C02 entra a develop → CONFLICTO ──');
  const conflicto = git(['merge', '--no-ff', '--no-edit', 'feature/REQ-C02-parametro-emergencia'], { permitirFallo: true });
  if (conflicto.estado === 0) throw new Error('Se esperaba un conflicto y la integración fue limpia: el escenario no demuestra nada');
  git(['status', '--short']);
  decir('El archivo en conflicto:');
  decir(leer().split('\n').filter((l) => /^(<<<<<<<|=======|>>>>>>>)/.test(l) || /VIGENCIA|APERTURA_EMERGENCIA/.test(l)).map((l) => '    ' + l).join('\n'));
  const detenida = !compuerta('con el conflicto sin resolver');
  if (!detenida) throw new Error('La compuerta debía rechazar el archivo con marcas de conflicto');
  decir('');

  // ── 5. Resolución ──
  decir('── 5. Resolución: se conservan AMBOS cambios (no son excluyentes) ──');
  decir('Decisión: la vigencia queda con su frontera explícita (rama B) y el parámetro nuevo (rama A) se agrega después, sin tocar RN-02, RN-04 ni RN-05.');
  resolverCon(base.replace(lineaVigencia, (_, s) =>
    `${s}VIGENCIA_SIMULACION_MIN: 15, // frontera estricta: con 15 minutos exactos ya está vencida (H-01)\n${s}/** REQ-C02 (ilustrativo): apertura de emergencia por riesgo estructural; no está implementada. */\n${s}APERTURA_EMERGENCIA_PCT: 80,`));
  const aprobada = compuerta('resolución');
  if (!aprobada) throw new Error('La resolución no pasó la compuerta de calidad');
  git(['add', REGLAS]);
  git(['commit', '--quiet', '--no-edit']);
  git(['branch', '-d', 'feature/REQ-C02-parametro-emergencia']);
  decir('');

  // ── 6. Qué cambió y qué permaneció ──
  decir('── 6. Qué cambió y qué permaneció estable respecto de la línea base ──');
  git(['diff', 'LB-ejemplo', 'develop', '--', REGLAS]);
  compuerta('develop integrada');
  decir('');

  // ── 7. Reconstrucción de la evolución ──
  decir('── 7. El historial permite reconstruir la evolución ──');
  git(['log', '--graph', '--format=%h %s']);
  git(['log', '--first-parent', '--format=%h %s']);
  git(['blame', '-s', '-L', '/VIGENCIA_SIMULACION_MIN/,+3', REGLAS]);
  decir('');

  // ── 8. Marcha atrás ──
  decir('── 8. Marcha atrás controlada: se revierte la integración de REQ-C02 ──');
  const merges = git(['log', '--merges', '--format=%h', '-1'], { mostrar: false }).texto;
  git(['revert', '--no-edit', '-m', '1', merges]);
  const t = leer();
  decir(`Tras revertir: parámetro de emergencia presente = ${/APERTURA_EMERGENCIA_PCT/.test(t)}; frontera estricta presente = ${/frontera estricta/.test(t)}; RN-02, RN-04 y RN-05 sin cambios = ${/LIMITE_APERTURA_SIN_EVACUACION_PCT: 40/.test(t) && /PASO_MAXIMO_PCT: 20/.test(t) && /VIGENCIA_SIMULACION_MIN: 15/.test(t)}`);
  git(['log', '--first-parent', '--format=%h %s']);
  decir('');
  decir('RESULTADO: conflicto detectado, detenido por la compuerta, resuelto, verificado y revertible; el historial lo reconstruye.');
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

if (salida) {
  mkdirSync(dirname(salida), { recursive: true });
  writeFileSync(salida, transcripcion.join('\n') + '\n');
  console.log(`\nTranscripción guardada en ${salida.replace(RAIZ, '').replaceAll('\\', '/').replace(/^\//, '')}`);
}
