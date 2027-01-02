# Guia do código

Para quem vai mexer no sistema sem ter participado da construção. A visão geral está em [ARCHITECTURE.md](../ARCHITECTURE.md);
o motivo de cada escolha, em [DECISIONS.md](../DECISIONS.md) (as referências D01, D02… são de lá).

## O que existe hoje

| Parte | Situação |
| --- | --- |
| Telas (`frontend/`) | Prontas, com dados simulados |
| Regras da escola | No servidor, em `backend/`. O link da equipe ainda usa a cópia que roda no navegador, em `frontend/src/mock/` |
| Telas com o servidor | Ensaio em `frontend/integrado/`: banco descartável, uma pessoa de cada cargo e os caminhos principais |
| Servidor (`backend/`) | Em construção na branch `claude/fase-6`: entrada, sessões, usuários, permissões, auditoria, livros, avaliações, professores, funcionários, alunos, responsáveis, ano letivo, turmas, frequência, calendário, planejamento, andamento do livro, notas, boletins e fechamento |
| Banco de dados | Projeto em `docs/modelo-inicial.sql`; só as tabelas de acesso e auditoria viraram migration |
| Hospedagem oficial | Não existe. O link da equipe é uma demonstração: cada aparelho guarda os próprios dados |

**A simulação não protege dados reais.** Não cadastre alunos de verdade antes do servidor.

## Rodar

Precisa do Node 22.22.3 ou mais novo.

```bash
cd frontend
npm ci
npm start
```

Abre em http://localhost:4200. Os dados ficam no `localStorage` do navegador, na chave `CCA_API_SIMULADA`.

O sistema abre só com o cadastro da escola. Para ver pessoas, turmas e notas fictícias, rode no console do navegador e entre de novo:

```js
localStorage.removeItem('CCA_API_SIMULADA'); // apaga o que foi cadastrado neste navegador
localStorage.setItem('CCA_EXEMPLOS', '1');
location.reload();
```

## Mapa das pastas

```text
frontend/
  public/i18n/        textos das telas: pt-BR.json, en.json, es.json
  src/app/
    app.routes.ts     todas as páginas e a permissão de cada uma
    config/           menu; ambiente.ts (simulação) e ambiente.producao.ts (sem simulação)
    core/             sessão, permissões nas rotas, erros, tema e idioma
    layouts/          menu lateral, topo e busca geral
    shared/           peças usadas por várias telas
    features/         uma pasta por módulo
  src/mock/           API simulada, com as regras da escola e os testes delas
  e2e/                testes de tela (Playwright)
  safari/             testes no motor do Safari, em tela de iPhone
  scripts/            conferência da produção, lista de emojis, servidor local da demonstração
  demonstracao/       cabeçalhos de segurança do link da equipe
docs/                 análise, design system, segurança, banco, este guia
site/                 site de divulgação: publico/ vai ao ar (contato.js tem os dados da escola; horario.js diz se está aberta; niveis.js tem o nível dos livros; fotos/ só com autorização, D103); os testes ficam fora dela
```

## O caminho de um clique

Exemplo: o professor muda a meta de páginas da turma.

1. A tela `features/andamento/andamento-turma.ts` chama `AndamentoService.gravarMeta()`.
2. `andamento.service.ts` faz `PUT /api/turmas/1/meta`. Só os serviços falam com a API.
3. `core/erros.ts` acompanha a chamada: qualquer falha vira `ErroApi`, com um `codigo` que tem texto em `erros.<codigo>`.
4. Com a simulação ligada, `src/mock/api-simulada.ts` responde no lugar do servidor:
   confere a sessão, passa por cada `rotas<Modulo>`, registra a auditoria e grava o banco.
5. `src/mock/andamento.ts` confere a permissão, aplica a regra e devolve os dados novos.
6. A tela mostra a resposta. Ela não recalcula a regra.

Na Fase 7 os passos 4 e 5 passam para o Spring Boot. As telas e os serviços continuam chamando os mesmos endereços.

## Módulos

Pasta em `src/app/features/` e onde ficam as regras em `src/mock/`.

