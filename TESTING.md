# Testes

## Como rodar

Dentro de `frontend/`:

| O quê | Tudo | Só uma parte |
| --- | --- | --- |
| Regras e componentes | `npm test` | `npx ng test --watch=false --include='src/mock/notas.spec.ts'` |
| Telas no Chromium | `npm run e2e -- --trace off` | `npx playwright test e2e/login.spec.ts --project=celular --trace off` |
| Motor do Safari | `npm run safari` | `npm run safari` uma vez e depois `node safari/rodar.cjs login` |
| Telas oficiais com o servidor | `bash integrado/rodar.sh` | `bash integrado/rodar.sh -g "acesso novo"` |

- Os testes de tela ligam `CCA_EXEMPLOS`, que carrega pessoas e turmas fictícias. A escola não vê esses dados.
- `so-da-escola.spec.ts` e `sem-exemplos.spec.ts` testam só o cadastro da escola, sem alunos (`CCA_EXEMPLOS` com o valor `escola`).
- `turmas-de-teste.spec.ts` testa o que o link da equipe abre: o cadastro da escola e uma turma de teste por livro.
- `permissoes-api.spec.ts` confere cada operação com cada cargo.

## Fase 8, 31/12/2026

Versão `981ae61`, publicada no link da equipe, com uma bateria de cada vez:

| Bateria | Resultado |
| --- | --- |
| Servidor | 445, sem falhas |
| Regras das telas | 598, sem falhas |
| Telas no Chromium: computador, tablet e celular | 695 passaram e 1 pulado de propósito |
| Motor do Safari | 80, sem falhas |
| Telas oficiais com o servidor | 41, sem falhas, e 4 no motor do iPhone |
| Bibliotecas | Nenhuma vulnerabilidade conhecida nas 109 do servidor nem nas das telas |

- **Carga (D130):** 1.000 alunos, 50 pessoas ao mesmo tempo e 2 processadores. Metade dos pedidos em até 55 ms, 95% em até 0,8 s e o pior em 1,2 s. A meta é 2 s (D77). Se as 50 entrarem no mesmo instante, a primeira tela pode levar cerca de 4 s.
- **Ataque (D131):** cerca de 150 mil pedidos do OWASP ZAP, como direção e como professor, sem falha média ou alta. Outros 19.156 envios adulterados, sem erro interno nem dado vazado depois das correções.
- **Ainda não testado:** iPhone, Android, Windows e Firefox de verdade, leitor de tela, TV, impressora, PDF de livro de verdade e o servidor contratado. Ficam para as fases 9 e 10.

## Integração, 31/12/2026

Primeira parte da Fase 7 (D124): 20 testes das telas oficiais com o servidor de verdade, no Chromium em tamanho de computador, sem falhas. Cobrem ano letivo, aluno, turma, chamada, correção, notas, boletim, planejamento, comunicado com anexo, solicitação, Conversation Club, Thematic Class, foto, planilha, documento, contrato, PDFs, acesso novo, configurações, TV, relatório, busca, backup, LGPD, auditoria e sessões. Servidor: 415 testes, sem falhas. Regras das telas: 572.

Segunda parte (D125), com o servidor de verdade:
- 32 testes no Chromium, em tamanho de computador, sem falhas. Entraram calendário, permissões mudadas na hora, duas etapas, ficha de professor, ausência, substituição, livro novo, reposição, recuperação, fechamento do livro pelos três cargos, pontos do CCA Champions, aviso na TV, rematrícula, contrato cancelado, autorização de imagem, desistência e anonimização, e o aviso que chega na hora.
- Motor do Safari, em https, com o cookie seguro: 3 percursos em tamanho de iPhone e de iPad, com acessibilidade e o aviso na hora. `bash integrado/rodar.sh --iphone`.
- Formulários: 523 envios gravados durante os 229 testes de demonstração, em 126 das 149 rotas que gravam, comparados com o contrato do servidor por um script temporário. Nenhum campo recusado depois da correção da anonimização. As outras rotas foram conferidas no ensaio ou no código.
- Listas inteiras, com 5 anos de uso (5.000 contratos, 10.000 documentos e 10.000 solicitações): até 0,4 s e 114 KB, compactadas.
- Servidor: 418 testes, sem falhas. Regras das telas: 574, sem falhas.

O teste "aluno de outra pessoa não aparece" da busca procurava um nome que não existia nos exemplos e não provava nada. Agora procura um aluno que existe.

**Ainda não testado com o servidor:** aparelho Android, iPhone de verdade e antivírus de verdade (o ensaio usa um de teste).

## Validação da escola, 30/12/2026

Servidor, revisão final da Fase 6 (31/12/2026, D121): 413 testes, sem falhas, com o contrato da API e a volta por todas as rotas como professor de outra turma. Bibliotecas: 109 do servidor e as das telas, nenhuma vulnerabilidade conhecida.

