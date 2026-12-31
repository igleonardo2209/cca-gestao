import { defineConfig } from '@playwright/test';

/** Telas oficiais com o servidor de verdade. Um caminho por vez: o banco é um só. */
export default defineConfig({
  testDir: '.',
  workers: 1,
  use: {
    baseURL: process.env['BASE'] ?? 'http://localhost:4400',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    actionTimeout: 6000,
    viewport: { width: 1366, height: 900 },
  },
});