| Módulo | Tela | Regras |
| --- | --- | --- |
| Entrada e minha conta | `login`, `conta` | `acessos.ts`, `usuarios.ts`, `totp.ts` |
| Dashboard, aniversariantes, alunos em risco | `painel` | `painel.ts`. No servidor, o módulo `dashboard`: `Dashboard` monta a página, `Graficos` os gráficos e `Periodo` os intervalos |
| Alunos, responsáveis, importação | `alunos` | `alunos.ts`, `planilha.ts` |
| Observações do professor | `alunos/anotacoes.ts` | `anotacoes.ts` |
| Matrículas e contratos | `matriculas` | `matriculas.ts`. No servidor, `RedatorDeContratos` confere e escreve, `Contratos` numera, assina e cancela, `Rematriculas` cuida do período. Texto e modelos: `configuracao/aplicacao/ContratoDaEscola` |
| Professores e funcionários | `equipe` | `equipe.ts` |
| Turmas e emojis | `turmas` | `turmas.ts`, `regras-turma.ts` |
| Horários | `horarios` (`organizar.ts` monta semana, dia e professor) | `turmas.ts` |
| Aulas, chamada e tarefa de casa | `frequencia` | `frequencia.ts`, `tarefas.ts` |
| Cronômetro da aula | `cronometro` (`janela-cronometro.ts` escolhe o tempo, `contagem.ts` é a tela cheia, `alarme.ts` é o som) | – (nada é gravado) |
| Reposições | `reposicoes` | `reposicoes.ts` |
| Andamento por páginas | `andamento` | `andamento.ts`, `paginas.ts` |
| Notas, recuperação e boletim | `avaliacoes` | `notas.ts`, `calculo-notas.ts` |
| Fechamento e troca de livro | `ano-letivo` | `ano-letivo.ts` |
| Planejamento de aulas | `planejamento` | `planejamento.ts` |
| Livros e critérios | `materiais` | `livros.ts` |
| Conversation Club | `clube` | `clube.ts`. No servidor, `Encontros` marca encontro e presença, e `LeituraDoClube` monta as telas; o valor dos pontos vem de `champions/aplicacao/ValoresDosPontos` |
| Thematic Class | `thematic` | `thematic.ts`. No servidor, `Thematics` marca os dias e lança, `LeituraDasThematics` monta as telas, e `avaliacoes/aplicacao/NotasDaThematic` leva a soma ao boletim |
| CCA Champions | `champions` (`champions.ts`, página inicial; `lancar.ts`, pontos da semana; `historico.ts`, com filtros, e `lista-pontos.ts`, de onde veio cada ponto), `tv/champions.*` (painel) | `champions.ts`. No servidor, `Pontuacao` junta todos os pontos e monta a classificação, `SemanasDoChampions` lança, e o clube e a Thematic Class entregam os deles por `PontosAutomaticos` |
| Painéis da TV | `tv` | `tv.ts`. No servidor, `paineis`: `TelaDaTv` monta o que a recepção vê, e `ControleDaTv` guarda ajustes e avisos |
| Calendário | `calendario` | `calendario.ts` |
| Comunicados e notificações | `comunicados`, `notificacoes` | `comunicados.ts`, `notificacoes.ts`, `avisar.ts`. O que falta ler e a ordem ficam em `comunicados/modelos.ts` (`paraLer`, `naFila`); a divisão por dia, em `notificacoes/por-dia.ts`. No servidor, um módulo avisa por `compartilhado/avisos/Avisos`; o que depende do dia implementa `AvisosDoDia` no próprio módulo |
| Relatórios | `relatorios` | `relatorios.ts`. No servidor, `TipoDeRelatorio` diz o que cada um exige, `Consulta` aplica os filtros e as classes `Sobre…` montam as tabelas. As contas vêm dos outros módulos (`NotasNosRelatorios`, `AulasNosRelatorios`, `Riscos`) |
| Declarações, certificado e histórico | `documentos` | `documentos.ts`. No servidor, `Redator` reúne o que cada documento atesta e `Documentos` numera e guarda |
| Gerador de documentos | `gerador` (uma folha por arquivo em `folhas/`) | `gerador.ts`. No servidor, `gerador`: `Gerador` monta o painel e cuida de materiais e pedidos de livro |
| Solicitação de Livro, em Materiais didáticos | `proximo-livro` (lista, janela do pedido, bloco da ficha e cartão do dashboard) | `proximo-livro.ts`. No servidor, `proximolivro` junta andamento, catálogo e pedidos; o pedido pago mora em `gerador` |
| Critérios do Espacio Joven | `materiais` | `PROVAS_ESPACIO` e `espacio` em `dados.ts`; a troca dos valores antigos, em `criterios-espanhol.ts` |
| Solicitações | `solicitacoes` (`modelos.ts` tem as regras, `campainha.ts` quando toca, `som.ts` o som, `cartao-solicitacoes.ts` o cartão) | `solicitacoes.ts`. No servidor, `solicitacoes`: `Solicitacao` diz quem vê e quem atende, e `Solicitacoes` confere o pedido e avisa |
| Páginas do livro em PDF | `gerador/paginas-do-livro.ts`, `gerador/paginas.ts` (regras), `gerador/montar-pdf.ts` (o PDF que se imprime), `materiais/provas-do-livro.ts` (as provas e os gabaritos no perfil), `gerador/ver-pdf.ts` e `gerador/janela-pdf.ts` (ver na tela) e `materiais/pdf-do-livro.ts` (envio) | `livros.ts` e `pdf-dos-livros.ts`. No servidor, `catalogo/PdfsDosLivros` guarda e abre, e `arquivos/Pdfs` recebe em pedaços |
| Mural e fotos | `mural`, `shared/foto-perfil.ts` | `fotos.ts`. No servidor: `arquivos` guarda, `alunos/ImagemDosAlunos` e `equipe/FotosDaEquipe` decidem quem pode, `mural` monta a página |
| Botão Voltar, acima do título | `shared/voltar.ts`, usado por `shared/cabecalho-pagina.ts` | D138 |
| Anexos | `shared/anexos.ts` | `arquivos.ts`. No servidor: `arquivos/aplicacao/Anexos`; módulo novo com anexos implementa `DonoDeAnexos` |
| Usuários e permissões | `usuarios` (`identificacao.ts` tem a regra do e-mail ou nome de usuário; `acessoTotal`, em `modelos.ts`, diz quem alcança tudo) | `usuarios.ts`. No servidor, `Cargo.total()` |
| Falhas do sistema | `falhas` (a página e o cartão do dashboard), `core/registro-de-erros.ts` (avisa e envia), `core/versao-nova.ts` (recarrega depois de uma atualização) | `falhas.ts`. No servidor, `monitoramento`: `Causa` diz o motivo provável; quem trata uma falha publica `FalhaInterna`. Causa nova pede texto `falhas.<CAUSA>_...` nos três idiomas |
| Segurança, auditoria, cópias, LGPD | `seguranca` | `acessos.ts`, `auditoria.ts`, `backups.ts`, `lgpd.ts`. No servidor, `backups` copia, ensaia e limpa; módulo que guardar arquivo em tabela nova entra em `ArquivosGuardados.CHAVES`. `lgpd` cuida dos pedidos e chama cada módulo; módulo novo com dado de aluno implementa `DadosPessoais` (`compartilhado/privacidade`) |
| Configurações | `configuracoes` | `configuracoes.ts`. No servidor, módulo `configuracao`: números e limites em `Numeros`, dados da escola em `Instituicao`, cabeçalho dos papéis em `Papel`. Idiomas ficam no `catalogo` |
| Dúvidas frequentes | `duvidas` (`perguntas.ts` tem os caminhos; textos em `public/ajuda`) | não tem |
| Tutorial guiado | `tutorial` (`passos.ts` tem as paradas) | não tem |

