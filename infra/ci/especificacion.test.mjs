import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const RAIZ = join(import.meta.dirname, '..', '..');
const leer = (ruta) => readFileSync(join(RAIZ, ruta), 'utf8').replace(/\r\n/g, '\n');
const espec = leer('docs/04-especificacion/especificacion-formal.md');

describe('Especificación formal consistente con el código y las pruebas (Fase 4)', () => {
  it('[TC-1101][RF-05] las constantes de la especificación son las de REGLAS_MANIOBRA', () => {
    const reglas = leer('apps/api/src/modules/gate-control/domain/model/reglas.ts');
    const v = (clave) => Number(reglas.match(new RegExp(`${clave}:\\s*(\\d+)`))[1]);
    assert.match(espec, new RegExp(`\\| \`LIM\` \\| ${v('LIMITE_APERTURA_SIN_EVACUACION_PCT')} \\|`));
    assert.match(espec, new RegExp(`\\| \`PASO\` \\| ${v('PASO_MAXIMO_PCT')} \\|`));
    assert.match(espec, new RegExp(`\\| \`VIG\` \\| ${v('VIGENCIA_SIMULACION_MIN')} min \\|`));
  });

  it('[TC-1102][RF-05] los estados y transiciones de la especificación son los de TRANSICIONES', () => {
    const fuente = leer('apps/api/src/modules/gate-control/domain/model/maniobra-estado.ts');
    const bloque = fuente.slice(fuente.indexOf('export const TRANSICIONES'), fuente.indexOf('};', fuente.indexOf('export const TRANSICIONES')));
    const estados = [...bloque.matchAll(/^\s+([A-Z_]+): \[/gm)].map((m) => m[1]);
    assert.equal(estados.length, 9);
    for (const e of estados) assert.ok(espec.includes(e), `la especificación no menciona ${e}`);
    for (const m of bloque.matchAll(/^\s+([A-Z_]+): \[([^\]]*)\]/gm)) {
      for (const destino of m[2].split(',').map((s) => s.trim().replaceAll("'", '')).filter(Boolean)) {
        assert.ok(espec.includes(destino), `${m[1]} → ${destino}`);
      }
    }
  });

  it('[TC-1103][RNF-11] todas las pruebas TC que cita la especificación existen en el repositorio', () => {
    const citados = [...new Set([...espec.matchAll(/TC-(\d+)/g)].map((m) => Number(m[1])))];
    const todos = execSync('git grep -hoE "TC-[0-9]+" -- apps packages infra tests', { cwd: RAIZ, encoding: 'utf8', maxBuffer: 1e8 });
    const existentes = new Set(todos.split('\n').map((s) => Number(s.slice(3))));
    const faltan = citados.filter((n) => !existentes.has(n));
    assert.deepEqual(faltan, []);
  });

  it('[TC-1104][RNF-11] cada invariante y restricción que usa la matriz está definida', () => {
    const definidos = new Set([...espec.matchAll(/^\| ((?:INV|RES)-\d+) \|/gm)].map((m) => m[1]));
    const usados = new Set([...espec.matchAll(/\b((?:INV|RES)-\d+)\b/g)].map((m) => m[1]));
    for (const u of usados) assert.ok(definidos.has(u), `${u} se usa y no está definido`);
    assert.ok(definidos.size >= 12);
  });
});
