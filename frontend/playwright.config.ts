import { defineConfig } from '@playwright/test';

/** Outra porta permite duas cópias do projeto em teste ao mesmo tempo. */
const PORTA = process.env['PORTA'] ?? '4300';
const ENDERECO = `http://localhost:${PORTA}`;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: 4,
  forbidOnly: !!process.env['CI'],
  use: {
    baseURL: ENDERECO,
    locale: 'pt-BR',
    actionTimeout: 5000,
    // O tutorial da primeira entrada tem testes próprios; nos outros, já foi visto.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: ENDERECO,
          localStorage: [
            { name: 'CCA_TUTORIAL_VISTO', value: '1' },
            // Pessoas e turmas fictícias. Sem isto, o sistema abre só com o cadastro da escola.
            { name: 'CCA_EXEMPLOS', value: '1' },
          ],
        },
      ],
    },
  },
  projects: [
    { name: 'computador', use: { viewport: { width: 1366, height: 768 } } },
    { name: 'tablet', use: { viewport: { width: 820, height: 1180 }, hasTouch: true } },
    {
      name: 'celular',
      use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
    },
  ],
  webServer: {
    command: `npx ng serve -c demonstracao --port ${PORTA}`,
    url: ENDERECO,
    reuseExistingServer: true,
  },
});