Última versão publicada no link da equipe (31/12/2026, `6845355`): 572 testes de regras. Telas: 683 passaram e 1 pulado, em computador, tablet e celular, na versão sem a folha por turma (D123); com ela, os testes do gerador, das provas e dos livros passaram (71 e 1 pulado). iPhone: 78 de 79; o que falhou, do fechamento do Guess What, saía da tela antes de salvar, foi corrigido no teste e passou. Com a folha, os 7 testes ligados a ela também passaram no iPhone.

Versão anterior publicada (31/12/2026, `9dc619a`), com a opção de mostrar a idade nos painéis da TV (D116): 541 testes das regras, 662 no Chrome (1 pulado), 77 no Safari e 377 no servidor, sem falhas.

Versão anterior publicada no link da equipe (30/12/2026, `efa642a`), em que professor com substituição marcada não pode ser desativado (D98): 534 testes das regras, 656 no Chrome (1 pulado) e a bateria do Safari, sem falhas.

Versão anterior publicada no link da equipe, com o som das solicitações também no botão que o liga e desliga (D89):

| Verificação | Resultado |
| --- | --- |
| Regras (`npm test`) | 524 aprovados |
| Navegador, computador, tablet e celular | 653 aprovados e 1 pulado |
| Motor do Safari | 76 aprovados |

Na bateria completa, um teste da Conversation Club falhou uma vez, no computador: o encontro foi salvo sem o tema. Ao terminar de abrir, cerca de 0,13 s depois de aparecer, a janela leva o cursor ao primeiro campo, e o robô digitou o tema antes disso. Uma pessoa não digita tão rápido. O teste passou a esperar o cursor e foi repetido, sem falha.

O som é conferido pelas notas que o navegador manda tocar. Ninguém ouviu ainda em um computador da escola.

Em uma bateria mais antiga, "observações do professor" falhou no celular porque o contraste foi medido com o aviso ainda surgindo. `semProblemas` agora espera até não haver animação em curso.

As falhas antigas foram revistas: nenhuma continua aberta. Cinco testes que tinham falhado em um só aparelho foram repetidos, 50 execuções no tablet e no celular, sem falha. A causa exata de uma delas, a sugestão de aluno que não apareceu a tempo na Conversation Club, não foi descoberta.

Não testado: Windows, impressão em papel, Firefox, leitor de tela real, TV de verdade. No iPhone físico, a escola abriu a tela de entrada; o resto não foi conferido.
O servidor completo, a hospedagem oficial e a restauração de cópias ainda não existem para testar.

## Site de divulgação, 30/12/2026

Na raiz do projeto: `node site/teste.cjs` e `node site/teste-safari.cjs`.

| Verificação | Resultado |
| --- | --- |
| Chromium em 1366, 1301, 1300, 768 e 360 px: largura, links, menu, formulário, painéis do aluno e do colaborador com e sem endereço, sugestão de curso, cabeçalho ao rolar, mapa e horários, nível dos 20 livros, botões do WhatsApp, botões Natural e Lento com som de teste, aviso quando o áudio falha, áudio aceito com a proteção do site ligada, mensagem do WhatsApp, acessibilidade (axe) e política de segurança | Aprovado |
| Motor do Safari em 390 px: largura, letra, menu, formulário e acessibilidade | Aprovado |

Site e sistema juntos (`site/teste-juntos.cjs`), em 1366 e 390 px, cada um no seu endereço (domínio e subdomínio `portalcolaborador`), com e sem www: menu, login, dashboard, quatro telas internas, imagens e volta com a sessão aberta. Aprovado.

Não testado: iPhone físico, envio a um WhatsApp real e as gravações das frases, que ainda não existem (no motor do Safari o teste confere o arquivo pedido, não o som).

## Segurança, 28/12/2026

| Verificação | Resultado |
| --- | --- |
| Regras (`npm test`) | 264 aprovados, com arquivos disfarçados, macro e dados pessoais em erros |
| Navegador, computador, tablet e celular | 354 aprovados |
| Motor do Safari | 44 aprovados |
| Dependências (`npm run seguranca`) | 0 vulnerabilidades conhecidas |
| Modelo do banco no PostgreSQL 16 | Aceito; o registro de acessos recusou alteração |

As proteções do servidor ainda não existem e não foram testadas. Situação de cada requisito em `docs/SEGURANCA.md`.

## Fase 4, relatórios (28/12/2026)

| Verificação | Resultado |
| --- | --- |
| Unitários (`npm test`) | 242 aprovados |
| Navegador (`npm run e2e`) | 354 aprovados: 118 fluxos em computador, tablet e celular, no Chromium |
| Motor do Safari, em tela de iPhone | 44 aprovados |
| Build de produção | Sem código de simulação |
| Excel | Arquivo baixado e lido de volta: mesmas linhas, com números e datas |
| PDF | Visual dos documentos, em A4 deitado. Uma página por folha, sem linha cortada. Testado também com 327 linhas, em 15 páginas |

