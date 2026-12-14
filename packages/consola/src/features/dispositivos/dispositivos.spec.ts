import { CONFIG_DISPOSITIVO_DEFECTO } from '@aquadam/contracts';
import { generarSketch, guiaCableado } from './firmware-esp32';
import { conexionDe } from './dispositivos.page';

const AHORA = new Date('2026-12-14T12:00:00Z').getTime();
const base = { estado: 'ACTIVO' as const, configuracion: { ...CONFIG_DISPOSITIVO_DEFECTO } };

describe('dispositivos de campo', () => {
  it('[TC-1026][RF-15] el estado de conexión: nunca, en línea, en pausa, sin señal (3 ciclos) y revocado', () => {
    expect(conexionDe({ ...base, ultimaSenal: null }, AHORA)).toBe('NUNCA');
    expect(conexionDe({ ...base, ultimaSenal: new Date(AHORA - 40_000).toISOString() }, AHORA)).toBe('EN_LINEA');
    expect(conexionDe({ ...base, ultimaSenal: new Date(AHORA - 100_000).toISOString() }, AHORA)).toBe('SIN_SENAL'); // 30 s × 3 = 90 s, mínimo 60 s
    expect(conexionDe({ ...base, configuracion: { ...base.configuracion, intervaloS: 300 }, ultimaSenal: new Date(AHORA - 600_000).toISOString() }, AHORA)).toBe('EN_LINEA');
    expect(conexionDe({ ...base, configuracion: { ...base.configuracion, enPausa: true }, ultimaSenal: new Date(AHORA - 10_000).toISOString() }, AHORA)).toBe('EN_PAUSA');
    expect(conexionDe({ ...base, estado: 'REVOCADO', ultimaSenal: new Date(AHORA).toISOString() }, AHORA)).toBe('REVOCADO');
  });

  it('[TC-1027][RF-15] el programa del ESP32 sale ya configurado: código, clave, servidor, WiFi y solo los canales del equipo', () => {
    const clave = 'a'.repeat(64);
    const s = generarSketch({
      servidor: 'https://demo.example.com/', codigo: 'ESP32-RC-01', clave, wifi: 'Mi "Red"', wifiClave: 'p\\w',
      canales: [{ codigo: 'RC-NIV', tipo: 'NIVEL' }, { codigo: 'RC-LLU', tipo: 'PRECIPITACION' }],
    });
    expect(s).toContain('#define DISPOSITIVO_ID "ESP32-RC-01"');
    expect(s).toContain(`#define CLAVE_HEX      "${clave}"`);
    expect(s).toContain('#define SERVIDOR_URL   "https://demo.example.com"'); // sin barra final
    expect(s).toContain('#define WIFI_SSID      "Mi \\"Red\\""'); // comillas escapadas para C
    expect(s).toContain('#define WIFI_CLAVE     "p\\\\w"');
    expect(s).toContain('#define CANAL_NIVEL   "RC-NIV"');
    expect(s).toContain('#define CANAL_LLUVIA  "RC-LLU"');
    expect(s).not.toContain('#define CANAL_CAUDAL');
    expect(s).not.toMatch(/__[A-Z_]+__/); // ningún marcador sin reemplazar
    expect(s).toContain('/api/v1/dispositivos/configuracion'); // descarga sus ajustes
  });

  it('[TC-1028][RF-15] la guía de cableado cubre cada tipo de canal que el programa sabe medir', () => {
    expect(guiaCableado([{ tipo: 'NIVEL' }, { tipo: 'CAUDAL' }]).map((g) => g.sensor)).toEqual(['Nivel · sensor ultrasónico HC-SR04', 'Caudal · YF-S201']);
    expect(guiaCableado([{ tipo: 'SISMICO' }])).toEqual([]);
  });
});
