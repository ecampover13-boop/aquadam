import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { ESTADOS, asignar, auditar, buscarCiclo, leerInventario, patron } from '../../scripts/scm.mjs';

const RAIZ = join(import.meta.dirname, '..', '..');
const leer = (r) => readFileSync(join(RAIZ, r), 'utf8').replace(/\r\n/g, '\n');
const git = (...a) => spawnSync('git', a, { cwd: RAIZ, encoding: 'utf8' });
const inventario = leerInventario();

describe('Gestión de configuración (fases 6 y 7)', () => {
  it('[TC-1119][RNF-11] las ubicaciones del inventario se interpretan bien y el primer elemento de la tabla gana', () => {
    assert.ok(patron('apps/api/src/**/__tests__/').test('apps/api/src/modules/gate-control/__tests__/domain/x.test.ts'));
    assert.ok(patron('apps/api/src/**/__tests__/').test('apps/api/src/__tests__/x.ts'));
    assert.ok(!patron('apps/api/src/**/__tests__/').test('apps/api/src/modules/x.ts'));
    assert.ok(patron('apps/api/*.json').test('apps/api/tsconfig.json'));
    assert.ok(!patron('apps/api/*.json').test('apps/api/src/a.json'));
    assert.ok(patron('docs/').test('docs/a/b.md'));
    const inv = [
      { id: 'CI-TST-05', ubicaciones: ['a/**/t/'] },
      { id: 'CI-COD-01', ubicaciones: ['a/'] },
    ];
    const { porCI, sinElemento } = asignar(['a/m/t/x.ts', 'a/m/y.ts', 'b/z.ts'], inv);
    assert.deepEqual(porCI.get('CI-TST-05'), ['a/m/t/x.ts']);
    assert.deepEqual(porCI.get('CI-COD-01'), ['a/m/y.ts']);
    assert.deepEqual(sinElemento, ['b/z.ts']);
  });

  it('[TC-1120][RNF-11] la auditoría de configuración del repositorio no tiene hallazgos', () => {
    const r = auditar();
    assert.deepEqual(r.hallazgos, []);
    assert.equal(r.elementos, inventario.length);
    assert.ok(r.archivos > 400);
  });

  it('[TC-1121][RNF-11] la auditoría detecta ciclos de dependencias y dependencias a elementos inexistentes', () => {
    assert.deepEqual(buscarCiclo([{ id: 'A', depende: ['B'] }, { id: 'B', depende: ['C'] }, { id: 'C', depende: ['A'] }]), ['A', 'B', 'C', 'A']);
    assert.equal(buscarCiclo([{ id: 'A', depende: ['B'] }, { id: 'B', depende: [] }]), null);
    const ids = new Set(inventario.map((c) => c.id));
    for (const ci of inventario) for (const d of ci.depende) assert.ok(ids.has(d), `${ci.id} depende de ${d}`);
    assert.equal(buscarCiclo(inventario), null);
  });

  it('[TC-1122][RNF-11] los manifiestos de las líneas base creadas corresponden a tags que no se movieron', () => {
    for (const tag of ['v0.1.0', 'v0.2.0']) {
      const m = JSON.parse(leer(`docs/07-scm/lineas-base/${tag}.manifiesto.json`));
      const commit = git('rev-parse', `${tag}^{commit}`).stdout.trim();
      assert.equal(m.commit, commit, `el tag ${tag} ya no apunta al commit del manifiesto`);
      assert.equal(m.ref, tag);
      const global = createHash('sha256').update(Object.entries(m.elementos).map(([k, v]) => `${k} ${v.sha256}`).join('\n')).digest('hex');
      assert.equal(m.sha256Global, global, 'la huella global no coincide con las de los elementos');
      assert.ok(Object.keys(m.elementos).length >= 30);
    }
    const a = JSON.parse(leer('docs/07-scm/lineas-base/v0.1.0.manifiesto.json'));
    const b = JSON.parse(leer('docs/07-scm/lineas-base/v0.2.0.manifiesto.json'));
    assert.notEqual(a.sha256Global, b.sha256Global);
    assert.equal(b.elementos['CI-COD-01'].sha256, a.elementos['CI-COD-01'].sha256, 'el módulo gate-control no cambió entre v0.1.0 y v0.2.0');
    assert.notEqual(b.elementos['CI-COD-06'].sha256, null, 'la app móvil aparece en v0.2.0');
    assert.equal(a.elementos['CI-COD-06'].sha256, null, 'la app móvil no existía en v0.1.0');
  });

  it('[TC-1123][RNF-11] el registro de cambios cita elementos y commits que existen, con identificadores únicos', () => {
    const registro = leer('docs/07-scm/registro-cambios.md');
    const ids = new Set(inventario.map((c) => c.id));
    for (const id of new Set(registro.match(/CI-[A-Z]+-\d{2}/g))) assert.ok(ids.has(id), `${id} no está en el inventario`);
    const sc = registro.match(/^\| SC-\d{3} /gm);
    assert.equal(new Set(sc).size, sc.length, 'SC repetido');
    for (const h of new Set(registro.match(/`[0-9a-f]{7}`/g)?.map((x) => x.slice(1, -1)))) {
      assert.equal(git('cat-file', '-e', `${h}^{commit}`).status, 0, `el commit ${h} no existe`);
    }
    assert.ok(sc.length >= 14);
  });

  it('[TC-1124][RNF-11] el plan, el inventario y los estados son coherentes entre sí', () => {
    const plan = leer('docs/07-scm/plan-gestion-configuracion.md');
    assert.ok(plan.includes(`(${inventario.length} elementos)`), 'el plan debe citar la cantidad real de elementos');
    for (const e of ESTADOS) assert.ok(plan.includes(e), e);
    const inv = leer('docs/07-scm/inventario-ci.md');
    for (const fila of inv.split('\n').filter((l) => /^\| LB-/.test(l) && l.includes('**Creada**'))) {
      const tag = fila.match(/`(v\d+\.\d+\.\d+)`/)[1];
      assert.equal(git('rev-parse', '--verify', `refs/tags/${tag}`).status, 0, `la línea base creada ${tag} no tiene tag`);
    }
    for (const t of ['rfc.md', 'defecto.md', 'requisito.md']) assert.ok(readFileSync(join(RAIZ, '.github/ISSUE_TEMPLATE', t)));
  });
});