Não testado: impressão em papel, iPhone físico, Excel instalado, Firefox, leitor de tela real.

## Fase 4, fotos de perfil e mural (28/12/2026)

| Verificação | Resultado |
| --- | --- |
| Unitários (`npm test`) | 212 aprovados |
| Navegador (`npm run e2e`) | 333 aprovados: 111 fluxos em computador, tablet e celular, no Chromium |
| Motor do Safari, em tela de iPhone | 43 aprovados |
| Build de produção | Sem código de simulação |
| Modelo do banco em PostgreSQL 16 vazio | Criado sem erros |

A verificação de páginas procurava textos também em opções de filtros fechados, que ficam escondidas, e falhou no mural. Agora só considera o que aparece.

Não testado: câmera e iPhone físico, impressão em papel, Firefox, leitor de tela real.

## Fase 4, documentos acadêmicos (28/12/2026)

| Verificação | Resultado |
| --- | --- |
| Unitários (`npm test`) | 205 aprovados |
| Navegador (`npm run e2e`) | 324 aprovados: 108 fluxos em computador, tablet e celular, no Chromium |
| Motor do Safari, em tela de iPhone | 42 aprovados |
| Build de produção | Sem código de simulação |
| Modelo do banco em PostgreSQL 16 vazio | Criado sem erros |
| PDF | Uma página A4 por documento, também com nome longo, textos no limite e histórico de 12 livros |

Não testado: impressão em papel, iPhone físico, Firefox, leitor de tela real.

## Fase 4, usuários, permissões e configurações (28/12/2026)

| Verificação | Resultado |
| --- | --- |
| Unitários (`npm test`) | 196 aprovados |
| Navegador (`npm run e2e`) | 308 aprovados e 1 reprovado, no Chromium |
| Motor do Safari, em tela de iPhone | 41 aprovados |
| Build de produção | Sem código de simulação |

O teste reprovado mostrou um defeito do dashboard: mover um cartão logo depois de arrastar outro embaralhava a ordem. Corrigido na etapa de documentos, em que a bateria completa passou.

## Fase 4, comunicados e notificações (28/12/2026)

| Verificação | Resultado |
| --- | --- |
| Unitários (`npm test`) | 175 aprovados |
| Navegador (`npm run e2e`) | 270 aprovados: 90 fluxos em computador, tablet e celular, no Chromium |
| Motor do Safari, em tela de iPhone | 38 aprovados |
| Build de produção | Sem código de simulação |
| Modelo do banco em PostgreSQL 16 vazio | Criado sem erros |

Na primeira rodada do Safari, um fluxo falhou com a página em branco. A causa era o próprio teste, que pedia a página nova antes de a anterior sair; corrigido, o fluxo passou 10 vezes seguidas.
Não testado: iPhone físico, Firefox, leitor de tela real.

## Fase 4, andamento por páginas (28/12/2026)

| Verificação | Resultado |
| --- | --- |
| Unitários (`npm test`) | 159 aprovados |
| Navegador (`npm run e2e`) | 258 aprovados: 86 fluxos em computador, tablet e celular, no Chromium |
| Motor do Safari, em tela de iPhone | 36 aprovados |
| Build de produção | Sem código de simulação |

O botão "Abrir aula", na lista de aulas da turma, não abria a data escolhida desde a etapa de frequência. Corrigido, com teste nos dois motores.
Não testado: iPhone físico, Firefox, leitor de tela real.

## Fase 4, calendário acadêmico (28/12/2026)

| Verificação | Resultado |
|---|---|
| Regras (Vitest) | 148 aprovados |
| Chromium, computador, tablet e celular | 243 fluxos: 237 na bateria completa e 6 depois de tirar do teste a dependência da data do dia, em nova execução |
| Motor do Safari | 34 fluxos aprovados |

## Links como botões (28/12/2026)

| Verificação | Resultado |
|---|---|
| Regras (Vitest) | 128 aprovados |
| Chromium, computador, tablet e celular | 231 fluxos: 228 na bateria completa e 3 depois de apontar o teste para a nova lista de aulas, em nova execução do arquivo |
| Motor do Safari | 31 fluxos: 30 na bateria completa e 1 depois do mesmo ajuste |
| Build de produção | Aprovado, sem código de simulação |

## Fase 3, dashboard e alertas (28/12/2026)

| Verificação | Resultado |
|---|---|
| Regras (Vitest) | 128 aprovados |
| Chromium, computador, tablet e celular | 231 fluxos: 228 na bateria completa e 3 depois de ajustar o texto procurado no teste, em nova execução do arquivo |
| Motor do Safari | 31 fluxos aprovados, incluindo gráficos, personalizar e restaurar |
| Build de produção | Aprovado, sem código de simulação |

