import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DECLARADOS, DERIVA, FORMALIZADOS, aCsv, aMarkdown, construir, contradiccionesDe, huecosDe, recoger } from '../../scripts/matriz-maestra.mjs';
import { CATALOGO } from '../../scripts/metricas.mjs';

const RAIZ = join(import.meta.dirname, '..', '..');
const leer = (r) => readFileSync(join(RAIZ, r), 'utf8').replace(/\r\n/g, '\n');
const datos = recoger();
const matriz = construir(datos);
const ids = new Set(datos.requisitos.map((r) => r.id));
const resMetricas = JSON.parse(leer('docs/09-metricas/resultados/metricas-pre-lb1.json')).metricas;

describe('Matriz maestra de evidencia (fase 10)', () => {
  it('[TC-1133][RNF-11] el catálogo entrega los 45 requisitos (44 más el cambio de emergencia RFC-001) y los críticos del generador de trazabilidad', () => {
    assert.equal(datos.requisitos.length, 45);
    assert.equal(datos.criticos.length, 10);
    for (const c of [...datos.criticos, ...FORMALIZADOS, ...Object.keys(DERIVA), ...Object.values(DERIVA).flat()]) assert.ok(ids.has(c), `${c} no está en el catálogo`);
    for (const d of DECLARADOS) assert.ok(ids.has(d.req), d.req);
    for (const m of CATALOGO) for (const r of m.requisitos) assert.ok(ids.has(r), `${m.id} cita ${r}, que no existe`);
  });

  it('[TC-1134][RNF-11] cada riesgo declara los requisitos que relaciona y todos existen', () => {
    assert.ok(datos.riesgos.length >= 20);
    for (const k of datos.riesgos) {
      assert.ok(k.requisitos.length > 0, `${k.id} sin requisitos relacionados`);
      for (const r of k.requisitos) assert.ok(ids.has(r), `${k.id} relaciona ${r}, que no existe`);
    }
  });

  it('[TC-1135][RNF-11] los 10 requisitos críticos y REQ-C01 tienen prueba, riesgo, versión y evidencia; no quedan huecos sin declarar ni contradicciones', () => {
    for (const id of [...datos.criticos, 'REQ-C01']) {
      const f = matriz.filas.find((x) => x.id === id);
      assert.ok(f.pruebas.propios.length + f.pruebas.deHijos.length > 0, `${id} sin prueba`);
      assert.ok(f.riesgos.propios.length + f.riesgos.deHijos.length > 0, `${id} sin riesgo`);
      assert.ok(f.version, `${id} sin versión`);
      assert.ok(f.evidencia.length > 0, `${id} sin evidencia`);
    }
    assert.deepEqual(matriz.huecos.filter((h) => !h.declarado), []);
    assert.deepEqual(matriz.contradicciones.inconsistencias, []);
    for (const id of FORMALIZADOS) assert.ok(matriz.filas.find((x) => x.id === id).configuracion.includes('CI-ESP-01'), id);
    const c02 = matriz.filas.find((x) => x.id === 'REQ-C02');
    assert.equal(c02.diferido, false, 'REQ-C02 ya está implementado');
    assert.ok(c02.pruebas.propios.length >= 14, 'pruebas del producto de REQ-C02');
    assert.ok(c02.riesgos.propios.includes('R-19'));
    assert.notEqual(matriz.filas.find((x) => x.id === 'RFC-001')?.diferido, true, 'RFC-001 ya está implementado');
  });

  it('[TC-1136][RNF-11] el detector de huecos y de contradicciones funciona con datos de ejemplo', () => {
    const vacia = { id: 'RN-99', critico: true, diferido: false, riesgos: { propios: [], deHijos: [] }, controles: [], especificacion: null, modelo: [], pruebas: { propios: [], deHijos: [] }, configuracion: ['CI-REQ-01'], version: null, metricas: [], metricasHijos: [], evidencia: [] };
    const h = huecosDe([vacia]);
    assert.deepEqual(h.map((x) => x.col).sort(), ['Configuración', 'Control', 'Evidencia', 'Especificación', 'Modelo', 'Métrica', 'Prueba', 'Riesgo', 'Versión'].sort());
    assert.ok(h.every((x) => !x.declarado));
    assert.deepEqual(huecosDe([{ ...vacia, critico: false }]), [], 'un requisito no crítico no se exige');
    assert.deepEqual(huecosDe([{ ...vacia, diferido: true }]), [], 'un requisito diferido no se exige');
    const c = contradiccionesDe([{ ...vacia, id: 'RF-98', critico: false }, { ...vacia, id: 'RF-97', diferido: true, pruebas: { propios: ['TC-1'], deHijos: [] } }], { archivosPorReq: {}, especificacion: { 'RN-90': {} }, modelo: {}, riesgos: [{ id: 'R-90', implementado: 'Sí', evidencia: 'nada' }] });
    assert.deepEqual(c.inconsistencias.map((x) => x.req).sort(), ['R-90', 'RF-98', 'RN-90']);
    const c2 = contradiccionesDe([{ ...vacia, id: 'RF-97', diferido: true, pruebas: { propios: ['TC-1'], deHijos: [] } }], { archivosPorReq: { 'RF-97': new Set(['apps/api/x.test.ts']) }, especificacion: {}, modelo: {}, riesgos: [] });
    assert.deepEqual(c2.inconsistencias.map((x) => x.req), ['RF-97'], 'diferido con pruebas del producto');
  });

  it('[TC-1137][RNF-11] la matriz guardada es exactamente la que se genera hoy (no está desactualizada) y tiene las 10 columnas', () => {
    assert.equal(leer('docs/10-matriz/matriz-maestra.md'), aMarkdown(matriz, resMetricas));
    assert.equal(leer('docs/10-matriz/matriz-maestra.csv'), aCsv(matriz, resMetricas));
    const enc = leer('docs/10-matriz/matriz-maestra.md').split('\n').find((l) => l.startsWith('| Requisito |'));
    assert.equal(enc, '| Requisito | Riesgo | Control | Especificación | Modelo | Prueba | Configuración | Versión | Métrica | Evidencia |');
    assert.equal(leer('docs/10-matriz/matriz-maestra.md').split('\n').filter((l) => /^\| \*\*[A-Z]/.test(l)).length, 45);
  });
});