Dentro de cada módulo: `modelos.ts` tem os tipos, `*.service.ts` as chamadas, e os demais arquivos são telas e janelas.

## Onde está cada regra da escola

| Regra | Arquivo em `src/mock/` | Decisão |
| --- | --- | --- |
| Nota do critério, total, recuperação e média do livro | `calculo-notas.ts` (contas puras, sem tela nem banco) | D09 |
| Nota de workbook pelas tarefas: fez 1, em parte ½, não fez 0, sem conferir fica fora | `calculo-notas.ts`, `notaDasTarefas` | D60 |
| Vale a maior nota entre a prova e as recuperações | `notas.ts` | D09 |
| Quem é formando ou formado | `features/materiais/modelos.ts`, `ultimoDoCurso`; `turmas.ts`, `formaturaDe`. No servidor, `LivroResumo.ultimoDoCurso` e `LeituraDeTurmas.formatura` | D134 |
| Percentual de frequência e alerta | `frequencia.ts`; o limite de 70% fica em Configurações | |
| Falta justificada pode ser reposta e vira presença | `reposicoes.ts` | D66 |
| A turma é permanente e guarda um ciclo por livro | `turmas.ts`; `regras-turma.ts`, `ciclosDe` | |
| Conflito de professor, de aluno e de vaga | `turmas.ts` | |
| Fechamento em três etapas; aprovado segue, reprovado sai; escolha no último livro infantil | `ano-letivo.ts` | |
| Modelo e valores do contrato | `matriculas.ts`, `configuracoes.ts` | D68 |
| Busca pelo começo do nome, em todas as telas | `shared/buscar.ts`; no servidor, a do topo é `busca/aplicacao/Busca` | D86, D106 |
| Pontos do Champions por semana e critério | `champions.ts` | D70 |
| Pontos que vêm sozinhos: presença e nota da Thematic Class | `clube.ts` (`pontosDoClube`), `thematic.ts` (`pontosDaThematic`) | D74, D85 |
| Pontos da Conversation Club, calculados da presença | `clube.ts`, `pontosDoClube` | D74 |
| Botão que abre a turma | `features/turmas/botao-turma.ts` | – |
| Saudação do dashboard | `features/painel/saudacao.ts` | – |
| O que a coordenação que dá aula só faz nas próprias turmas | `features/usuarios/modelos.ts`, `DE_QUEM_DA_AULA` | D75 |
| Encontros no dashboard de quem os dá | `clube.ts`, `encontrosDoProfessor` | D74 |
| Critérios da Thematic Class e a soma no boletim | `features/thematic/modelos.ts`; `thematic.ts`, `levarAoBoletim` | D80 |
| Maior desconto que a secretaria pode dar | `matriculas.ts`, `dentroDoLimite`; no servidor, `RedatorDeContratos` | D148 |
| Quem mexe na conta de um administrador e o que pede a senha | `usuarios.ts`; no servidor, `acesso/aplicacao/Usuarios` | D148 |
| Quem precisa do próximo livro e o que o pedido guarda | `proximo-livro.ts`; no servidor, `proximolivro/aplicacao/ProximosLivros` e `gerador/aplicacao/ComprasDeLivros` | D149 |
| Livros e critérios que já vêm cadastrados | `dados.ts`, `livrosIniciais` | D61, D63, D69 |
| As 46 turmas e seus professores | `turmas-escola.ts` | D71 |