No Safari, a ordem dos cartões foi testada pelos botões; o arrastar foi testado só no Chromium, com mouse. Não testado: iPhone físico, Firefox e leitor de tela real.

## Fase 3, planejamento de aulas (28/12/2026)

| Verificação | Resultado |
|---|---|
| Regras (Vitest) | 115 aprovados |
| Chromium, computador, tablet e celular | 210 fluxos aprovados; 3 deles depois de corrigir o texto esperado no teste, em nova execução do arquivo |
| Motor do Safari | 30 fluxos aprovados, incluindo planejar, comentar e pedir ajuste |
| Modelo do banco | 62 tabelas criadas em PostgreSQL 16 |

Não testado: iPhone físico, Firefox e leitor de tela real.

## Executados na Fase 3, turma permanente (28/12/2026)

| Verificação | Resultado |
| --- | --- |
| Unitários | 106 aprovados, incluindo mudança de livro, virada do ano, livro refeito, fim do curso e reabertura de livro anterior |
| Navegador | 201 aprovados: 67 fluxos em computador, tablet e celular, no Chromium |
| Motor do Safari | 29 fluxos aprovados, incluindo mudança de livro e escolha do emoji |
| Build de produção | Aprovado, sem código de simulação |
| Modelo do banco | Carregado sem erro no PostgreSQL 16 |

O fechamento na tela foi testado com o livro encurtado para uma prova. Um iPhone físico não foi testado.

## Executados na Fase 3, ano letivo (28/12/2026)

| Verificação | Resultado |
| --- | --- |
| Unitários | 101 aprovados, 15 deles de ano letivo, unidades opcionais e mínimos por livro |
| Navegador | 198 aprovados: 66 fluxos em computador, tablet e celular, no Chromium |
| Motor do Safari | 28 fluxos aprovados, incluindo fechamento, reabertura e datas do ano |
| Build de produção | Aprovado, sem código de simulação |

O fechamento foi testado com o livro encurtado para uma prova. Um iPhone físico não foi testado.

## Executados na Fase 3, avaliações e notas (28/12/2026)

| Verificação | Resultado |
| --- | --- |
| Unitários | 86 aprovados, 23 deles de notas |
| Navegador | 186 aprovados: 62 fluxos em computador, tablet e celular, no Chromium |
| Motor do Safari | 27 fluxos aprovados, incluindo lançamento, recuperação e boletim |
| PDF do boletim | Uma página A4 com 8 e com 12 provas, conferido no Chromium |
| Build de produção | Aprovado, sem código de simulação |

A impressão pelo Safari não foi testada: o motor usado aqui não gera PDF.

## Executados na Fase 3, frequência (28/12/2026)

| Verificação | Resultado |
| --- | --- |
| Unitários | 63 aprovados, 14 deles das regras de frequência |
| Navegador | 162 aprovados: 54 fluxos em computador, tablet e celular, no Chromium |
| Build de produção | Aprovado, sem código de simulação |

A verificação de telas passou a medir também se algo sai da borda dos cartões.
Não testado: iPhone físico, Firefox e leitor de tela real.

### Safari (28/12/2026)

24 fluxos aprovados no WebKit 2.52, o motor do Safari, em versão Linux: todas as telas em claro e escuro, em 320, 390, 440 px e deitado, com acessibilidade, sobra lateral, campos que dariam zoom e erros do navegador. Rodar com `npm run safari` (Ubuntu, com `webkit2gtk-driver` e `xvfb`).

Corrigido: nome do aluno em cima da linha na chamada; data vazia mostrando a data de hoje; campo de arquivo saindo do cartão; ajuda de duas linhas por cima do campo seguinte; aviso de "salvo" cobrindo o último botão.

Não é o Safari do iPhone: teclado virtual, seletor de data do iOS, toque e barra de endereço só se confirmam no aparelho. O download da planilha foi conferido pelo arquivo gerado, não pelo salvamento.

## Executados na Fase 3, turmas e horários (27/12/2026)

| Verificação | Resultado |
| --- | --- |
| Unitários | 49 aprovados, 16 deles das regras de turma e 2 da posição das aulas na grade |
| Navegador | 132 aprovados: 44 fluxos em computador, tablet e celular, no Chromium |
| Build de produção | Aprovado, sem código de simulação |

Não testado: Safari, Firefox, aparelhos físicos e leitor de tela real.

## Executados na Fase 3, pessoas (27/12/2026)

| Verificação | Resultado |
| --- | --- |
| Unitários | 31 aprovados |
| Navegador | 99 aprovados: 33 fluxos em computador, tablet e celular, no Chromium |
| Build de produção | Aprovado, sem código de simulação |

