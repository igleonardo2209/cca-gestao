# Arquitetura

Atualizada em 29/12/2026. Como mexer no código: [docs/GUIA_DO_CODIGO.md](docs/GUIA_DO_CODIGO.md).

| Parte | Situação |
| --- | --- |
| Frontend | Pronto, com a API simulada |
| Backend | Em andamento na branch `claude/fase-6`; os módulos prontos estão no [PROGRESS.md](PROGRESS.md) |
| Banco | Projeto; só acesso e auditoria têm migration |
| Implantação | Instalador pronto e ensaiado (`servidor/`). No ar existe apenas a demonstração |

## Hoje: a demonstração

```text
Navegador ── HTTPS ──► Cloudflare Workers (só arquivos)
   ├─ telas em Angular
   ├─ src/mock: responde às chamadas de /api
   └─ localStorage: os dados, separados em cada aparelho
```

A troca é feita em `src/app/config/`: `ambiente.ts` liga a simulação e `ambiente.producao.ts` a deixa de fora.
`npm run build` falha se algo da simulação entrar na versão oficial.

O restante deste documento descreve o sistema completo.

## Visão geral

```text
Navegador ── HTTPS ──► mesma origem
                        ├─ /        Angular (arquivos estáticos)
                        └─ /api     Spring Boot ──► PostgreSQL
                                        └─────────► pasta cifrada (anexos e fotos)
```

Isto é o projeto para a versão oficial. Uma aplicação, um banco e um serviço de arquivos por ambiente (desenvolvimento, homologação e produção).

## Pastas

```text
frontend/
  public/i18n/            pt-BR.json, en.json, es.json
  src/app/
    core/                 sessão, permissões, guards, interceptors, tema, idioma, erros
    layouts/              login e aplicação (menu e cabeçalho)
    shared/               componentes, diretivas e pipes reutilizáveis
    features/<modulo>/    páginas, componentes, serviço HTTP e modelos do módulo
    config/               menu, rotas e ambientes
  src/mock/               API simulada: descartável, fora do build de produção
  e2e/                    fluxos completos (Playwright)
backend/
  src/main/java/br/com/cca/gestao/
    compartilhado/        erros, paginação, auditoria, segurança, privacidade
    <modulo>/
      api/                controllers e DTOs
      aplicacao/          serviços e transações
      dominio/            entidades e regras
      infra/              repositories e integrações
  src/main/resources/db/migration/
infra/                    containers e pipelines
docs/                     análise, design system, modelo de dados, manuais
site/                     site de divulgação, independente do sistema (D82); na versão oficial, o sistema fica no subdomínio portalcolaborador (D81)
```

Módulos do backend: `acesso`, `equipe`, `alunos`, `catalogo` (idiomas, níveis e materiais), `turmas`, `frequencia`, `avaliacoes`, `anoletivo`,
`planejamento`, `calendario`, `comunicados`, `notificacoes`, `documentos`, `relatorios`, `configuracao`, `arquivos`, `lgpd`, `auditoria`.
Entraram na validação, e o servidor também precisa deles: `matriculas`, `reposicoes`, `clube`, `thematic`, `paineis`, `champions`, `gerador` e `proximolivro`.

Entrou nas fases 7 e 8: `monitoramento`, com as falhas do sistema para o Administrador (D129). As contas pesadas do dashboard ficam na memória do servidor e são descartadas a cada gravação (D130). Isso vale para um servidor só.

Regras verificadas por teste: `dominio` não conhece web; controller não acessa repository; entidade JPA não sai na API;
um módulo só usa a camada `aplicacao` de outro. Regras puras, como o cálculo de notas, não dependem do Spring.

## Modelo de dados

Proposta completa em [docs/modelo-inicial.sql](docs/modelo-inicial.sql): 60 tabelas, criada e testada em PostgreSQL 16. Ela é de antes da revisão da escola; o que falta está logo abaixo do diagrama. Núcleo:

```mermaid
erDiagram
  ALUNO ||--o{ PERCURSO : "um por idioma"
  ALUNO }o--o{ RESPONSAVEL : ""
  IDIOMA ||--o{ PERCURSO : ""
  IDIOMA ||--o{ NIVEL : "CEFR"
  MATERIAL ||--o{ LIVRO : ""
  NIVEL ||--o{ LIVRO : ""
  LIVRO |o--o| LIVRO : "próximo"
  LIVRO ||--o{ TURMA : ""
  LIVRO ||--o{ ESQUEMA_AVALIACAO : "versões"
  ESQUEMA_AVALIACAO ||--o{ LACUNA : "colunas do boletim"
  LACUNA ||--o{ AVALIACAO : ""
  ESQUEMA_AVALIACAO ||--o{ CRITERIO : "soma 100"
  ANO_LETIVO ||--o{ TURMA : ""
  PROFESSOR ||--o{ TURMA : "titular"
  ESQUEMA_AVALIACAO ||--o{ TURMA : "congelado"
  TURMA ||--o{ TURMA_HORARIO : ""
  TURMA ||--o{ SUBSTITUICAO : ""
  PERCURSO ||--o{ VINCULO_TURMA : "histórico"
  TURMA ||--o{ VINCULO_TURMA : ""
  TURMA ||--o{ CHAMADA : ""
  CHAMADA ||--o{ PRESENCA : ""
  VINCULO_TURMA ||--o{ PRESENCA : ""
  TURMA ||--o{ AVALIACAO : ""
  CRITERIO ||--o{ AVALIACAO : ""
  AVALIACAO ||--o{ NOTA : ""
  PERCURSO ||--o{ NOTA : ""
  PERCURSO ||--o{ RESULTADO_ANUAL : "um por ano"
```

