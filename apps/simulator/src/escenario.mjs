/**
 * Escenario por defecto (coincide con prisma/seed.ts). Elemento de configuración CI-SIM-01:
 * cambiar parámetros de fallo cambia los datos de confiabilidad, por eso se versiona.
 *
 * mttfH / mttrMin: tiempos medios en HORAS / MINUTOS SIMULADOS.
 */
export const escenario = {
  semilla: 20261206,
  aceleracion: Number(process.env.ACELERACION ?? 60), // 1 s real = 60 s simulados
  embalses: [
    {
      codigo: 'EMB-RC',
      nivelM: 101.2,
      nivelMinM: 82,
      coronacionM: 112,
      areaEspejoKm2: 22,
      caudalBaseM3s: 180,
      respuestaM3sPorMmH: 85,
      eventosLluvia: [
        { inicioS: 2 * 3600, duracionH: 10, picoMmH: 18 },
        { inicioS: 30 * 3600, duracionH: 6, picoMmH: 28 },
      ],
      compuertas: [
        { codigo: 'RC-CA1', aperturaPct: 0, anchoM: 12, alturaMaxM: 8, cotaUmbralM: 100, coefDescarga: 0.61 },
        { codigo: 'RC-CA2', aperturaPct: 0, anchoM: 12, alturaMaxM: 8, cotaUmbralM: 100, coefDescarga: 0.61 },
        { codigo: 'RC-DF1', aperturaPct: 30, anchoM: 3, alturaMaxM: 4, cotaUmbralM: 84, coefDescarga: 0.61 },
      ],
      sensores: [
        { codigo: 'RC-NIV-01', tipo: 'NIVEL', ruido: 0.02, mttfH: 72, mttrMin: 45 },
        { codigo: 'RC-NIV-02', tipo: 'NIVEL', ruido: 0.03, mttfH: 48, mttrMin: 90 },
        { codigo: 'RC-QIN-01', tipo: 'CAUDAL', ruido: 6, mttfH: 60, mttrMin: 60 },
        { codigo: 'RC-PLU-01', tipo: 'PRECIPITACION', ruido: 0.2, mttfH: 120, mttrMin: 30 },
        { codigo: 'RC-PZM-01', tipo: 'PIEZOMETRO', ruido: 1.5, mttfH: 200, mttrMin: 120 },
      ],
    },
    {
      codigo: 'EMB-LJ',
      nivelM: 55.4,
      nivelMinM: 45,
      coronacionM: 64,
      areaEspejoKm2: 6.5,
      caudalBaseM3s: 45,
      respuestaM3sPorMmH: 22,
      eventosLluvia: [{ inicioS: 12 * 3600, duracionH: 8, picoMmH: 22 }],
      compuertas: [
        { codigo: 'LJ-CA1', aperturaPct: 0, anchoM: 8, alturaMaxM: 5, cotaUmbralM: 56, coefDescarga: 0.61 },
        { codigo: 'LJ-CA2', aperturaPct: 0, anchoM: 8, alturaMaxM: 5, cotaUmbralM: 56, coefDescarga: 0.61 },
      ],
      sensores: [
        { codigo: 'LJ-NIV-01', tipo: 'NIVEL', ruido: 0.02, mttfH: 90, mttrMin: 40 },
        // RNF-05: segundo sensor de nivel (redundancia). `flujoPropio`: su historial de fallos sale de un generador aparte para que
        // agregarlo no cambie los datos de los demás componentes de la campaña de 720 h (comparación antes y después limpia).
        { codigo: 'LJ-NIV-02', tipo: 'NIVEL', ruido: 0.03, mttfH: 90, mttrMin: 40, flujoPropio: true },
        { codigo: 'LJ-QIN-01', tipo: 'CAUDAL', ruido: 3, mttfH: 80, mttrMin: 50 },
        { codigo: 'LJ-PLU-01', tipo: 'PRECIPITACION', ruido: 0.2, mttfH: 150, mttrMin: 30 },
      ],
    },
  ],
  actuador: {
    retardoMinS: 2,
    retardoMaxS: 8,
    probSinAck: Number(process.env.PROB_SIN_ACK ?? 0.08), // pérdida del ACK → el watchdog debe actuar
    probDesvio: Number(process.env.PROB_DESVIO ?? 0.04), // la compuerta queda en otra posición
  },
};
