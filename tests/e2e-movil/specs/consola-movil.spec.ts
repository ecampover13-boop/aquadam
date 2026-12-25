import { expect, test, type Page } from '@playwright/test';
import { abrirMenu, entrar, escenario, evidencia, irA, salir, sinDesbordeHorizontal } from '../evidencia';

/**
 * M1 del plan móvil (ADR-09): la app Ionic muestra TODA la consola de la web en un Pixel 7.
 * Toda la secuencia de la maniobra ocurre en una sola página: el estado del modo demo vive en memoria.
 */

/** Vistas del ingeniero hidrológico, en el orden del menú, con el título de cada una y su requisito. */
const VISTAS_INGENIERO = [
  { menu: 'Tablero', titulo: 'Tablero de operación', req: 'RF-12' },
  { menu: 'Mapa de sitios', titulo: 'Mapa de sitios', req: 'RF-11' },
  { menu: 'Embalses y sensores', titulo: 'Embalses y sensores', req: 'RF-11' },
  { menu: 'Dispositivos de campo', titulo: 'Dispositivos de campo', req: 'RF-15' },
  { menu: 'Compuertas', titulo: 'Compuertas', req: 'RF-06' },
  { menu: 'Maniobras', titulo: 'Maniobras', req: 'RF-11' },
  { menu: 'Simulación de caudales', titulo: 'Simulación de caudales', req: 'RF-04' },
  { menu: 'Alertas y evacuación', titulo: 'Alertas y evacuación', req: 'RF-13' },
  { menu: 'Indicadores', titulo: 'Indicadores', req: 'RF-12' },
  { menu: 'Seguridad de la cuenta', titulo: 'Seguridad de la cuenta', req: 'RFC-001' },
] as const;

async function abrirCompuerta(page: Page, codigo: string) {
  await irA(page, 'Compuertas');
  await page.locator(`[data-compuerta="${codigo}"]`).click();
}

test.describe('App móvil: consola completa en el teléfono (M1)', () => {
  test('[TC-980][RF-01][RF-02] portal público y acceso en el teléfono', async ({ page }, info) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Estado de los embalses' })).toBeVisible();
    await expect(page.locator('.leaflet-container')).toBeVisible();
    await evidencia(page, info, 'RF-02', 'portal-publico');
    await page.getByRole('link', { name: 'Acceso del personal' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Consola de operación' })).toBeVisible();
    await evidencia(page, info, 'RF-01', 'acceso');
  });

  test('[TC-981][RF-03][RNF-09] el ingeniero recorre todas sus vistas desde el ion-menu, sin desborde', async ({ page }, info) => {
    await entrar(page, 'mvera@aquadam.local');

    // El menú es el de la web filtrado por PERMISOS_POR_ROL: el ingeniero no administra usuarios ni audita.
    await abrirMenu(page);
    const nav = page.getByRole('navigation', { name: 'Navegación principal' });
    await expect(nav.getByRole('link')).toHaveText(VISTAS_INGENIERO.map((v) => v.menu));
    await evidencia(page, info, 'RF-03', 'menu-ingeniero');
    await page.keyboard.press('Escape');
    await expect(page.locator('ion-menu')).not.toHaveClass(/show-menu/);

    for (const v of VISTAS_INGENIERO) {
      await irA(page, v.menu);
      await expect(page.getByRole('heading', { level: 1, name: v.titulo })).toBeVisible();
      await expect(page.locator('ion-title')).toHaveText(v.menu);
      await sinDesbordeHorizontal(page);
      await evidencia(page, info, v.req, `vista-${v.menu.toLowerCase().replace(/\s+/g, '-')}`);
    }
  });

  test('[TC-982][RF-13][RNF-08] barra de alarmas en ion-header y turno noche', async ({ page }, info) => {
    await entrar(page, 'mvera@aquadam.local');
    const banda = page.locator('ion-header .barra .banda');
    await expect(banda).toBeVisible();
    await banda.click();
    await expect(page.getByRole('region', { name: 'Alarmas activas' })).toBeVisible();
    await evidencia(page, info, 'RF-13', 'alarmas-en-cabecera');
    await banda.click();

    const html = page.locator('html');
    const inicial = await html.getAttribute('data-theme');
    const otro = inicial === 'noche' ? 'dia' : 'noche';
    await page.getByRole('button', { name: /Cambiar a turno/ }).click();
    await expect(html).toHaveAttribute('data-theme', otro);
    await evidencia(page, info, 'RNF-08', `tema-${otro}`);
    await page.getByRole('button', { name: /Cambiar a turno/ }).click();
    await expect(html).toHaveAttribute('data-theme', inicial ?? 'dia');
    await evidencia(page, info, 'RNF-08', `tema-${inicial}`);
  });

  test('[TC-983][RF-06][RN-05][RN-06] maniobra completa en el teléfono: ing. A solicita y simula, ing. B autoriza y ejecuta', async ({ page }, info) => {
    await entrar(page, 'mvera@aquadam.local');
    await escenario(page, {});
    await abrirCompuerta(page, 'RC-CA2');
    await page.getByLabel('Apertura objetivo', { exact: true }).fill('15');
    await page.getByLabel('Justificación técnica').fill('Descenso preventivo por crecida prevista');
    await page.getByRole('button', { name: 'Solicitar maniobra' }).click();
    await page.getByRole('button', { name: 'Simular' }).click();
    await expect(page.getByText('Resultado de la simulación')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Autorizar' })).toHaveCount(0);
    await expect(page.getByText('Esperando autorización de otro ingeniero')).toBeVisible();
    await sinDesbordeHorizontal(page);
    await evidencia(page, info, 'RN-06', 'esperando-segundo-ingeniero');
    await salir(page);

    await entrar(page, 'lparedes@aquadam.local');
    await abrirCompuerta(page, 'RC-CA2');
    await page.getByRole('button', { name: 'Autorizar' }).click();
    await page.getByRole('button', { name: 'Ejecutar', exact: true }).click();
    const dialogo = page.getByRole('dialog');
    await expect(dialogo).toBeVisible();
    // Diálogo a pantalla completa en el teléfono (ADR-09 paso 5).
    const caja = await dialogo.boundingBox();
    const vista = page.viewportSize()!;
    expect(caja?.width).toBeGreaterThanOrEqual(vista.width - 1);
    await evidencia(page, info, 'RF-06', 'confirmar-ejecucion');
    await dialogo.getByRole('button', { name: 'Ejecutar maniobra' }).click();
    await expect(page.locator('aq-estado [data-estado="EJECUTADA"]').first()).toBeVisible({ timeout: 20_000 });
    await evidencia(page, info, 'RF-06', 'maniobra-ejecutada');

    await irA(page, 'Maniobras');
    await expect(page.locator('aq-estado [data-estado="EJECUTADA"]').first()).toBeVisible();
    await evidencia(page, info, 'RF-11', 'historial-con-maniobra');
  });
});