Não testado: Safari, Firefox, aparelhos físicos, leitor de tela real e uma planilha feita no Excel (as dos testes são geradas por biblioteca).

## Executados na Fase 3, livros (27/12/2026)

| Verificação | Resultado |
| --- | --- |
| Unitários | 19 aprovados, com as lacunas e critérios informados pela escola |
| Navegador | 54 aprovados: 18 fluxos em computador, tablet e celular, no Chromium |
| Modelo do banco | 60 tabelas, 24 verificações aprovadas |

O teste de rolagem horizontal passou a medir também a área de conteúdo: antes não via a prévia do boletim saindo do cartão no celular.

## Executados na Fase 2 (27/12/2026)

| Verificação | Resultado |
| --- | --- |
| Unitários (`npm test`) | 15 aprovados: traduções completas, regras simuladas, menu por cargo, tabela |
| Navegador (`npm run e2e`) | 45 aprovados: 15 fluxos em computador, tablet e celular, no Chromium |
| Acessibilidade (axe, WCAG 2.2 A e AA) | Sem violações em 7 telas, temas claro e escuro, nos três tamanhos |
| Build de produção | Sem código de simulação |
| Modelo do banco revisado | 60 tabelas, 21 verificações aprovadas |

Não testado: Safari/iPhone e Firefox, leitor de tela real, aparelhos físicos. O axe cobre só parte da WCAG.

## Executados na Fase 1 (27/12/2026)

| Verificação | Resultado |
| --- | --- |
| Criação do modelo em PostgreSQL 16 vazio | Aprovado, 61 tabelas |
| 18 verificações de regra no banco (abaixo) | 18 aprovadas |
| Angular 22.3 com Material, Transloco, ECharts, FullCalendar e Gridster importados juntos | Compila. O build acusou só o limite de tamanho (1,14 MB contra 1 MB), motivo da carga por rota |
| Spring Boot 4.2.1 com Web, Security, JPA, Validation e Flyway em Java 21 | Compila. Não foi iniciado nem ligado ao banco |
| Contraste das cores | Todos os pares usados atingem WCAG AA |

Regras verificadas no banco:
- **Recusou:** professor em duas turmas no mesmo horário; aula no domingo; aluno em duas turmas do mesmo idioma; percurso de espanhol em turma de inglês; nota acima do máximo; esquema ativo somando 75; mudança que levaria um esquema ativo a 99; alteração e exclusão de auditoria.
- **Aceitou:** aulas em sequência sem sobreposição; conflito com exceção autorizada; troca de titular levando os horários; recuperação menor sem rebaixar a nota; recuperação maior substituindo; esquema em rascunho incompleto; códigos em sequência; código imutável e sem reuso; código CCA10000 após CCA9999.

Foram rodadas por um script temporário, que não está no repositório. Na Fase 6 passam a ser testes de integração permanentes.
Os testes da v1 em Django não foram executados, porque nada nela mudou.

## Estratégia

| Camada | Ferramenta | Cobre |
| --- | --- | --- |
| Unidade, frontend | Vitest | Componentes, formulários, permissões, chaves de idioma |
| Fluxo, frontend | Playwright e axe | Rotina de cada cargo; celular, tablet e computador; acessibilidade |
| Unidade, backend | JUnit | Notas, recuperação, frequência, progressão |
| Integração, backend | Spring Boot Test e PostgreSQL real | API, transações, concorrência, migrations |
| Arquitetura | ArchUnit | Limites entre módulos |
| Autorização | Matriz cargo × endpoint | Todo endpoint, nos quatro cargos |
| Operação | Scripts em `infra/` | Backup, restauração, reversão |

Casos acadêmicos obrigatórios: média 59,99 e 60; recuperação menor e maior; critério sem nota; dois idiomas com resultados opostos;
transferência no meio do ano; reabertura após o fechamento; último nível; retorno de aluno; duas pessoas ocupando a última vaga ao mesmo tempo.

## Servidor (Fase 6)

`cd backend && mvn test`. Liga um PostgreSQL de verdade, com os dois usuários da produção, e fala com o servidor por HTTP, com cookies.
Cobre entrada, bloqueio com tentativas simultâneas, sessões, duas etapas (exemplos da RFC 6238), usuários, permissões de todas as rotas com cada cargo, auditoria, limites do usuário do banco, dados pessoais no registro e regras de arquitetura.

Roda em três processos, cada um com o próprio banco, em pouco mais de um minuto.

