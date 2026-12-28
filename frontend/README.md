# CCA Gestão: frontend

Angular 22. Nesta etapa a API é simulada no navegador, com dados fictícios. Requer Node 22.22.3 ou mais novo.

```bash
npm ci
npm start                    # http://localhost:4200, com dados fictícios
npm test                     # testes unitários
npm run e2e -- --trace off   # testes de navegador (Playwright)
npm run build                # produção: sem simulação, exige a API em /api
npm run build:demonstracao   # versão estática com dados fictícios
```

A tela de login lista as contas de demonstração. Os textos ficam em `public/i18n`, e um teste falha se faltar algum idioma.
