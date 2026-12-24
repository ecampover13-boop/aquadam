import { expect, test } from '@playwright/test';
import { entrar, evidencia } from '../evidencia';

test.describe('Dispositivos de campo (RF-15)', () => {
  test('[TC-1021][RF-15] el ingeniero conecta un ESP32 con el asistente: recibe la clave y el programa, ve la conexión, lo ajusta y lo revoca', async ({ page }, info) => {
    await entrar(page, 'mvera@aquadam.local');
    await page.getByRole('link', { name: 'Dispositivos de campo' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Dispositivos de campo' })).toBeVisible();
    await expect(page.locator('[data-dispositivo^="SIM-"]')).toHaveCount(2);

    // Paso 1: qué equipo → Paso 2: datos (el código ya viene sugerido)
    await page.getByTestId('registrar-dispositivo').click();
    await page.locator('[data-plantilla="nivel"]').click();
    await expect(page.getByLabel('Código del equipo')).toHaveValue(/^ESP32-.+-NIV-01$/);
    await page.getByLabel('Código del equipo').fill('ESP32-PRUEBA-01');
    await page.getByLabel('Nombre para reconocerlo').fill('Nivel de prueba');
    await page.getByTestId('crear-equipo').click();

    // Paso 3: clave de 64 hex y programa descargable ya configurado
    await expect(page.getByTestId('clave-dispositivo')).toHaveText(/^[0-9a-f]{64}$/);
    const descarga = page.waitForEvent('download');
    await page.getByTestId('descargar-sketch').click();
    const archivo = await descarga;
    expect(archivo.suggestedFilename()).toBe('ESP32-PRUEBA-01.ino');
    await evidencia(page, info, 'RF-15', 'asistente-conectar', 'dialog[open]');

    // Paso 4: en demo el equipo "se conecta" solo a los pocos segundos
    await page.getByTestId('ya-lo-cargue').click();
    await expect(page.getByTestId('esperando')).toBeVisible();
    await expect(page.getByTestId('equipo-conectado')).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Listo' }).click();

    const tarjeta = page.locator('[data-dispositivo="ESP32-PRUEBA-01"]');
    await expect(tarjeta).toContainText('NIV');
    await expect(tarjeta.locator('.estado')).toHaveText('En línea');

    // Ajustes remotos
    await tarjeta.getByTestId('ajustes').click();
    await page.getByRole('button', { name: '5 min', exact: true }).click();
    await page.getByTestId('guardar-ajustes').click();
    await expect(tarjeta).toContainText('Envía cada5 min');

    // Revocar
    await tarjeta.getByRole('button', { name: 'Revocar' }).click();
    await page.getByTestId('confirmar-accion').click();
    await expect(tarjeta.locator('.estado')).toHaveText('Revocado');
    await expect(tarjeta.getByRole('button', { name: 'Revocar' })).toHaveCount(0);
    await evidencia(page, info, 'RF-15', 'dispositivos-lista', 'main');
  });

  test('[TC-1022][RF-15][RF-02] el operador ve y ajusta los equipos, pero no puede conectar, generar claves ni revocar', async ({ page }) => {
    await entrar(page, 'dchavez@aquadam.local');
    await page.getByRole('link', { name: 'Dispositivos de campo' }).click();
    const sim = page.locator('[data-dispositivo^="SIM-"]').first();
    await expect(sim).toBeVisible();
    await expect(page.getByTestId('registrar-dispositivo')).toHaveCount(0);
    await expect(sim.getByRole('button', { name: 'Nueva clave y programa' })).toHaveCount(0);
    await expect(sim.getByRole('button', { name: 'Revocar' })).toHaveCount(0);
    await sim.getByTestId('ajustes').click();
    await page.getByRole('button', { name: '1 min', exact: true }).click();
    await page.getByTestId('guardar-ajustes').click();
    await expect(sim).toContainText('Envía cada1 min');
  });
});
