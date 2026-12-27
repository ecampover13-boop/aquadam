import { expect, test, type Page } from '@playwright/test';

/**
 * e2e contra la API real y PostgreSQL: lo que el modo demo no puede probar, porque aquí no hay adaptadores simulados.
 * Los usuarios salen de `prisma/seed.ts`; la clave llega por E2E_SEED_PASSWORD (nunca versionada).
 */
const CLAVE = process.env.E2E_SEED_PASSWORD ?? '';

async function entrar(page: Page, email: string, clave = CLAVE) {
  await page.goto('/acceso');
  await page.getByLabel('Correo institucional').fill(email);
  await page.getByLabel('Contraseña').fill(clave);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
}

test.describe('Web contra la API real', () => {
  test.skip(CLAVE.length < 12, 'Defina E2E_SEED_PASSWORD (la clave del seed, mínimo 12 caracteres)');

  test('[TC-1238][RF-12][RNF-08] el semáforo público muestra los embalses que vienen de la base real', async ({ page }) => {
    const respuesta = page.waitForResponse((r) => r.url().includes('/api/v1/publico/semaforo'));
    await page.goto('/');
    const r = await respuesta;
    expect(r.status()).toBe(200);
    const cuerpo = (await r.json()) as { nombre: string }[];
    expect(cuerpo.map((e) => e.nombre)).toEqual(expect.arrayContaining(['Embalse Río Claro', 'Presa Las Juntas']));
    await expect(page.getByText('Embalse Río Claro').first()).toBeVisible();
  });

  test('[TC-1239][RF-01][RN-11] una contraseña incorrecta no abre sesión y muestra el error del catálogo', async ({ page }) => {
    await entrar(page, 'admin@aquadam.local', 'clave-incorrecta-123');
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page).toHaveURL(/\/acceso/);
  });

  test('[TC-1240][RF-01][RF-10] el administrador entra con su clave real y la bitácora verifica su cadena de hash', async ({ page }) => {
    await entrar(page, 'admin@aquadam.local');
    await expect(page).toHaveURL(/\/consola/);
    await page.getByRole('link', { name: 'Auditoría' }).click();
    await page.getByRole('button', { name: 'Verificar integridad' }).click();
    await expect(page.getByText('registros verificados')).toBeVisible();
    await expect(page.getByText('Íntegra')).toBeVisible();
    await expect(page.getByText('LOGIN').first()).toBeVisible(); // su propio inicio de sesión quedó registrado en PostgreSQL
  });

  test('[TC-1241][RF-02] el ingeniero ve el tablero con compuertas y niveles de la base real', async ({ page }) => {
    await entrar(page, 'mvera@aquadam.local');
    await expect(page).toHaveURL(/\/consola/);
    await page.getByRole('link', { name: 'Compuertas' }).first().click();
    await expect(page.getByText('RC-CA1').first()).toBeVisible();
    await expect(page.getByText('LJ-CA2').first()).toBeVisible();
  });
  test('[TC-1247][RNF-01][RF-01] un identificador o un estado mal formado en la consulta da 400 con el código del catálogo, nunca 500 (hallazgo del ZAP activo)', async ({ request }) => {
    const login = await request.post('http://localhost:3000/api/v1/auth/login', { data: { email: 'admin@aquadam.local', password: CLAVE } });
    const { accessToken } = (await login.json()) as { accessToken: string };
    const cabeceras = { authorization: `Bearer ${accessToken}` };
    for (const ruta of ['hidrologia/sensores?embalseId=no-es-uuid', 'compuertas?embalseId=no-es-uuid', 'alertas?estado=NO_EXISTE', 'emergencias/vigente?embalseId=no-es-uuid']) {
      const r = await request.get(`http://localhost:3000/api/v1/${ruta}`, { headers: cabeceras });
      expect(r.status(), ruta).toBe(400);
      expect(JSON.stringify(await r.json())).not.toMatch(/prisma|stack|at \w+ \(/i);
    }
    // y con un valor válido siguen funcionando
    expect((await request.get('http://localhost:3000/api/v1/alertas?estado=EMITIDA', { headers: cabeceras })).status()).toBe(200);
  });
});
