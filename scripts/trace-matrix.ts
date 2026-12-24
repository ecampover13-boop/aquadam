/**
 * Generador de matriz de trazabilidad (RF-07 / RNF-11).
 *
 * 1. Lee los IDs declarados en docs/01-requisitos/catalogo-requisitos.md.
 * 2. Recorre el repositorio buscando esos IDs en código, tests, UI y e2e.
 * 3. Escribe reports/trace/matriz.csv y reports/trace/matriz.md
 * 4. Lista los HUECOS: requisitos sin código o sin prueba.
 *    Si un requisito crítico no tiene prueba, termina con código 1 (CI falla).
 *
 * Uso: pnpm trace:matrix   (o: npx tsx scripts/trace-matrix.ts)
 */
import { readFileSync, readdirSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = join(import.meta.dirname, '..');
const CATALOGO = join(ROOT, 'docs/01-requisitos/catalogo-requisitos.md');
const OUT = join(ROOT, 'reports/trace');
const ID_RE = /\b(RF-\d{2}|RNF-\d{2}|RN-\d{2}|REQ-C\d{2}|TC-\d{3})\b/g;
const SCAN_DIRS = ['apps', 'packages', 'tests', '.github', 'infra'];
const ARCHIVOS_RAIZ = ['.dependency-cruiser.cjs', '.env.example'];
const SKIP = new Set(['node_modules', 'dist', '.angular', 'coverage', 'out', 'test-results', 'playwright-report']);
const EXT = /\.(ts|tsx|mjs|cjs|js|html|prisma|sql|ya?ml|example)$/;
const CRITICOS = ['RF-01', 'RF-02', 'RF-06', 'RF-10', 'RN-02', 'RN-03', 'RN-05', 'RN-06', 'RN-08', 'RN-14'];

type Capa = 'dominio' | 'aplicacion' | 'infraestructura' | 'web' | 'test' | 'e2e' | 'otro';

function capaDe(path: string): Capa {
  const p = path.split(sep).join('/');
  if (/^tests\/e2e-(web|movil)\//.test(p)) return 'e2e';
  if (/__tests__|\.spec\.ts$|\.test\.(ts|mjs)$/.test(p)) return 'test';
  // Clientes: la web, la consola compartida (ADR-09) y la app móvil.
  if (/^(apps\/(web|mobile)|packages\/consola)\//.test(p)) return 'web';
  if (p.includes('/domain/')) return 'dominio';
  if (p.includes('/application/')) return 'aplicacion';
  if (p.includes('/infrastructure/') || p.includes('/platform/') || /\.(prisma|sql|ya?ml|cjs|example)$/.test(p) || p.startsWith('infra/') || p.startsWith('.github/')) return 'infraestructura';
  return 'otro';
}

function* archivos(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) yield* archivos(full);
    else if (EXT.test(name)) yield full;
  }
}

const catalogo = readFileSync(CATALOGO, 'utf8');
// Requisitos reservados (sección 5 del catálogo): su fila dice «Pendiente». No son huecos: están diferidos por decisión.
const diferidos = new Set(
  catalogo.split("\n").filter((l) => /^\|\s*(REQ-C\d{2})\s*\|\s*Pendiente/.test(l)).map((l) => l.match(/REQ-C\d{2}/)![0]),
);
const ids = [...new Set([...catalogo.matchAll(ID_RE)].map((m) => m[1]).filter((id) => !id.startsWith('TC-')))].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

const hallazgos = new Map<string, Record<Capa, Set<string>>>();
for (const id of ids) {
  hallazgos.set(id, {
    dominio: new Set(), aplicacion: new Set(), infraestructura: new Set(),
    web: new Set(), test: new Set(), e2e: new Set(), otro: new Set(),
  });
}

for (const base of SCAN_DIRS) {
  let existe = true;
  try { statSync(join(ROOT, base)); } catch { existe = false; }
  if (!existe) continue;
  for (const file of archivos(join(ROOT, base))) {
    const rel = relative(ROOT, file);
    const texto = readFileSync(file, 'utf8');
    for (const m of texto.matchAll(ID_RE)) {
      const h = hallazgos.get(m[1]);
      if (h) h[capaDe(rel)].add(rel);
    }
  }
}

for (const f of ARCHIVOS_RAIZ) {
  let texto = '';
  try { texto = readFileSync(join(ROOT, f), 'utf8'); } catch { continue; }
  for (const m of texto.matchAll(ID_RE)) hallazgos.get(m[1])?.infraestructura.add(f);
}

let commit = 'sin-git';
try { commit = execSync('git rev-parse --short HEAD', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* fuera de git */ }

const filas: string[] = ['id,critico,dominio,aplicacion,infraestructura,web,tests,e2e,estado'];
const md: string[] = [
  `# Matriz de trazabilidad generada`, ``,
  `Commit: \`${commit}\` · Generada: ${new Date().toISOString()}`, ``,
  `| ID | Crít. | Dominio | Aplicación | Infra | Web | Tests | E2E | Estado |`,
  `|---|---|---|---|---|---|---|---|---|`,
];
const huecos: string[] = [];

for (const id of ids) {
  const h = hallazgos.get(id)!;
  const n = (c: Capa) => h[c].size;
  const codigo = n('dominio') + n('aplicacion') + n('infraestructura') + n('web');
  const pruebas = n('test') + n('e2e');
  const critico = CRITICOS.includes(id);
  const estado = diferidos.has(id) ? "DIFERIDO" : codigo === 0 ? 'SIN_CODIGO' : pruebas === 0 ? 'SIN_PRUEBA' : 'TRAZADO';
  if (estado !== 'TRAZADO' && estado !== 'DIFERIDO') huecos.push(`${id} → ${estado}${critico ? ' (CRÍTICO)' : ''}`);
  filas.push([id, critico, n('dominio'), n('aplicacion'), n('infraestructura'), n('web'), n('test'), n('e2e'), estado].join(','));
  md.push(`| ${id} | ${critico ? 'sí' : ''} | ${n('dominio')} | ${n('aplicacion')} | ${n('infraestructura')} | ${n('web')} | ${n('test')} | ${n('e2e')} | ${estado} |`);
}

md.push('', '## Detalle por requisito', '');
for (const id of ids) {
  const h = hallazgos.get(id)!;
  const todos = (Object.entries(h) as [Capa, Set<string>][]).flatMap(([c, s]) => [...s].map((f) => `- ${c}: \`${f}\``));
  if (todos.length) md.push(`### ${id}`, ...todos, '');
}
md.push('## Huecos de trazabilidad', '', ...(huecos.length ? huecos.map((x) => `- ${x}`) : ['Ninguno.']));

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'matriz.csv'), filas.join('\n'));
writeFileSync(join(OUT, 'matriz.md'), md.join('\n'));

console.log(`Matriz generada en reports/trace (commit ${commit}). Requisitos: ${ids.length}. Huecos: ${huecos.length}`);
huecos.forEach((x) => console.log('  ·', x));

const criticosSinPrueba = huecos.filter((x) => x.includes('CRÍTICO'));
if (criticosSinPrueba.length && process.argv.includes('--strict')) process.exit(1);
