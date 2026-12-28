import { defineConfig, devices } from '@playwright/test';

/**
 * Pruebas e2e contra la API REAL con PostgreSQL (cierra la brecha «los e2e del CI corren contra adaptadores mock»).
 * Requieren: base creada con apps/api/database/01 a 05, usuarios con `prisma:seed`, la API en http://localhost:3000
 * y la variable E2E_SEED_PASSWORD con la clave usada en el seed. La web se levanta aquí en modo API
 * (`ng serve --configuration development`, que enruta /api hacia el puerto 3000 con `apps/web/proxy.conf.json`).
 * Procedimiento completo: docs/GUIA-INSTALACION.md, sección 4.3, y el trabajo `e2e-api` de `.github/workflows/ci.yml`.
 */
export default defineConfig({
  testDir: './specs',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['junit', { outputFile: 'test-results/junit-e2e-api.xml' }]],
  use: { baseURL: 'http://localhost:4201', trace: 'retain-on-failure', screenshot: 'only-on-failure', locale: 'es-EC', timezoneId: 'America/Guayaquil' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
  webServer: {
    command: 'pnpm --filter @aquadam/web exec ng serve --configuration development --port 4201',
    url: 'http://localhost:4201',
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
  },
});