Em 31/12/2026, 541 testes das regras das telas e 406 do servidor passaram, sem falha. Inclui livros e avaliações iguais aos das telas, equipe, ausências, conta da TV, alerta de muitas fichas abertas, alunos, cadastros simultâneos, responsáveis, anotações e planilhas. Também turmas, conflitos, última vaga disputada ao mesmo tempo, substituto que só vê a turma no período, ficha reduzida do professor e importação de mil alunos (cerca de 6 segundos para gravar no ambiente de testes), chamada, correções, tarefa e reposições; eventos, feriados e recessos, planos de aula (inclusive gravados ao mesmo tempo), páginas e meta do livro.

Notas e fechamento: os pontos e o mínimo dos 20 livros contra a tabela da escola, unidade por unidade no Espacio Joven; limites de 59,99 e 60 e de 15,99 e 16; recuperação menor, maior e desfeita; critério sem nota; nota pelas tarefas; transferência no meio do livro; entrada atrasada; três pessoas na mesma nota ao mesmo tempo; acesso à turma de outro professor; etapas por cargo; reprovado, turma inteira reprovada, último livro e correção depois de confirmado.

Comunicados e notificações: agendado invisível até o dia, quem publica e quem vê as leituras, nova confirmação quando o texto muda, exclusão; cada aviso com quem recebe e quem não recebe, baixa, retirada, tipo desligado, seis consultas ao mesmo tempo sem aviso repetido, avisos de outra pessoa inacessíveis e ação que falha sem deixar aviso.

Configurações e documentos: só a direção muda; dados, limites e logo recusados, inclusive arquivo que diz ser imagem e não é; seis mudanças ao mesmo tempo sem perder o histórico; idioma e nível em uso que não saem; número seguinte, ano novo e oito emissões ao mesmo tempo sem repetir número; matrícula, frequência e certificado recusados quando não há o que atestar; certificado que perde a validade quando o livro é reaberto; boletim do histórico igual ao da tela; segunda via igual depois de mudar nota, nome e dados da escola; emitido que a aplicação não consegue mudar nem apagar.

Relatórios: colunas, tipos e permissões dos 16 iguais aos das telas, conferidos dos dois lados; frequência, médias e aulas sem plano iguais às das outras telas; falta reposta; troca de turma; recuperação; livro fechado; motivos de risco; aula de substituto; dia sem chamada; filtros sem sentido recusados; nome procurado e motivo de ausência que não aparecem onde não devem.

Dashboard e busca: riscos iguais aos do relatório; mês passado refeito pelo histórico; médias, frequência e aprovação por período e filtro; professor só com as turmas dele; aniversário sem o ano; partes vazias sem permissão; escolhas de cada pessoa; busca pelo começo do nome.

Arquivos: programa disfarçado, macro, pacote que cresce demais, vírus, antivírus fora do ar, arquivo mexido no disco, limite de envios, anexo só para quem vê o registro, foto sem dados escondidos, autorização de imagem e mural.

Matrículas e contratos: texto e modelos iguais aos das telas; conta dos valores; mensalidade do modelo mesmo com outro valor na chamada; menor sem responsável e CPF inválido; três emissões ao mesmo tempo; número que não se repete depois de cancelar; contrato que a aplicação não consegue reescrever nem apagar; período de rematrícula; cópia assinada fechada para o professor; exportação e anonimização do aluno e do responsável.

Conversation Club: um aluno por vez e quatro marcações ao mesmo tempo; valor dos pontos fixado na primeira presença; turma do idioma do encontro; horário repetido, data futura e mudança depois da presença; professor só com os encontros dele; dashboard, auditoria, cópia dos dados e idioma em uso.

Thematic Class: soma em todas as unidades; um quarto dos pontos por critério, em Interchange e Guess What; média com outra nota; nota que só muda nela; troca de unidade; recuperação que não se perde; três pessoas na mesma nota ao mesmo tempo; valor fixado do Champions; feriado, dia repetido e várias turmas; calendário; alcance do professor e da secretaria; livro finalizado e turma que mudou de livro.

CCA Champions: lançar de novo corrige; trimestres separados do geral; empate; valor fixado; forma de pontuar removida; pontos do clube e da nota que mudam junto com a origem e não somam duas vezes; histórico com o mesmo total da classificação; professor só nas turmas dele; quem saiu da turma; auditoria por aluno, cópia dos dados e aluno anonimizado.

Painéis da TV: a conta da TV só alcança a tela e as fotos dela; aniversariantes com dois nomes, com a idade só quando a opção está marcada; foto de aluno só com autorização valendo e no mês dele; eventos internos e de uma turma só que não saem; aviso só no período; limites de tempo; quem pode mudar; auditoria.

Medição de 31/12/2026, com 1.000 alunos, 50 turmas, 100 encontros, 400 Thematic Classes e um ano de lançamentos, no ambiente de testes: a tela da TV respondeu em até 0,33 segundo, a semana do Champions em até 0,27 e o histórico geral em até 0,46. A meta é 2 segundos (D77). Foi uma pessoa por vez; o teste com 50 é da Fase 8.

