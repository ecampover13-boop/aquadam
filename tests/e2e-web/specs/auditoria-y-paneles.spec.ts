import { expect, test } from '@playwright/test';
import { entrar, evidencia } from '../evidencia';

test.describe('Auditoría, paneles y trazabilidad visible', () => {
  test('[TC-920][RF-10] el administrador verifica la integridad de la bitácora', async ({ page }, info) => {
    await entrar(page, 'admin@aquadam.local');
    await page.getByRole('link', { name: 'Auditoría' }).click();
    await page.getByRole('button', { name: 'Verificar integridad' }).click();
    await expect(page.getByText('registros verificados')).toBeVisible();
    await expect(page.locator('[data-estado="EJECUTADA"]')).toContainText('Íntegra');
    await evidencia(page, info, 'RF-10', 'cadena-integra');
  });

  test('[TC-921][RF-12][RNF-08] el tablero muestra sinóptico, tendencia y estados en ambos navegadores', async ({ page }, info) => {
    await entrar(page, 'mvera@aquadam.local');
    await expect(page.getByRole('group', { name: /Sinóptico de/ })).toBeVisible();
    await expect(page.locator('aq-tendencia').first()).toBeVisible();
    await evidencia(page, info, 'RF-12', 'tablero-completo', 'main');
  });

  test('[TC-922][RF-07] Alt+Shift+R muestra los requisitos de cada panel', async ({ page }, info) => {
    await entrar(page, 'mvera@aquadam.local');
    await page.keyboard.press('Alt+Shift+R');
    await expect(page.locator('body')).toHaveClass(/modo-traza/);
    await evidencia(page, info, 'RF-07', 'modo-traza', 'main');
  });

  test('[TC-923][RF-11] el historial de maniobras se puede filtrar y exportar', async ({ page }, info) => {
    await entrar(page, 'lparedes@aquadam.local');
    await page.getByRole('link', { name: 'Maniobras' }).click();
    await page.getByLabel('Estado').selectOption('EJECUTADA');
    await page.getByRole('button', { name: 'Aplicar filtros' }).click();
    const descarga = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exportar CSV' }).click();
    expect((await descarga).suggestedFilename()).toMatch(/^maniobras-.*\.csv$/);
    await evidencia(page, info, 'RF-11', 'historial-filtrado');
  });
});
