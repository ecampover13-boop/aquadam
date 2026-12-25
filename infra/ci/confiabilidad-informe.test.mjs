import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const RAIZ = join(import.meta.dirname, '..', '..');
const leer = (ruta) => readFileSync(join(RAIZ, ruta), 'utf8').replace(/\r\n/g, '\n');
const informe = leer('docs/03-confiabilidad/informe-confiabilidad.md');

describe('Informe de confiabilidad: cada cifra tiene su dato (RNF-05, RNF-13)', () => {
  it('[TC-1097][RNF-13] los archivos de datos que cita el informe existen', () => {
    const citados = [...informe.matchAll(/`((?:docs\/03-confiabilidad\/datos\/)?[a-z0-9-]+\.(?:csv|json|jsonl))`/g)].map((m) => m[1]);
    assert.ok(citados.length >= 4);
    for (const c of citados) {
      const ruta = c.includes('/') ? c : `docs/03-confiabilidad/datos/${c}`;
      assert.ok(existsSync(join(RAIZ, ruta)), ruta);
    }
  });

  it('[TC-1098][RNF-05] las cifras del informe coinciden con el JSON de resultados', () => {
    const j = JSON.parse(leer('docs/03-confiabilidad/datos/resultados-720h-semilla20261206.json'));
    assert.equal(j.parametros.horas, 720);
    const coma = (n, d) => n.toFixed(d).replace('.', ',');
    for (const c of j.componentes) {
      assert.ok(informe.includes(`| ${c.codigo} |`) && informe.includes(coma(c.mttfObsH, 1)) && informe.includes(coma(c.disponibilidadObs * 100, 3)), c.codigo);
    }
    const lj = j.replicas.find((r) => r.embalse === 'EMB-LJ');
    assert.ok(informe.includes(coma(lj.media * 100, 3)));
    assert.ok(informe.includes(String(j.actuador.manual.k)));
  });

  it('[TC-1099][RNF-05] el informe declara que los datos de sensores son simulados y que no hay datos de campo', () => {
    assert.match(informe, /\*\*Simulada\*\*/);
    assert.match(informe, /No hay datos de campo/);
  });
});
