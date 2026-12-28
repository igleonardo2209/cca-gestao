# Demonstração online

Cloudflare Pages, ligado ao GitHub. Configuração do projeto:

| Campo | Valor |
| --- | --- |
| Repository access no GitHub | Only select repositories → `cca-gestao` |
| Production branch | `demonstracao` |
| Framework preset | None |
| Build command | `npm run build:demonstracao` |
| Build output directory | `dist/demonstracao/browser` |
| Root directory (advanced) | `frontend` |

Depois de criado, em Settings → Builds, deixar **Preview branch** em *None*: só a `demonstracao` é publicada.

**Atualizar:** levar a versão aprovada para a branch `demonstracao`. O Cloudflare publica sozinho.

**Conferir antes, no computador:**

```bash
cd frontend && npm run build:demonstracao && node scripts/servir-demonstracao.mjs
```

**Tirar do ar:** Workers & Pages → projeto → Settings → Delete project.