describe('Escenario de integración controlada (fase 7)', () => {
  const estructura = (t) => {
    assert.match(t, /CONFLICT \(content\)/, 'debe haber un conflicto real de Git');
    assert.match(t, /^UU /m, 'el archivo debe quedar sin fusionar');
    assert.match(t, /RECHAZADA: el archivo contiene marcas de conflicto/, 'la compuerta debe detener el conflicto');
    assert.match(t, /\[compuerta de calidad · resolución\] APROBADA/);
    assert.match(t, /\[compuerta de calidad · develop integrada\] APROBADA/);
    assert.match(t, /git log --graph/);
    assert.match(t, /git revert --no-edit -m 1/);
    assert.match(t, /parámetro de emergencia presente = false; frontera estricta presente = true; RN-02, RN-04 y RN-05 sin cambios = true/);
    assert.match(t, /^RESULTADO: conflicto detectado/m);
  };

  it('[TC-1125][RNF-11] la transcripción guardada muestra conflicto, compuerta, resolución, historial y marcha atrás', () => {
    estructura(leer('docs/07-scm/evidencias/escenario-integracion.txt'));
  });

  it('[TC-1126][RNF-11] el escenario se puede repetir y no toca el repositorio del proyecto', () => {
    const antes = git('rev-parse', 'HEAD').stdout + git('branch', '--list').stdout + git('status', '--porcelain').stdout;
    const r = spawnSync('node', ['scripts/escenario-integracion.mjs'], { cwd: RAIZ, encoding: 'utf8', timeout: 120_000 });
    assert.equal(r.status, 0, r.stderr);
    estructura(r.stdout);
    const despues = git('rev-parse', 'HEAD').stdout + git('branch', '--list').stdout + git('status', '--porcelain').stdout;
    assert.equal(despues, antes, 'el escenario modificó el repositorio del proyecto');
  });

  it('[TC-1127][RNF-11] el documento del escenario declara que es temporal, reproducible y no es historia real', () => {
    const d = leer('docs/07-scm/escenario-integracion.md');
    for (const frase of ['repositorio **temporal**', '**No toca**', 'ilustrativa', 'no está implementada', 'pnpm scm:escenario']) assert.ok(d.includes(frase), frase);
  });
});
