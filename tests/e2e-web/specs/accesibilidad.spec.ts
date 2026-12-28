import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { entrar } from '../evidencia';

/**
 * RNF-07 / ISO 25010 (capacidad de interacción, accesibilidad): análisis automático con axe-core, reglas WCAG 2.1 A y AA.
 * Criterio: ninguna violación de impacto «crítico» o «serio». Las de impacto menor se guardan en el índice de evidencia
 * (docs/evidencias/accesibilidad/) para tratarlas como deuda declarada, no se ocultan.
 * Límite: axe detecta solo una parte de los problemas (se suele citar un tercio); no reemplaza una revisión con lector de pantalla.
 */
const VERSION = (process.env.E2E_VERSION ?? 'local').replace(/[^\w.@-]/g, '_');
const DIR = join(process.cwd(), 'docs', 'evidencias', 'accesibilidad', VERSION);

async function auditar(page: Page, info: TestInfo, pantalla: string) {
  // Las transiciones de entrada mezclan colores a medio camino y axe mediría un tono que nadie ve: se espera a que terminen.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(500);
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  mkdirSync(DIR, { recursive: true });
  const resumen = r.violations.map((v) => ({ regla: v.id, impacto: v.impact, nodos: v.nodes.length, ayuda: v.help, ejemplo: v.nodes[0]?.target, detalle: v.nodes.slice(0, 8).map((n) => ({ elemento: n.target, ...(((n.any[0] ?? n.all[0])?.data) as object | undefined) })) }));
  writeFileSync(join(DIR, `${pantalla}__${info.project.name}.json`), JSON.stringify({ pantalla, navegador: info.project.name, url: page.url(), version: VERSION, reglasAprobadas: r.passes.length, violaciones: resumen }, null, 2));
  const graves = resumen.filter((v) => v.impacto === 'critical' || v.impacto === 'serious');
  expect.soft(graves, `${pantalla}: ${JSON.stringify(graves)}`).toEqual([]);
}

test.describe('Accesibilidad automática (axe, WCAG 2.1 A y AA)', () => {
  test('[TC-1235][RNF-07] el semáforo público y el acceso no tienen violaciones graves', async ({ page }, info) => {
    await page.goto('/');
    await expect(page.locator('main, [role=main]').first()).toBeVisible();
    await auditar(page, info, 'publico');
    await page.goto('/acceso');
    await expect(page.getByRole('button', { name: 'Iniciar sesión' }).first()).toBeVisible();
    await auditar(page, info, 'acceso');
  });

  test('[TC-1236][RNF-07] las pantallas del ingeniero (tablero, compuertas, maniobras, mapa) no tienen violaciones graves', async ({ page }, info) => {
    await entrar(page, 'mvera@aquadam.local');
    await auditar(page, info, 'tablero');
    for (const [enlace, pantalla] of [['Compuertas', 'compuertas'], ['Maniobras', 'maniobras'], ['Mapa', 'mapa']] as const) {
      await page.getByRole('link', { name: enlace }).first().click();
      await page.waitForLoadState('networkidle');
      await auditar(page, info, pantalla);
    }
  });

  test('[TC-1237][RNF-07] las pantallas de administración (auditoría, dispositivos) no tienen violaciones graves', async ({ page }, info) => {
    await entrar(page, 'admin@aquadam.local');
    for (const [enlace, pantalla] of [['Auditoría', 'auditoria'], ['Dispositivos', 'dispositivos']] as const) {
      await page.getByRole('link', { name: enlace }).first().click();
      await page.waitForLoadState('networkidle');
      await auditar(page, info, pantalla);
    }
  });
});
