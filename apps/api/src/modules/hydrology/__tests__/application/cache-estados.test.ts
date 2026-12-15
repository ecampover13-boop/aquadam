import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { HidrologiaService, type HidrologiaDeps } from '../../application/use-cases/hidrologia.service';

/** RNF-06: el estado de los embalses se calcula una vez por ventana aunque lo consulten muchos a la vez. */
function servicio(cacheEstadosMs: number | undefined, opciones: { falla?: () => boolean } = {}) {
  let ahora = 1_000_000;
  const cuenta = { listar: 0 };
  const deps = {
    embalses: {
      listar: async () => {
        cuenta.listar += 1;
        await new Promise((r) => setImmediate(r));
        if (opciones.falla?.()) throw new Error('BD caída');
        return [];
      },
    },
    clock: { now: () => new Date(ahora) },
    cacheEstadosMs,
  } as unknown as HidrologiaDeps;
  return { svc: new HidrologiaService(deps), cuenta, avanzar: (ms: number) => { ahora += ms; } };
}

describe('Caché de estado de embalses (RNF-06)', () => {
  it('[TC-1062][RNF-06] 200 consultas simultáneas comparten un solo cálculo', async () => {
    const { svc, cuenta } = servicio(3000);
    await Promise.all(Array.from({ length: 200 }, () => svc.estadoEmbalses()));
    assert.equal(cuenta.listar, 1);
  });

  it('[TC-1063][RNF-06] pasada la vigencia se vuelve a calcular; dentro de ella no', async () => {
    const { svc, cuenta, avanzar } = servicio(3000);
    await svc.estadoEmbalses();
    avanzar(2999);
    await svc.estadoEmbalses();
    assert.equal(cuenta.listar, 1);
    avanzar(2);
    await svc.estadoEmbalses();
    assert.equal(cuenta.listar, 2);
  });

  it('[TC-1064][RNF-06] sin caché configurada (0 o ausente) cada consulta calcula de nuevo', async () => {
    for (const v of [0, undefined]) {
      const { svc, cuenta } = servicio(v);
      await svc.estadoEmbalses();
      await svc.estadoEmbalses();
      assert.equal(cuenta.listar, 2, String(v));
    }
  });

  it('[TC-1065][RNF-06] un cálculo fallido no se guarda: la siguiente consulta reintenta', async () => {
    let falla = true;
    const { svc, cuenta } = servicio(3000, { falla: () => falla });
    await assert.rejects(svc.estadoEmbalses(), /BD caída/);
    falla = false;
    assert.deepEqual(await svc.estadoEmbalses(), []);
    assert.equal(cuenta.listar, 2);
  });
});
