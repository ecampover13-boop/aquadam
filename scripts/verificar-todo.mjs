/**
 * Verificación completa con salida mínima (RNF-10, ahorro de contexto).
 * Corre cada suite con su variante «breve», guarda la salida completa en reports/verificar/<suite>.log
 * y muestra SOLO una tabla de resumen y, si algo falla, las últimas líneas útiles de esa suite.
 *
 * Uso: pnpm verificar            (todo, incluidas las e2e)
 *      pnpm verificar:rapido     (sin e2e)
 *      node scripts/verificar-todo.mjs dominio arquitectura   (solo esas suites)
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const RAIZ = join(import.meta.dirname, '..');
const LOGS = join(RAIZ, 'reports', 'verificar');
const ANSI = /\x1b\[[0-9;]*[A-Za-z]/g;

const ultima = (re) => (s) => [...s.matchAll(re)].at(-1);
const karma = (s) => {
  const m = ultima(/Executed (\d+) of (\d+)[^\n]*?(SUCCESS|FAILED)/g)(s);
  return m ? `${m[1]}/${m[2]} ${m[3] === 'SUCCESS' ? 'pasan' : 'con fallos'}` : null;
};
const playwright = (s) => {
  const partes = ['passed', 'failed', 'flaky', 'skipped'].map((k) => s.match(new RegExp(`\\b(\\d+) ${k}\\b`))?.[0]).filter(Boolean);
  return partes.length ? partes.join(' · ') : null;
};
const nodeTest = (s) => ultima(/[✔✘] (\d+ pasan · \d+ fallan[^\n]*)/g)(s)?.[1] ?? null;

const SUITES = [
  { id: 'dominio', nombre: 'Dominio y casos de uso', cmd: 'pnpm -s test:domain:breve', resumen: nodeTest },
  { id: 'lint', nombre: 'Análisis estático (ESLint, API)', cmd: 'pnpm -s lint', resumen: () => 'sin errores' },
  {
    id: 'cobertura', nombre: 'Cobertura dominio y aplicación', cmd: 'pnpm -s cobertura',
    resumen: (s) => { const m = s.match(/all files\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)/); return m ? `líneas ${m[1]} % · ramas ${m[2]} % · funciones ${m[3]} %` : null; },
  },
  { id: 'herramientas', nombre: 'Herramientas (carga, monitor, CI)', cmd: 'pnpm -s test:herramientas:breve', resumen: nodeTest },
  { id: 'simulador', nombre: 'Simulador', cmd: 'pnpm -s test:sim:breve', resumen: nodeTest },
  { id: 'web', nombre: 'Web unitarias', cmd: 'pnpm -s test:web:breve', resumen: karma },
  { id: 'movil', nombre: 'App móvil unitarias', cmd: 'pnpm -s mobile:test:breve', resumen: karma },
  {
    id: 'arquitectura', nombre: 'Arquitectura (4 árboles)', cmd: 'pnpm -s arch:check',
    resumen: (s) => { const n = (s.match(/no dependency violations found/g) ?? []).length; return `${n}/4 árboles sin violaciones`; },
  },
  { id: 'api', nombre: 'Compilación API', cmd: 'pnpm -s --filter @aquadam/api build', resumen: () => 'compila' },
  { id: 'configuracion', nombre: 'Auditoría de configuración', cmd: 'pnpm -s scm:auditar', resumen: (s) => s.match(/(\d+) elementos/)?.[0] ? `${s.match(/(\d+) elementos/)[0]} sin hallazgos` : null },
  { id: 'matriz', nombre: 'Matriz maestra de evidencia', cmd: 'pnpm -s matriz:maestra:verificar', resumen: (s) => s.match(/(\d+) requisitos, (\d+) huecos declarados/)?.[0] ?? null },
  { id: 'trazabilidad', nombre: 'Matriz de trazabilidad', cmd: 'pnpm -s trace:matrix', resumen: (s) => s.match(/Huecos: \d+/)?.[0] ?? null },
  { id: 'e2e', nombre: 'E2E web (Chromium, Firefox, móvil)', cmd: 'pnpm -s test:e2e:breve', resumen: playwright, e2e: true },
  { id: 'e2e-movil', nombre: 'E2E app móvil (Pixel 7)', cmd: 'pnpm -s test:e2e:movil:breve', resumen: playwright, e2e: true },
];

const args = process.argv.slice(2);
const sinE2e = args.includes('--sin-e2e');
const pedidas = args.filter((a) => !a.startsWith('--'));
const elegidas = SUITES.filter((s) => (pedidas.length ? pedidas.includes(s.id) : !(sinE2e && s.e2e)));

mkdirSync(LOGS, { recursive: true });
const filas = [];
const fallos = [];
for (const s of elegidas) {
  const t0 = Date.now();
  const r = spawnSync(s.cmd, { cwd: RAIZ, shell: true, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const salida = `${r.stdout ?? ''}\n${r.stderr ?? ''}`.replace(ANSI, '');
  const log = join(LOGS, `${s.id}.log`);
  writeFileSync(log, salida);
  const ok = r.status === 0;
  const seg = ((Date.now() - t0) / 1000).toFixed(0);
  filas.push(`${ok ? '✔' : '✘'} ${s.nombre.padEnd(36)} ${(s.resumen(salida) ?? (ok ? 'ok' : 'falló')).padEnd(34)} ${seg.padStart(4)} s`);
  if (!ok) {
    const utiles = salida.split('\n').filter((l) => l.trim() && !/^\s*(at |\d+ \| |\[?\d{2} \d{2} \d{4})/.test(l) && !/INFO \[/.test(l));
    fallos.push(`── ${s.nombre} (salida completa: reports/verificar/${s.id}.log)\n${utiles.slice(-30).join('\n')}`);
  }
  console.log(filas.at(-1));
}

console.log(`\n${fallos.length ? `✘ ${fallos.length} de ${elegidas.length} suites fallan` : `✔ ${elegidas.length} de ${elegidas.length} suites en verde`}`);
if (fallos.length) console.log('\n' + fallos.join('\n\n'));
process.exit(fallos.length ? 1 : 0);