LGPD: prazo e conclusão dos pedidos, só a direção, cópia sem dados de outra pessoa, senha errada contando para o bloqueio. Depois de anonimizar, o teste procura no banco inteiro o nome atual, o antigo, CPF, telefone e textos do aluno, e confere que notas e dados dos outros ficaram.

Backups: a cópia abre igual em vários tamanhos e não abre cortada, alterada, com pedaço trocado ou com sobra; nada legível no arquivo; anexo sumido ou estragado vira alerta; falha fica registrada e não deixa pedaço; uma por vez; só a direção. A restauração volta com os mesmos registros, permissões e arquivos; cópia estragada ou sem um anexo é acusada; o banco em uso e destino com algo dentro são recusados. Rotina: uma por dia, domingo, novas tentativas, ensaio mensal e limpeza com os anexos.

Prova fora dos testes: o programa empacotado, num PostgreSQL 16 novo criado por `scripts/criar-banco.sql`, abriu uma cópia só com a pasta e a chave, e o sistema ligou nela.

Conferências feitas uma vez, em 31/12/2026, fora da bateria: o servidor conversou com um ClamAV de verdade, que aprovou um arquivo limpo e um de 10 MB e barrou o arquivo padrão de teste de antivírus; 20.000 provas sorteadas (70.029 critérios) calculadas pelas telas e pelo servidor, sem nenhuma diferença; e 50 turmas com 1.000 alunos e 40.080 notas no ambiente de testes, com o painel de notas em 0,4 a 0,5 segundo (1,4 na primeira vez) e a grade de uma turma em 0,1. Também com 50 turmas, 1.000 alunos e 80.160 presenças, sem notas, o sino respondeu em 0,5 a 0,9 segundo quando confere tudo e em 0,02 nas outras consultas. Com 5.000 documentos emitidos, a lista (os 500 mais recentes) respondeu em menos de 0,1 segundo, e uma emissão também. Com 1.000 alunos, 80.000 presenças e 40.000 notas, cada um dos 16 relatórios respondeu em menos de 0,8 segundo; o maior, com as 40.000 notas, tem 10 MB. Com os mesmos dados e 50.000 linhas de histórico, o dashboard da direção respondeu em cerca de 0,6 segundo (1 segundo na primeira vez), os gráficos em 0,4 e a busca em 0,03. O teste de carga completo é da Fase 8.

Em 28/12/2026, o servidor empacotado também foi usado pelas telas de produção no Chromium: primeira entrada, troca de senha, usuários, permissões, segurança e conta. As demais telas ainda não têm rota no servidor.

Solicitações: quem vê, quem assume e quem recebe o aviso; disputa pelo mesmo pedido; motivo obrigatório na recusa; páginas e provas que existem; nome de aluno trocado na anonimização.

Gerador e PDFs: livro de 30 MB que volta igual, mais de 100 MB recusado, programa disfarçado, vírus e antivírus fora do ar sem deixar pedaço no disco; conteúdo ilegível no disco; troca que apaga o anterior; prova só na lacuna do boletim e a que saiu dele ainda removível; professor que abre e não envia; entrada na cópia de segurança; pedidos de livro só dos alunos das próprias turmas, na cópia e na anonimização da LGPD. Não foi testado com o ClamAV de verdade nem com o PDF real de um livro. Gabarito: separado da prova, na mesma lacuna, com aviso na tela de notas; só a secretaria e a direção enviam e removem (D119).

Impressão de prova, gabarito e livro, medida em 31/12/2026 com um PDF de bordas marcadas: A4, carta, A4 deitada, página estreita, foto grande, A5 e página girada. Nos três casos, as 7 folhas saíram com as quatro bordas, centralizadas e no maior tamanho que cabe no A4, com 7 mm de margem para a impressora não cortar. Não foi testado em impressora de verdade.

Certificado novo (`bd09733`), em 31/12/2026: 704 testes de tela em computador, tablet e celular (1 pulado de propósito), 80 no motor do iPhone, 41 no ensaio com o servidor e 4 no ensaio do iPhone, 601 de regras. A bateria anterior tinha pego a folha deitada dos relatórios saindo em pé e cortada, porque o estilo dela morava no arquivo do certificado antigo. Corrigido antes de publicar.

Cronômetro da aula (`e63ca8e`), em 31/12/2026: 719 testes de tela em computador, tablet e celular (1 pulado de propósito), 81 no motor do iPhone, 41 no ensaio com o servidor e 4 no ensaio do iPhone, 608 de regras. O motor do iPhone tinha pego a contagem escondida atrás da aula em tela cheia; corrigido antes de publicar. Falta ouvir o alarme em aparelhos de verdade.

