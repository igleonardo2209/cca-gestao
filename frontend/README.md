# CCA Gestão: frontend

Angular 22. Nesta etapa a API é simulada no navegador. Requer Node 22.22.3 ou mais novo.

| Comando | O que faz |
| --- | --- |
| `npm ci` | Instala as bibliotecas |
| `npm start` | Abre em http://localhost:4200, com a simulação |
| `npm test` | Regras e componentes |
| `npm run e2e -- --trace off` | Telas em computador, tablet e celular (Playwright) |
| `npm run safari` | Telas no motor do Safari. No Ubuntu, precisa de `webkit2gtk-driver` e `xvfb` |
| `npm run seguranca` | Vulnerabilidades conhecidas nas bibliotecas |
| `npm run build` | Versão oficial: sem simulação, exige a API em `/api` |
| `npm run build:demonstracao` | Versão do link da equipe, com a simulação |

A tela de entrada tem um botão por cargo, que some na versão oficial.
Como o código é organizado: [docs/GUIA_DO_CODIGO.md](../docs/GUIA_DO_CODIGO.md).
