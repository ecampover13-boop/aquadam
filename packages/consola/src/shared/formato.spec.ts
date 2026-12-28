import { haceCuanto } from './formato';

describe('formato de tiempos', () => {
  const AHORA = new Date('2026-12-28T15:00:00Z').getTime();

  it('[TC-1252][RF-11][RNF-03] «hace N s» nunca es negativo aunque el reloj del dispositivo vaya atrasado respecto al servidor', () => {
    const dosSegundosAdelante = new Date(AHORA + 2000).toISOString();
    expect(haceCuanto(dosSegundosAdelante, AHORA)).toBe('hace 0 s');
    expect(haceCuanto(new Date(AHORA - 5000).toISOString(), AHORA)).toBe('hace 5 s');
    expect(haceCuanto(null, AHORA)).toBe('sin datos');
  });
});
