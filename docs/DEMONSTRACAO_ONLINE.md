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

**Conferir se publicou:** a Cloudflare também monta uma cópia do ramo de trabalho, que falha e não afeta o link. Ela costuma terminar antes. Vale a montagem seguinte de `cca-demonstracao`, a da branch `demonstracao`. Para a cópia não aparecer, desligue "Builds for non-production branches".

**Conferir antes, no computador:**

```bash
cd frontend && npm run build:demonstracao && node scripts/servir-demonstracao.mjs
```

**Tirar do ar:** Workers & Pages → projeto → Settings → Delete project.

## Site de divulgação

Outro projeto na mesma conta, para não mexer no link da equipe. O destino está em `site/wrangler.jsonc`.

| Campo | Valor |
| --- | --- |
| Project name | `cca-site` |
| Build command | vazio |
| Deploy command | `npx wrangler deploy` |
| Path / Root directory | `site` |
| Production branch | `site` |
| Builds for non-production branches | Desligado |

Sem o domínio, o site fica no endereço provisório `workers.dev`, com o aviso de prévia no topo e sem o botão do sistema.

**Atualizar:** levar a versão aprovada para a branch `site`.