Critérios, pontos, mínimos, unidades e ordem dos livros são **dados**: mudam na tela Livros, sem programar.
Média padrão, vagas, limite de frequência, mensalidades e texto do contrato mudam em Configurações.

## Permissões

- Os nomes seguem `modulo:acao`, como `alunos:editar`. A lista completa é o `CATALOGO` de `features/usuarios/modelos.ts`.
- O que cada cargo recebe de início está em `CARGOS_PADRAO`, em `src/mock/dados.ts`. A direção tem tudo e muda os outros em Usuários.
- O alcance é `TODOS` ou `PROPRIAS_TURMAS`. Registro fora do alcance responde 404, para não revelar que existe.
- A conta da TV (`PAINEL`) só alcança os endereços de `DA_TV`, em `api-simulada.ts`.
- São três camadas: a rota usa `exigePermissao`, o botão some com `sessao.pode()`, e a API confere de novo. **Só a última protege.**
- `permissoes-api.spec.ts` tem a tabela de quem pode cada operação (Direção, Coordenação, Secretaria, Professor e TV). Ela é a base do teste do servidor.

## Receitas

### Mudar um texto

Edite a mesma chave nos três arquivos de `public/i18n`. Um teste falha se faltar em algum.
Contrato, declarações e certificado são só em português, de propósito (D40).

### Criar uma tela

1. Pasta em `src/app/features/<modulo>/`, com `modelos.ts`, serviço e tela.
2. Rota em `app.routes.ts`, com `exigePermissao`.
3. Item em `config/menu.ts`. O `id` é a chave do nome (`modulos.<id>`) e o começo da permissão (`<id>:ver`).
4. Textos nos três idiomas.
5. Estados de carregando, vazio e erro com `cca-estado`.
6. Teste em `e2e/`, com `semProblemas(page)`, que confere acessibilidade e rolagem lateral, e fluxo em `safari/testes.cjs`.

### Criar uma operação da API

1. Método no serviço do módulo.
2. Tratamento em `rotas<Modulo>`: primeiro `exigir('permissao')`, depois a regra. Recuse com `Falha(status, codigo)`.
3. Texto do código em `erros.<codigo>`, nos três idiomas.
4. Linha na tabela de `permissoes-api.spec.ts`. **Nada avisa se você esquecer:** a operação fica sem teste de permissão.
5. Teste da regra em `src/mock/<modulo>.spec.ts`.

