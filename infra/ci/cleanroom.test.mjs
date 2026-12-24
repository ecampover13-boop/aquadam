import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const RAIZ = join(import.meta.dirname, '..', '..');
const leer = (ruta) => readFileSync(join(RAIZ, ruta), 'utf8').replace(/\r\n/g, '\n');
const datos = JSON.parse(leer('docs/06-cleanroom/datos/certificacion.json'));
const expediente = leer('docs/06-cleanroom/expediente-cleanroom.md');
/** 1308826 → "1 308 826" (como se escribe en el expediente). */
const miles = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

describe('Expediente Cleanroom de gate-control (Fase 3)', () => {
  it('[TC-1115][RF-06] los datos de certificación son los de una muestra grande, sin fallos y con cobertura completa', () => {
    assert.equal(datos.fallos, 0);
    assert.equal(datos.corridasConFallo, 0);
    assert.ok(datos.muestra.corridas >= 100_000);
    assert.ok(datos.muestra.operaciones >= 1_000_000);
    assert.equal(datos.cobertura.estadosVisitados.length, 9);
    assert.equal(datos.cobertura.transicionesCubiertas, datos.cobertura.transicionesPosibles);
    assert.ok(datos.certificacion.porCorrida.confianza95.confiabilidadMinima > 0.9999);
  });

  it('[TC-1116][RF-06] el motor detecta los 5 defectos inyectados', () => {
    assert.equal(datos.deteccionDeDefectos.length, 5);
    for (const d of datos.deteccionDeDefectos) {
      assert.ok(d.corridasHastaDetectar > 0, `no se detectó ${d.mutante}`);
      assert.ok(d.fallosEn2000Corridas > 0, d.mutante);
    }
  });

  it('[TC-1117][RF-06] las cifras del expediente son las de los datos guardados', () => {
    const c = datos.certificacion;
    for (const texto of [
      miles(datos.muestra.corridas), miles(datos.muestra.operaciones), miles(datos.muestra.aceptadas), miles(datos.muestra.rechazadas),
      miles(c.operacionesEntreFallosMinimas95), `${datos.semilla}`,
      c.porCorrida.confianza95.confiabilidadMinima.toFixed(5).slice(0, 7),
      c.porOperacion.confianza95.confiabilidadMinima.toFixed(7),
    ]) assert.ok(expediente.includes(texto), `el expediente no contiene «${texto}»`);
    for (const d of datos.deteccionDeDefectos) {
      const fila = expediente.split('\n').find((l) => l.includes(`\`${d.mutante}\``) && l.includes('| ' + d.corridasHastaDetectar + ' |'));
      assert.ok(fila, `falta la fila de ${d.mutante}`);
      assert.ok(fila.includes(`| ${d.fallosEn2000Corridas} |`), `fallos de ${d.mutante}`);
    }
  });

  it('[TC-1118][RF-06] los casos de prueba y las funciones que cita el expediente existen', () => {
    const pruebas = leer('apps/api/src/modules/gate-control/__tests__/domain/uso-estadistico.test.ts');
    const codigo = leer('apps/api/src/modules/gate-control/domain/model/maniobra.ts');
    for (const tc of new Set(expediente.match(/TC-\d{4}/g))) {
      const existe = [pruebas, leer('infra/ci/modelo-formal.test.mjs'), leer('infra/ci/especificacion.test.mjs'), leer('apps/api/src/modules/gate-control/__tests__/domain/maniobra.test.ts'), leer('apps/api/src/modules/hydrology/__tests__/application/open-meteo.test.ts')].some((t) => t.includes(`[${tc}]`));
      assert.ok(existe, `${tc} no existe`);
    }
    for (const fn of ['registrarSimulacion', 'autorizar', 'iniciarEjecucion', 'confirmarEjecucion', 'marcarRequiereManual', 'sinAckDesdeHace', 'confirmarManual']) {
      assert.ok(codigo.includes(fn), fn);
    }
  });
});
