# CCA Gestão

Sistema de gestão escolar do CCA — English School: alunos, matrículas, turmas, frequência, notas, planejamento, documentos, relatórios e painéis para a TV.

**Situação:** as telas estão prontas e em validação pela escola, com dados simulados no navegador. O servidor só tem a base. **Ainda não use com dados reais de alunos.**

> A branch `main` ainda guarda a primeira versão, em Django. O sistema atual está nas branches `claude/…`, e a versão publicada para a equipe, em `demonstracao`.

## Rodar no computador

Precisa do Node 22.22.3 ou mais novo.

```bash
cd frontend
```

```bash
npm ci
```

```bash
npm start
```

Abra http://localhost:4200. A tela de entrada tem um botão para cada cargo.

## Documentação

| Quero saber | Documento |
| --- | --- |
| Como o código é organizado e como mudar algo | [docs/GUIA_DO_CODIGO.md](docs/GUIA_DO_CODIGO.md) |
| Como as partes se encaixam | [ARCHITECTURE.md](ARCHITECTURE.md) |
| Por que cada coisa é assim | [DECISIONS.md](DECISIONS.md) |
| O que está pronto e o que falta | [PROGRESS.md](PROGRESS.md) e [PROJECT_PLAN.md](PROJECT_PLAN.md) |
| O que mudou | [CHANGELOG.md](CHANGELOG.md) |
| Como testar, e o que já foi testado | [TESTING.md](TESTING.md) |
| O que a escola pediu na revisão | [docs/VALIDACAO_FRONTEND.md](docs/VALIDACAO_FRONTEND.md) |
| Requisitos | [docs/ANALISE_REQUISITOS.md](docs/ANALISE_REQUISITOS.md) |
| Cores, letras e componentes | [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) |
| Segurança e incidentes | [docs/SEGURANCA.md](docs/SEGURANCA.md) e [docs/PLANO_DE_INCIDENTES.md](docs/PLANO_DE_INCIDENTES.md) |
| Como instalar, atualizar e recuperar o servidor oficial | [docs/SERVIDOR.md](docs/SERVIDOR.md) |
| Como atualizar o link da equipe | [docs/DEMONSTRACAO_ONLINE.md](docs/DEMONSTRACAO_ONLINE.md) |

O manual dos funcionários, um PDF por cargo, é gerado em `frontend/manual/pdf` (D147). Em `frontend`:

```bash
npx playwright test -c manual/playwright.config.ts
```
