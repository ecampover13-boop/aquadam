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

// ── Segunda campaña: el mismo agregado con las emergencias de REQ-C02 (apertura hasta 80 %, emergencia vigente o caducada) ──
const SEMILLA_C02 = 20261226;
const inicioC02 = Date.now();
const e = ejecutarUsoEstadistico({ semilla: SEMILLA_C02, corridas: CORRIDAS, conEmergencias: true });
const segundosC02 = (Date.now() - inicioC02) / 1000;
const mutantesC02: Mutante[] = ['sin-tope-emergencia', 'sin-vigencia-emergencia'];
const deteccionC02 = mutantesC02.map((m) => {
  let hasta = 0;
  for (const n of [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000]) {
    const x = ejecutarUsoEstadistico({ semilla: SEMILLA_C02, corridas: n, conEmergencias: true, mutante: m });
    if (x.fallos > 0) { hasta = n; break; }
  }
  const total = ejecutarUsoEstadistico({ semilla: SEMILLA_C02, corridas: 2000, conEmergencias: true, mutante: m });
  return { mutante: m, corridasHastaDetectar: hasta || null, fallosEn2000Corridas: total.fallos };
});
const datosC02 = {
  generadoPor: 'pnpm cleanroom:certificar',
  alcance: 'Agregado Maniobra con las emergencias de REQ-C02 (declaradas o caducadas, tope de 80 %, paso de emergencia de 80 puntos). No incluye la MFA, la base de datos ni el actuador.',
  semilla: SEMILLA_C02,
  segundos: Math.round(segundosC02 * 10) / 10,
  muestra: { corridas: e.corridas, operaciones: e.operaciones, aceptadas: e.aceptadas, rechazadas: e.rechazadas, porOperacion: e.porOperacion },
  cobertura: { estadosVisitados: e.estadosVisitados, transicionesCubiertas: e.transicionesCubiertas.filter((t) => !t.startsWith('NINGUNA>')).length, transicionesPosibles: e.transicionesPosibles },
  fallos: e.fallos,
  corridasConFallo: e.corridasConFallo,
  primerosFallos: e.primerosFallos,
  certificacion: {
    porOperacion: {
      confianza95: { confiabilidadMinima: confiabilidadCertificada(e.fallos, e.operaciones, 0.95), fallosMaximosPorMillon: cota(e.fallos, e.operaciones, 0.95) * 1e6 },
      confianza99: { confiabilidadMinima: confiabilidadCertificada(e.fallos, e.operaciones, 0.99), fallosMaximosPorMillon: cota(e.fallos, e.operaciones, 0.99) * 1e6 },
    },
    porCorrida: {
      confianza95: { confiabilidadMinima: confiabilidadCertificada(e.corridasConFallo, e.corridas, 0.95) },
      confianza99: { confiabilidadMinima: confiabilidadCertificada(e.corridasConFallo, e.corridas, 0.99) },
    },
  },
  deteccionDeDefectos: deteccionC02,
};
writeFileSync(join(dir, 'certificacion-c02.json'), JSON.stringify(datosC02, null, 2) + '\n');
console.log(`REQ-C02: ${e.corridas} corridas, ${e.operaciones} operaciones, fallos ${e.fallos}, confiabilidad por corrida ≥ ${datosC02.certificacion.porCorrida.confianza95.confiabilidadMinima.toFixed(7)} (95 %)`);
console.log('Detección REQ-C02:', deteccionC02.map((d) => `${d.mutante}=${d.corridasHastaDetectar}`).join(' · '));
process.exitCode = r.fallos === 0 && e.fallos === 0 ? 0 : 1;
