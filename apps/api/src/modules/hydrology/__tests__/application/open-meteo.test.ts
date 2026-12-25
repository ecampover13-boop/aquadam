import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { OpenMeteoAdapter } from '../../infrastructure/out/open-meteo.adapter';

/**
 * RF-14: el pronóstico externo nunca debe tumbar el tablero.
 * Se sustituyen `fetch` y el reloj; no se llama a Internet.
 */
const URL_BASE = 'https://pronostico.prueba/v1/forecast';
let ahora = 0;
let llamadas = 0;
const original = globalThis.fetch;
const dateNow = Date.now;

function respuesta(serie: unknown, ok = true, status = 200) {
  return { ok, status, json: async () => ({ hourly: { precipitation: serie } }) } as Response;
}
function fetchCon(fn: () => Promise<Response>) {
  globalThis.fetch = (async () => { llamadas += 1; return fn(); }) as typeof fetch;
}

beforeEach(() => {
  ahora = 1_000_000;
  llamadas = 0;
  Date.now = () => ahora;
});
afterEach(() => {
  globalThis.fetch = original;
  Date.now = dateNow;
  mock.restoreAll();
});

describe('OpenMeteoAdapter (RF-14)', () => {
  it('[TC-1030][RF-14] suma la precipitación horaria de 24 h y la marca EN_VIVO', async () => {
    fetchCon(async () => respuesta([1.5, 0, 2.25, Number.NaN]));
    const r = await new OpenMeteoAdapter(URL_BASE, 500).precipitacion24hMm(-2.1, -79.9);
    assert.deepEqual(r, { mm: 3.8, fuente: 'EN_VIVO' });
  });

  it('[TC-1031][RF-14] la segunda consulta dentro de 30 min sale de la caché y no llama al servicio', async () => {
    fetchCon(async () => respuesta([4]));
    const a = new OpenMeteoAdapter(URL_BASE, 500);
    await a.precipitacion24hMm(-2.1, -79.9);
    ahora += 29 * 60_000;
    const r = await a.precipitacion24hMm(-2.1, -79.9);
    assert.deepEqual(r, { mm: 4, fuente: 'CACHE' });
    assert.equal(llamadas, 1);
    ahora += 2 * 60_000; // pasan los 30 min: vuelve a consultar
    await a.precipitacion24hMm(-2.1, -79.9);
    assert.equal(llamadas, 2);
  });

  it('[TC-1032][RF-14] sin dato previo, un servicio caído devuelve null (el panel dice «sin pronóstico»)', async () => {
    fetchCon(async () => respuesta(null, false, 503));
    assert.equal(await new OpenMeteoAdapter(URL_BASE, 500).precipitacion24hMm(0, 0), null);
  });

  it('[TC-1033][RF-14] una respuesta sin hourly.precipitation cuenta como fallo, no como cero', async () => {
    fetchCon(async () => respuesta(undefined));
    assert.equal(await new OpenMeteoAdapter(URL_BASE, 500).precipitacion24hMm(0, 0), null);
  });

  it('[TC-1034][RF-14] timeout: un servicio lento se corta y no bloquea la consulta', async () => {
    globalThis.fetch = ((_: unknown, init?: RequestInit) =>
      new Promise((_res, rej) => init?.signal?.addEventListener('abort', () => rej(new Error('timeout'))))) as typeof fetch;
    Date.now = dateNow; // el timeout usa temporizadores reales
    // AbortSignal.timeout usa un temporizador "unref": sin otro asa viva, Node da el bucle de eventos por terminado
    // mientras el fetch simulado espera (en el CI: "Promise resolution is still pending but the event loop has already resolved").
    const mantenerVivo = setInterval(() => undefined, 25);
    try {
      const t0 = Date.now();
      const r = await new OpenMeteoAdapter(URL_BASE, 40).precipitacion24hMm(0, 0);
      assert.equal(r, null);
      assert.ok(Date.now() - t0 < 1500, 'debe cortar cerca del timeout configurado');
    } finally {
      clearInterval(mantenerVivo);
    }
  });

  it('[TC-1035][RF-14] circuit breaker: 3 fallos seguidos abren el circuito 60 s y luego se reintenta', async () => {
    fetchCon(async () => { throw new Error('caído'); });
    const a = new OpenMeteoAdapter(URL_BASE, 500);
    for (let i = 0; i < 3; i++) await a.precipitacion24hMm(0, 0);
    assert.equal(llamadas, 3);
    await a.precipitacion24hMm(0, 0);
    await a.precipitacion24hMm(0, 0);
    assert.equal(llamadas, 3, 'con el circuito abierto no se martilla al servicio');
    ahora += 61_000;
    await a.precipitacion24hMm(0, 0);
    assert.equal(llamadas, 4, 'pasados 60 s se reintenta');
  });

  it('[TC-1036][RF-14] con el circuito abierto y un dato en caché vencido se devuelve el último valor como CACHE', async () => {
    let falla = false;
    fetchCon(async () => { if (falla) throw new Error('caído'); return respuesta([7]); });
    const a = new OpenMeteoAdapter(URL_BASE, 500);
    await a.precipitacion24hMm(1, 1);
    ahora += 31 * 60_000; // caché vencida
    falla = true;
    const r = await a.precipitacion24hMm(1, 1);
    assert.deepEqual(r, { mm: 7, fuente: 'CACHE' });
  });

  it('[TC-1037][RF-14] un éxito reinicia el contador de fallos seguidos', async () => {
    let falla = true;
    fetchCon(async () => { if (falla) throw new Error('x'); return respuesta([1]); });
    const a = new OpenMeteoAdapter(URL_BASE, 500);
    await a.precipitacion24hMm(5, 5); await a.precipitacion24hMm(5, 5); // 2 fallos
    falla = false;
    await a.precipitacion24hMm(5, 5); // éxito: reinicia
    ahora += 31 * 60_000;
    falla = true;
    await a.precipitacion24hMm(5, 5); await a.precipitacion24hMm(5, 5); // 2 fallos nuevos: sigue cerrado
    const antes = llamadas;
    await a.precipitacion24hMm(5, 5); // tercer fallo seguido abre; aún se llamó
    assert.equal(llamadas, antes + 1);
  });
});