Ainda falta no projeto do banco, por ter sido pedido na validação:

| Assunto | O que falta |
| --- | --- |
| Matrículas | Contratos, modelos de mensalidade, cópia assinada e período de rematrícula |
| Reposições | Reposição ligada à falta justificada, com resultado |
| Painéis | Avisos e ajustes da TV; acesso por nome de usuário, sem pessoa da equipe |
| CCA Champions | Critérios e pontos por turma e semana |
| Conversation Club | Encontros e presença em cada um |
| Thematic Class | Dia, tema, unidades e os quatro valores de cada aluno; a avaliação guarda de qual Thematic Class veio |
| Cargo "Coordenador/Professor" | Cargo novo, com três permissões limitadas às próprias turmas |
| Gerador | Listas de materiais e pedidos de livros; PDF de cada livro, de cada prova e de cada gabarito, em armazenamento privado e cifrado (D87, D88, D118, D119) |
| Solicitações | Pedido, setor, situação e histórico de mensagens; aviso na hora para o setor (D89) |
| Turmas | Turma sem livro definido |
| Histórico | Boletins guardados junto com o documento emitido |

O que o banco garante e o que fica no serviço:

| Regra | Banco | Serviço |
| --- | --- | --- |
| Professor sem aulas sobrepostas | ✔ | ✔ mensagem clara |
| Um vínculo ativo por idioma; turma do mesmo idioma | ✔ | ✔ |
| Nota até o máximo; vale a maior entre as tentativas | ✔ | ✔ |
| Critérios ativos somam 100 | ✔ | ✔ |
| Código CCA único, imutável e sem reuso | ✔ | |
| Auditoria só aceita inserção | ✔ (e usuário do banco sem permissão de alterar) | |
| Vagas, disponibilidade, ausências, choque de horário do aluno | | ✔ com bloqueio de linha |
| Permissão e escopo | | ✔ |

## Autenticação

1. `POST /api/sessao` com e-mail e senha. A conta da TV usa nome de usuário no lugar do e-mail. A resposta de erro é a mesma para e-mail inexistente e senha errada.
2. Erro soma tentativa; na quinta, a conta é bloqueada e a direção é notificada.
3. Com 2FA ativo, a sessão fica pendente até o código TOTP.
4. Sessão criada com novo identificador, em cookie `HttpOnly`. Senha vencida ou redefinida leva direto à troca.
5. `GET /api/sessao` devolve usuário, permissões e preferências, e o frontend monta o menu com isso.

## Autorização

Cada endpoint declara a permissão exigida; endpoint sem declaração é recusado, e um teste percorre todos para conferir.
Com escopo `PROPRIAS_TURMAS`, a consulta já filtra por titular ou substituto vigente. Registro fora do escopo responde 404, para não revelar que existe.

## API

- REST em JSON sob `/api`. O contrato OpenAPI é `docs/api/openapi.json`, gerado do código e conferido por teste (D121). O servidor de produção não o publica.
- Listas paginadas: `?pagina=0&tamanho=20&ordem=nome`.
- Erros no formato Problem Details (RFC 9457), com `codigo` traduzível, `campos` e `correlacao`. Nunca há stack trace.

| Situação | HTTP |
| --- | --- |
| Dados inválidos | 400 |
| Sem sessão | 401 |
| Sem permissão | 403 |
| Não existe ou fora do escopo | 404 |
| Regra de negócio ou edição simultânea | 409 |
| Muitas tentativas | 429 |

## Auditoria e notificações

O serviço registra a auditoria na mesma transação da mudança: se uma falha, a outra não fica. Notificações são gravadas junto e enviadas por SSE só depois da confirmação.

## Anexos

Envio pela API, que valida tamanho, extensão e conteúdo real e passa o ClamAV antes de guardar. O arquivo fica cifrado em uma pasta do servidor (`CCA_ARQUIVOS`), fora do que é publicado (D107). Leitura só pela API, depois de checar a permissão no registro dono do anexo.

## Implantação

Um pacote por versão, com servidor e telas, levado do ambiente de teste para o oficial sem recompilar. Roda em um VPS com Ubuntu, sem contêiner (D146). As cinco últimas ficam disponíveis para reversão.
Mudanças de banco são sempre compatíveis com a versão anterior (primeiro adiciona, só depois remove), para que reverter a aplicação não exija restaurar o banco.

## Expansões

| Futuro | O que já está preparado |
| --- | --- |
| Idiomas, níveis, materiais, critérios | São dados, não código |
| Filiais | `unidade` em turmas e colaboradores |
| Portais externos | Usuário separado das pessoas; novo tipo de acesso e escopo "próprio aluno" |
| Financeiro | Novo módulo ligado a aluno e vínculo |
