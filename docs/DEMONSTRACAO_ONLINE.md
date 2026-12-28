# Demonstração online

Cloudflare **Workers**, ligado ao GitHub (só o repositório `cca-gestao`). O destino está em `frontend/wrangler.jsonc`.

| Campo | Valor |
| --- | --- |
| Project name | `cca-demonstracao` (igual ao do `wrangler.jsonc`) |
| Build command | `npm run build:demonstracao` |
| Deploy command | `npx wrangler deploy` |
| Path / Root directory | `frontend` |
| Production branch | `demonstracao` (a `main` tem a versão antiga e falha) |
| Builds for non-production branches | Desligado |

Sem o Root directory também funciona: o `package.json` e o `wrangler.jsonc` da raiz levam ao `frontend`.

No Cloudflare Pages também funciona: mesmos valores, sem o Deploy command, com Build output directory `dist/demonstracao/browser`.

**Atualizar:** levar a versão aprovada para a branch `demonstracao`. O Cloudflare publica sozinho.

**Conferir antes, no computador:**

```bash
cd frontend && npm run build:demonstracao && node scripts/servir-demonstracao.mjs
```

**Tirar do ar:** Workers & Pages → projeto → Settings → Delete project.