### Guardar um dado novo

1. Campo na interface `Banco`, em `dados.ts`, com valor inicial em `bancoDeExemplos`.
2. Aumente `VERSAO_BANCO` e trate em `migrar` quem já tem dados guardados. **Sem isso, a equipe perde o que cadastrou.**
3. Coleção nova entra em `COLECOES`, em `auditoria.ts`, para as mudanças ficarem registradas.
4. Se tiver dado de pessoa, inclua na exportação e na anonimização de `lgpd.ts`.
5. Veja se `sem-exemplos.ts` precisa tirar os exemplos novos e se `turmas-de-teste.ts`, que enche o link da equipe, precisa deles.

### Criar uma permissão

`CATALOGO` (com o texto em `permissoes.<código>`), `CARGOS_PADRAO` e a tabela de `permissoes-api.spec.ts`.
Quem já tem dados guardados só recebe a permissão por `migrar`.

### Criar um relatório ou uma folha do gerador

- Relatório: definição em `RELATORIOS` (`features/relatorios/modelos.ts`) e os dados em `src/mock/relatorios.ts`.
- Folha: arquivo em `features/gerador/folhas/`, tipo em `TIPOS_FOLHA` (`base.ts`) e campos em `PARTES` (`preencher.ts`).

## Antes de entregar uma mudança

```bash
npx prettier --write src e2e safari/*.cjs public/i18n/*.json
```

```bash
npm test
```

```bash
npm run e2e -- --trace off
```

```bash
npm run safari
```

```bash
npm run build
```

O último também confere que a versão oficial saiu sem a simulação e sem as contas de teste. Como rodar só uma parte: [TESTING.md](../TESTING.md).
A publicação no link da equipe está em [DEMONSTRACAO_ONLINE.md](DEMONSTRACAO_ONLINE.md).

## Cuidados

- **Não compile nem edite `src`, `e2e` ou `safari` com uma bateria de testes rodando:** a página recarrega e testes bons falham.
- O link da equipe bloqueia endereços de fora (`demonstracao/_headers`). Fonte, imagem ou script externo não carrega; ponha o arquivo no projeto.
- O navegador guarda poucos megabytes. As fotos são reduzidas; cada anexo pode ter até 10 MB, mas o navegador pode encher antes disso.
- Botões de filtro com quantidade: `shared/filtro-rapido.ts`. Tempo escrito ("há 5 minutos", "ontem"): `shared/quando.ts`.
- Dinheiro anda em centavos inteiros (`shared/dinheiro.ts`), e datas em texto `AAAA-MM-DD`.
- A turma muda de livro. Para notas, aulas e boletins, escolha o ciclo com `cicloNaData` ou `porChave`; não use direto o livro atual.
- Não ponha dado pessoal em endereço, log ou mensagem de erro (`docs/SEGURANCA.md`).
- O repositório está público. Nunca envie senha, chave ou dado real de aluno.
- A branch `main` ainda tem a versão antiga, em Django.

## Carga e ataque

- `frontend/carga/`: `gravar.mjs` anota os pedidos que cada tela faz, e `rodar.mjs` repete com 50 pessoas (D130). `ServidorDeEnsaio` com `-Dcarga=true` monta a escola fictícia de 1.000 alunos.
- `frontend/ataque/adulterar.mjs`: adultera os envios guardados no ensaio com `ENVIOS=arquivo` em `integrado/site.mjs` (D131). Só contra o servidor de testes: ele apaga e estraga dados.
- `seguranca/analisar.sh`: procura falhas conhecidas no código; `.github/workflows/seguranca.yml` roda isso, as bibliotecas e os testes de segurança a cada envio (D148).
- Rota nova entra sozinha em `DadoAlheioTest`, que tenta cada uma com cada cargo e com a turma de outra pessoa.
- `compartilhado/memoria/Memoria.java`: guarda as contas da escola toda. Quem criar uma conta nova ali precisa que toda gravação que a muda esteja em uma transação.
- `shared/numeros-situacao.ts`: os três números de Solicitações e de Falhas do sistema. `shared/grafico.ts` tem barras, colunas e linha.
- `frontend/manual/`: gera o manual de cada cargo (D147). `conteudo.ts` tem os textos e os números sobre as telas; `gerar.spec.ts` tira as fotos, lê as dúvidas e monta o PDF.