Filtro de formandos e formados (`c9da0d2`), em 31/12/2026: 722 testes de tela em computador, tablet e celular (1 pulado de propósito), 82 no motor do iPhone, 41 no ensaio com o servidor e 4 no ensaio do iPhone, 612 de regras das telas e 449 do servidor. Nenhuma falha.

Solicitações do professor (`4438df5`), em 31/12/2026: 722 testes de tela em computador, tablet e celular (1 pulado de propósito), 82 no motor do iPhone, 41 no ensaio com o servidor e 4 no ensaio do iPhone, 613 de regras das telas e 450 do servidor. Nenhuma falha.

Voltar, filtros do andamento, Ver mais e aviso de acesso (`e13736d`, publicado como `a3dae33`), em 01/01/2027: 759 testes de tela passaram (1 pulado de propósito), 84 no motor do iPhone, 41 no ensaio com o servidor e 4 no ensaio do iPhone, 625 de regras das telas e 450 do servidor. Dois testes de tela falharam, em cinco execuções, por causa do próprio teste: um marcava uma Thematic Class na data real, que era feriado, e o sistema recusou, como deve; o outro contava as aulas antes de a tela trocar de dia. Corrigidos, e com um teste novo do feriado, passaram 27 de 27 em três repetições nos três tamanhos de tela. A mudança foi só nos testes.

Painéis da TV com visual novo (`a557906`), em 01/01/2027: 776 testes de tela passaram (1 pulado de propósito), 84 no motor do iPhone, 41 no ensaio com o servidor e 4 no ensaio do iPhone, 625 de regras das telas e 450 do servidor. Nenhuma falha. Falta ver em uma TV de verdade.

Servidor oficial (D146), em 01/01/2027, em máquinas descartáveis com Ubuntu 24.04: instalação do zero, conferência pelo lado de fora sem nenhuma falha, pacote adulterado recusado, versão nova com cópia antes, versão quebrada com volta sozinha, queda da máquina, ambientes oficial e teste juntos, e recuperação em outra máquina só com a chave guardada e as cópias de fora (mesmo acesso e PDF de 98 MB inteiro). Depois da última conferência completa só mudou o `cca`, e o comando mudado (`recuperar`) foi refeito. Os 452 testes do servidor passaram. Não deu para ensaiar: certificado de verdade, lista de vírus completa, IPv6 e a conta das cópias na internet.

Nessa rodada `DadoAlheioTest` falhou uma vez, sem vazamento: o aluno do teste nascia em 1º de janeiro e, com a virada do mês, passou a aparecer entre os aniversariantes da TV, que todos veem. O teste agora usa outro mês.

Manual dos funcionários (D147), em 01/01/2027: os cinco PDFs gerados sem falha, com 15 a 22 páginas. A geração confere se cada botão citado existe na tela. As páginas com fotos foram vistas uma a uma; nenhum texto sobrando de código. Não conferido: impressão em papel e leitura por alguém da equipe.

Auditoria de segurança (D148), em 01/01/2027: 467 testes do servidor e 629 das regras das telas passaram. Cada correção foi retirada em uma cópia, e o teste dela falhou, como deve. A instalação foi refeita em máquina descartável: a conferência pelo lado de fora não teve falha, e a entrada por senha no ssh só foi desligada depois de alguém entrar com a chave.

Bateria completa da auditoria, em 01/01/2027: 776 testes de tela passaram (1 pulado de propósito), 84 no motor do iPhone, 41 no ensaio com o servidor e 4 no ensaio do iPhone, 630 das regras das telas e 467 do servidor. Os cinco manuais foram gerados sem falha. Antes dela, quatro testes reprovaram: três não conheciam a janela de senha ou o texto novo, e um media o contraste enquanto um aviso sumia. Dois testes do ensaio dependiam do dia em que rodavam. Todos corrigidos, e a bateria foi refeita.

Publicada no link da equipe em 01/01/2027, na versão `c181147`, com as verificações do GitHub aprovadas.

Bateria completa da Solicitação de Livro (D149), em 02/01/2027: 85 testes no motor do iPhone, 41 no ensaio com o servidor e 4 no ensaio do iPhone, 642 das regras das telas e 476 do servidor passaram, e os cinco manuais foram gerados. Nas telas, 782 passaram (1 pulado de propósito) e 1 teste reprovou nos três aparelhos: esperava a ordem antiga do dashboard. Foi atualizado e os 27 testes do dashboard passaram. Três testes da tabela pararam por tempo: o teste do próximo livro congelava o relógio sem devolver. A causa foi reproduzida, corrigida, e as regras das telas passaram três vezes seguidas. As duas correções são só nos testes; o sistema publicado é o mesmo da bateria.

A primeira publicação dela, em 02/01/2027 (`d64359e`), falhou na Cloudflare. Os mesmos passos, em uma cópia limpa, passaram; a causa não foi vista, porque o registro fica só na conta da Cloudflare. Foi enviada de novo.
