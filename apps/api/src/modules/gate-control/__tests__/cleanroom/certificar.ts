/**
 * Certificación Cleanroom de gate-control: ejecuta la muestra grande de usos aleatorios y guarda los datos en
 * docs/06-cleanroom/datos/certificacion.json. Uso: pnpm cleanroom:certificar
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { confiabilidadCertificada, cotaSuperiorFallo, ejecutarUsoEstadistico, type Mutante } from './motor';

const RAIZ = resolve(process.cwd(), '..', '..');
const SEMILLA = 20261224;
const CORRIDAS = 100_000;

const inicio = Date.now();
const r = ejecutarUsoEstadistico({ semilla: SEMILLA, corridas: CORRIDAS });
const segundos = (Date.now() - inicio) / 1000;

const cota = (f: number, n: number, c: number) => cotaSuperiorFallo(f, n, c);
const mutantes: Mutante[] = ['vigencia-inclusiva', 'paso-cero', 'limite-inclusivo', 'sin-segregacion', 'ack-sin-comparar'];
const deteccion = mutantes.map((m) => {
  let hasta = 0;
  // Corridas necesarias hasta ver el primer fallo (se repite con muestras crecientes, misma semilla).
  for (const n of [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000]) {
    const x = ejecutarUsoEstadistico({ semilla: SEMILLA, corridas: n, mutante: m });
    if (x.fallos > 0) { hasta = n; break; }
  }
  const total = ejecutarUsoEstadistico({ semilla: SEMILLA, corridas: 2000, mutante: m });
  return { mutante: m, corridasHastaDetectar: hasta || null, fallosEn2000Corridas: total.fallos };
});

const datos = {
  generadoPor: 'pnpm cleanroom:certificar',
  semilla: SEMILLA,
  segundos: Math.round(segundos * 10) / 10,
  muestra: { corridas: r.corridas, operaciones: r.operaciones, aceptadas: r.aceptadas, rechazadas: r.rechazadas, porOperacion: r.porOperacion },
  cobertura: { estadosVisitados: r.estadosVisitados, transicionesCubiertas: r.transicionesCubiertas.filter((t) => !t.startsWith('NINGUNA>')).length, transicionesPosibles: r.transicionesPosibles },
  fallos: r.fallos,
  corridasConFallo: r.corridasConFallo,
  primerosFallos: r.primerosFallos,
  certificacion: {
    porOperacion: {
      confianza95: { confiabilidadMinima: confiabilidadCertificada(r.fallos, r.operaciones, 0.95), fallosMaximosPorMillon: cota(r.fallos, r.operaciones, 0.95) * 1e6 },
      confianza99: { confiabilidadMinima: confiabilidadCertificada(r.fallos, r.operaciones, 0.99), fallosMaximosPorMillon: cota(r.fallos, r.operaciones, 0.99) * 1e6 },
    },
    porCorrida: {
      confianza95: { confiabilidadMinima: confiabilidadCertificada(r.corridasConFallo, r.corridas, 0.95) },
      confianza99: { confiabilidadMinima: confiabilidadCertificada(r.corridasConFallo, r.corridas, 0.99) },
    },
    operacionesEntreFallosMinimas95: r.operaciones > 0 ? Math.floor(1 / cota(r.fallos, r.operaciones, 0.95)) : null,
  },
  deteccionDeDefectos: deteccion,
};

const dir = join(RAIZ, 'docs', '06-cleanroom', 'datos');
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'certificacion.json'), JSON.stringify(datos, null, 2) + '\n');
console.log(`Muestra: ${r.corridas} corridas, ${r.operaciones} operaciones (${r.aceptadas} aceptadas, ${r.rechazadas} rechazadas) en ${segundos.toFixed(1)} s`);
console.log(`Fallos: ${r.fallos} · estados visitados ${r.estadosVisitados.length}/9 · transiciones ${datos.cobertura.transicionesCubiertas}/${r.transicionesPosibles}`);
console.log(`Confiabilidad por operación ≥ ${datos.certificacion.porOperacion.confianza95.confiabilidadMinima.toFixed(7)} (95 %)`);
console.log('Detección:', deteccion.map((d) => `${d.mutante}=${d.corridasHastaDetectar}`).join(' · '));
process.exitCode = r.fallos === 0 ? 0 : 1;
