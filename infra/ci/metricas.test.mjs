import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CATALOGO, aCsv, calcular, comparar, estadoDe, hallazgosDeLaEspecificacion } from '../../scripts/metricas.mjs';

const RAIZ = join(import.meta.dirname, '..', '..');
const leer = (r) => readFileSync(join(RAIZ, r), 'utf8').replace(/\r\n/g, '\n');
const doc = leer('docs/09-metricas/catalogo-metricas.md');
const resultado = JSON.parse(leer('docs/09-metricas/resultados/metricas-pre-lb1.json')).metricas;

describe('Métricas del producto (fase 9)', () => {
  it('[TC-1128][RNF-11] el catálogo documentado y el ejecutable coinciden en identificador, umbral y unidad', () => {
    const filas = doc.split('\n').filter((l) => /^\| M-\d\d \|/.test(l));
    const secc2 = filas.slice(0, CATALOGO.length);
    assert.equal(secc2.length, CATALOGO.length);
    for (const m of CATALOGO) {
      const fila = secc2.find((l) => l.startsWith(`| ${m.id} |`));
      assert.ok(fila, `${m.id} no está en el catálogo documentado`);
      const umbral = String(m.umbral).replace('.', '\\.');
      assert.match(fila, new RegExp(`\\| (?:${m.sentido === 'max' ? '≥' : '≤'} )?${umbral}(?: [^|]*)? \\|`), `${m.id}: umbral`);
      assert.ok(fila.includes(`| ${m.unidad} |`), `${m.id}: unidad ${m.unidad}`);
    }
  });

  it('[TC-1129][RNF-11] cada métrica tiene pregunta, fuente, decisión y naturaleza; las simuladas y reales se declaran', () => {
    for (const m of CATALOGO) assert.ok(['real', 'simulada', 'derivada del repositorio'].includes(m.naturaleza), m.id);
    for (const l of doc.split('\n').filter((x) => /^\| M-\d\d \|/.test(x)).slice(0, CATALOGO.length)) {
      const celdas = l.split('|').slice(1, -1).map((c) => c.trim());
      assert.equal(celdas.length, 8, l.slice(0, 20));
      assert.ok(celdas.every((c) => c.length > 0), `celda vacía en ${celdas[0]}`);
    }
    assert.match(doc, /Sin datos/);
    assert.match(doc, /no se rellenan con una estimación/);
  });

  it('[TC-1130][RNF-11] el cálculo de las métricas es correcto con datos de ejemplo', () => {
    assert.equal(estadoDe({ sentido: 'max', umbral: 85 }, 85), 'Cumple');
    assert.equal(estadoDe({ sentido: 'max', umbral: 85 }, 84.9), 'No cumple');
    assert.equal(estadoDe({ sentido: 'min', umbral: 10 }, 10), 'Cumple');
    assert.equal(estadoDe({ sentido: 'min', umbral: 10 }, null), 'Sin datos');
    const f = {
      campana: { componentes: [{ codigo: 'A', mttfObsH: 50, mttrObsMin: 30 }, { codigo: 'B', mttfObsH: 40, mttrObsMin: 70 }], actuador: { ordenes: 100, manual: { tasa: 0.2, ic95: [0.1, 0.3] } }, replicas: [{ embalse: 'X', replicas: 3, media: 0.999, min: 0.99 }, { embalse: 'Y', replicas: 3, media: 0.9, min: 0.8 }] },
      recuperacion: { api: [{ recuperado: true, caidoMs: 1000 }, { recuperado: false, caidoMs: 99999 }], bd: [{ recuperado: true, caidoMs: 4000 }] },
      trazabilidad: [{ id: 'R1', critico: true, estado: 'TRAZADO' }, { id: 'R2', critico: true, estado: 'HUECO' }, { id: 'R3', critico: false, estado: 'DIFERIDO' }],
      violacionesArquitectura: 2,
      cobertura: { lineas: 90, ramas: 80, funciones: 95 },
      certificacion: { deteccionDeDefectos: [{ fallosEn2000Corridas: 5 }, { fallosEn2000Corridas: 0 }], certificacion: { porCorrida: { confianza95: { confiabilidadMinima: 0.99 } } }, muestra: { corridas: 10, operaciones: 20 }, fallos: 0 },
      formal: [{ nombre: 'mutante-a', resultado: 'violacion', cumple: true, distintos: 5 }, { nombre: 'seg', resultado: 'ok', cumple: false, distintos: 9 }],
      hallazgos: [{ id: 'H-01', estado: '**Corregido**' }, { id: 'H-02', estado: '**Pendiente: decisión**' }],
      manuales: { 'M-01': { valor: null, nota: 'n' }, 'M-06': { valor: null, nota: 'n' }, 'M-15': { valor: 400, nota: 'n' } },
    };
    const r = Object.fromEntries(calcular(f).map((x) => [x.id, x]));
    assert.equal(r['M-02'].valor, 40);
    assert.equal(r['M-03'].valor, 20);
    assert.equal(r['M-04'].valor, 70);
    assert.equal(r['M-05'].valor, 90);
    assert.equal(r['M-09'].valor, 4);
    assert.equal(r['M-07'].valor, 50);
    assert.equal(r['M-08'].valor, 2);
    assert.equal(r['M-10'].valor, 80);
    assert.equal(r['M-11'].valor, (2 / 3) * 100 > 66 ? +((2 / 3) * 100).toFixed(3) : 0);
    assert.equal(r['M-13'].valor, 50);
    assert.equal(r['M-14'].valor, 1);
    assert.equal(r['M-01'].estado, 'Sin datos');
    assert.equal(r['M-15'].estado, 'No cumple');
    assert.deepEqual(hallazgosDeLaEspecificacion('| H-09 | x | y | z | **Pendiente: decisión** |').map((h) => h.id), ['H-09']);
  });

  it('[TC-1131][RNF-11] los resultados guardados tienen las 15 métricas y coinciden con los datos de origen y con el documento', () => {
    assert.equal(resultado.length, 15);
    const por = Object.fromEntries(resultado.map((m) => [m.id, m]));
    for (const m of CATALOGO) assert.equal(por[m.id].estado, estadoDe(m, por[m.id].valor), m.id);
    const campana = JSON.parse(leer('docs/03-confiabilidad/datos/resultados-720h-semilla20261206.json'));
    assert.ok(Math.abs(por['M-03'].valor - campana.actuador.manual.tasa * 100) < 0.01);
    const cert = JSON.parse(leer('docs/06-cleanroom/datos/certificacion.json'));
    assert.ok(Math.abs(por['M-12'].valor - cert.certificacion.porCorrida.confianza95.confiabilidadMinima) < 1e-6);
    const manual = JSON.parse(leer('docs/09-metricas/datos/medidas-manuales.json'));
    // La línea base (pre-lb1) conserva la medición vieja; la vigente está en el resultado más reciente (post-rnf-06).
    assert.equal(por['M-15'].valor, 481);
    const vigente = Object.fromEntries(JSON.parse(leer('docs/09-metricas/resultados/metricas-post-rnf-06.json')).metricas.map((m) => [m.id, m]));
    assert.equal(vigente['M-15'].valor, manual['M-15'].valor);
    assert.ok(leer(manual['M-15'].fuente.split(',')[0]).includes('307'), 'la fuente de M-15 ya no contiene la medición citada');
    const n = (e) => resultado.filter((m) => m.estado === e).length;
    assert.ok(doc.includes(`Balance: ${n('Cumple')} cumplen, ${n('No cumple')} no cumplen, ${n('Sin datos')} sin datos`), 'el balance del documento no coincide');
    for (const m of resultado.filter((x) => x.estado === 'No cumple')) assert.ok(new RegExp(`\\| ${m.id} \\|[^\\n]*\\*\\*No cumple\\*\\*`).test(doc), `${m.id} debe figurar como No cumple en el documento`);
    assert.ok(aCsv(resultado).split('\n').length >= 16);
  });

  it('[TC-1132][RNF-11] la comparación antes y después detecta la degradación de una métrica protegida', () => {
    const antes = [{ id: 'M-01', valor: 99.9 }, { id: 'M-03', valor: 8 }, { id: 'M-07', valor: 100 }, { id: 'M-15', valor: 300 }];
    const bien = comparar(antes, [{ id: 'M-01', valor: 99.85 }, { id: 'M-03', valor: 8.5 }, { id: 'M-07', valor: 100 }, { id: 'M-15', valor: 200 }]);
    assert.ok(bien.every((f) => f.veredicto !== 'DEGRADA'));
    assert.equal(bien.find((f) => f.id === 'M-15').veredicto, 'Mejora');
    const mal = comparar(antes, [{ id: 'M-01', valor: 99.5 }, { id: 'M-03', valor: 12 }, { id: 'M-07', valor: 90 }, { id: 'M-15', valor: 300 }]);
    assert.deepEqual(mal.filter((f) => f.noDegradar && f.veredicto === 'DEGRADA').map((f) => f.id), ['M-01', 'M-03', 'M-07']);
    assert.match(comparar([{ id: 'M-06', valor: null }], [{ id: 'M-06', valor: 40 }]).find((f) => f.id === 'M-06').veredicto, /No comparable/);
  });
});
