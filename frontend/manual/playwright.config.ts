import base from '../playwright.config';

/** Só gera o manual: `npx playwright test -c manual/playwright.config.ts`. */
export default {
  ...base,
  testDir: '.',
  outputDir: 'sobras',
  projects: [
    {
      name: 'manual',
      use: {
        // Datas no formato brasileiro nas fotos.
        launchOptions: { args: ['--lang=pt-BR'], env: { ...process.env, LANGUAGE: 'pt_BR' } },
      },
    },
  ],
};
