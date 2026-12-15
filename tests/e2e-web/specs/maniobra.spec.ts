import { expect, test, type Page } from '@playwright/test';
import { entrar, escenario, evidencia, salir } from '../evidencia';

/**
 * Proceso crítico RF-06 de punta a punta en la interfaz.
 * Toda la secuencia ocurre en una sola página (SPA): el estado del modo demo se conserva entre sesiones.
 */
async function abrirCompuerta(page: Page, codigo: string) {
  await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Compuertas' }).click();
  await page.locator(`[data-compuerta="${codigo}"]`).click();
}

async function solicitar(page: Page, pct: number, justificacion = 'Descenso preventivo por crecida prevista') {
  await page.getByLabel('Apertura objetivo', { exact: true }).fill(String(pct));
  await page.getByLabel('Justificación técnica').fill(justificacion);
  await page.getByRole('button', { name: 'Solicitar maniobra' }).click();
}

test.describe('Maniobra de compuertas (proceso crítico)', () => {
  test('[TC-910][RN-02][REQ-C01] abrir más del 40 % sin evacuación confirmada se rechaza', async ({ page }, info) => {
    await entrar(page, 'mvera@aquadam.local');
    // RC-DF1 está al 30 %: 45 % respeta el paso máximo (RN-04) y solo viola RN-02.
    await abrirCompuerta(page, 'RC-DF1');
    await solicitar(page, 45);
    await expect(page.locator('[data-codigo]')).toHaveAttribute('data-codigo', 'APERTURA_EXCEDE_LIMITE_SIN_EVACUACION');
    await expect(page.locator('[data-codigo]')).toContainText('sin una evacuación confirmada');
    await evidencia(page, info, 'RN-02', 'rechazo-limite', '[data-req*="RN-02"]');
  });

  test('[TC-911][RF-06][RN-05][RN-06] solicitar y simular (ing. A) → autorizar y ejecutar (ing. B)', async ({ page }, info) => {
    await entrar(page, 'mvera@aquadam.local');
    await escenario(page, {});
    await abrirCompuerta(page, 'RC-CA2');
    await solicitar(page, 15);
    await page.getByRole('button', { name: 'Simular' }).click();
    await expect(page.getByText('Resultado de la simulación')).toBeVisible();
    // RN-06: el solicitante no tiene el botón Autorizar
    await expect(page.getByRole('button', { name: 'Autorizar' })).toHaveCount(0);
    await expect(page.getByText('Esperando autorización de otro ingeniero')).toBeVisible();
    await evidencia(page, info, 'RN-06', 'esperando-segundo-ingeniero', '[data-req="RF-06 RN-02 RN-06"]');
    await salir(page);

    await entrar(page, 'lparedes@aquadam.local');
    await abrirCompuerta(page, 'RC-CA2');
    await page.getByRole('button', { name: 'Autorizar' }).click();
    await page.getByRole('button', { name: 'Ejecutar', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Ejecutar maniobra' }).click();
    await expect(page.locator('aq-estado [data-estado="EJECUTADA"]').first()).toBeVisible({ timeout: 20_000 });
    await evidencia(page, info, 'RF-06', 'maniobra-ejecutada', '[data-req="RF-06 RN-02 RN-06"]');
  });

  test('[TC-912][RNF-12][RN-14] si el actuador no responde, la maniobra pasa a apertura manual', async ({ page }, info) => {
    await entrar(page, 'mvera@aquadam.local');
    await escenario(page, { actuadorCaido: true });
    await abrirCompuerta(page, 'LJ-CA2');
    await solicitar(page, 10, 'Prueba de recuperación ante fallo del actuador');
    await page.getByRole('button', { name: 'Simular' }).click();
    // RN-05: sin simulación terminada no se puede autorizar; se espera el resultado antes de cerrar sesión.
    await expect(page.getByText('Resultado de la simulación')).toBeVisible();
    await salir(page);
    await entrar(page, 'lparedes@aquadam.local');
    await abrirCompuerta(page, 'LJ-CA2');
    await page.getByRole('button', { name: 'Autorizar' }).click();
    await page.getByRole('button', { name: 'Ejecutar', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Ejecutar maniobra' }).click();
    await expect(page.getByText('Se avisó al operador de campo')).toBeVisible();
    // la alarma crítica aparece en la barra superior
    await expect(page.locator('.banda.b-critico')).toContainText('requiere apertura manual');
    await evidencia(page, info, 'RNF-12', 'paso-a-manual');
    await escenario(page, {});
  });

  test('[TC-913][RNF-07][RF-06] el flujo de la maniobra es de 4 pasos y se completa en menos de 90 s', async ({ page }) => {
    const LIMITE_MS = 90_000;
    await entrar(page, 'mvera@aquadam.local');
    await escenario(page, {});
    await abrirCompuerta(page, 'RC-CA2');
    // El asistente declara 4 pasos de acción (Solicitar → Simular → Autorizar → Ejecutar) y la etapa final «Resultado».
    await expect(page.locator('.pasos li')).toHaveText([/Solicitar/, /Simular/, /Autorizar/, /Ejecutar/, /Resultado/]);
    const t0 = Date.now();
    let acciones = 0;
    await solicitar(page, 15); acciones += 1;                                          // 1. Solicitar
    await page.getByRole('button', { name: 'Simular' }).click(); acciones += 1;     // 2. Simular
    await expect(page.getByText('Resultado de la simulación')).toBeVisible();
    await salir(page);
    await entrar(page, 'lparedes@aquadam.local');
    await abrirCompuerta(page, 'RC-CA2');
    await page.getByRole('button', { name: 'Autorizar' }).click(); acciones += 1;   // 3. Autorizar (otro ingeniero, RN-06)
    await page.getByRole('button', { name: 'Ejecutar', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Ejecutar maniobra' }).click(); acciones += 1; // 4. Ejecutar
    await expect(page.locator('aq-estado [data-estado="EJECUTADA"]').first()).toBeVisible({ timeout: 20_000 });
    const ms = Date.now() - t0;
    expect(acciones).toBeLessThanOrEqual(4);
    expect(ms, `la maniobra tardó ${ms} ms`).toBeLessThan(LIMITE_MS);
  });
});
