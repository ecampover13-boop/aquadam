import { expect, test } from '@playwright/test';
import { entrar, evidencia } from '../evidencia';

test.describe('Dispositivos de campo (RF-15)', () => {
  test('[TC-1021][RF-15] el ingeniero registra un ESP32 con su canal, recibe la clave una sola vez y luego lo revoca', async ({ page }, info) => {
    await entrar(page, 'mvera@aquadam.local');
    await page.getByRole('link', { name: 'Dispositivos de campo' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Dispositivos de campo' })).toBeVisible();
    // El demo trae un simulador por sitio
    await expect(page.locator('[data-dispositivo^="SIM-"]')).toHaveCount(2);

    await page.getByTestId('registrar-dispositivo').click();
    await page.getByLabel('Código del dispositivo').fill('ESP32-PRUEBA-01');
    await page.getByLabel('Nombre', { exact: true }).fill('Nivel de prueba');
    await page.getByLabel('Código del canal').first().fill('NV-PRUEBA-01');
    await page.getByTestId('confirmar-registro').click();

    // La clave se muestra una sola vez: 64 caracteres hexadecimales
    const clave = page.getByTestId('clave-dispositivo');
    await expect(clave).toHaveText(/^[0-9a-f]{64}$/);
    await evidencia(page, info, 'RF-15', 'clave-dispositivo', 'dialog[open]');
    await page.getByRole('button', { name: 'Ya la guardé' }).click();

    const tarjeta = page.locator('[data-dispositivo="ESP32-PRUEBA-01"]');
    await expect(tarjeta).toContainText('NV-PRUEBA-01');
    await expect(tarjeta).toContainText('Activo');

    await tarjeta.getByRole('button', { name: 'Revocar' }).click();
    await page.getByTestId('confirmar-accion').click();
    await expect(tarjeta).toContainText('Revocado');
    await expect(tarjeta.getByRole('button', { name: 'Revocar' })).toHaveCount(0);
    await evidencia(page, info, 'RF-15', 'dispositivos-lista', 'main');
  });

  test('[TC-1022][RF-15][RF-02] el operador ve el estado de los dispositivos pero no puede registrarlos', async ({ page }) => {
    await entrar(page, 'dchavez@aquadam.local');
    await page.getByRole('link', { name: 'Dispositivos de campo' }).click();
    await expect(page.locator('[data-dispositivo^="SIM-"]').first()).toBeVisible();
    await expect(page.getByTestId('registrar-dispositivo')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Rotar clave' })).toHaveCount(0);
  });
});
