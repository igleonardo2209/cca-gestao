import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: 4,
  forbidOnly: !!process.env['CI'],
  use: { baseURL: 'http://localhost:4300', locale: 'pt-BR', actionTimeout: 5000 },
  projects: [
    { name: 'computador', use: { viewport: { width: 1366, height: 768 } } },
    { name: 'tablet', use: { viewport: { width: 820, height: 1180 }, hasTouch: true } },
    { name: 'celular', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  ],
  webServer: { command: 'npx ng serve -c demonstracao --port 4300', url: 'http://localhost:4300', reuseExistingServer: true },
});
