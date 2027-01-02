# Histórico de alterações

## Não publicado

Nada por enquanto.

## Publicado em 02/01/2027 (`d64359e`)

### Solicitação de Livro (D149)
- Quando a turma chega a 80% do livro, os alunos dela entram na lista "Solicitação de Livro", em Materiais didáticos. Só a secretaria, a direção e o administrador veem.
- O botão "Solicitar livro" fica na lista, na ficha do aluno e no dashboard. O livro já vem escolhido pela sequência e pode ser trocado, para quem fez nivelamento; a pessoa informa o valor pago, quem pagou (responsável, aluno ou qualquer outro nome), a forma de pagamento e a data.
- No dashboard, o cartão agrupa por turma: quanto do livro foi feito, qual é o próximo e quem falta pedir.
- Depois disso, o aluno passa para "Livro solicitado". Dá para corrigir ou desfazer.
- O pedido aparece também na folha "Solicitação de livros" do gerador, sem o pagamento.
- Livro em uso sem o total de páginas aparece em um aviso na lista, porque a turma dele nunca chegaria a 80%.
- Tutorial guiado com o assunto "Solicitação de Livro" e seis dúvidas frequentes sobre o pedido, a troca do livro, quem pagou, a correção e o total de páginas.
- No link da equipe, todo livro tem 150 páginas, número provisório só para testar, e três turmas de teste já passaram de 80%.

## Publicado em 01/01/2027 (`c181147`)

### Auditoria de segurança (D148)
- Conta bloqueada por 5 erros volta sozinha em 15 minutos. A direção ainda pode liberar antes.
- Criar acesso, mudar cargo, gerar outra senha e desligar as duas etapas de alguém pedem a senha de quem está fazendo.
- Só outro administrador mexe na conta de um administrador.
- Limite de desconto em Configurações › Contrato: acima dele, só a direção emite. Vazio é sem limite, como antes.
- Os acessos negados mostram qual operação foi tentada.
- Servidor: envio grande de quem não entrou é recusado antes de ser lido; limite de pedidos por rede também em IPv6; domínio desconhecido não é atendido; entrada por senha no ssh desligada quando já há chave.
- Verificações de segurança que rodam sozinhas a cada mudança enviada.

### Manual dos funcionários
- Um PDF por cargo, com as telas numeradas e o caminho de cada tarefa, gerado a partir do próprio sistema. A capa mostra o sistema no computador e no celular, com as telas do cargo. Não muda nada no sistema.

### Servidor oficial
- Instalador para o servidor contratado, com HTTPS, antivírus, proteção de rede e atualizações sozinhas (`docs/SERVIDOR.md`).
- Atualização que faz cópia antes e volta à versão anterior se a nova não ligar.
- Cópias enviadas para fora do servidor todo dia e recuperação em outra máquina.
- Comando `fazer-backup`.
- Corrigido: os comandos do terminal, como o que cria o primeiro acesso, não ligavam no programa final. Um teste agora liga todos.

## Publicado em 01/01/2027 (`a557906`)

### Painéis
- Painel de avisos com visual novo, letra do maior tamanho que couber e etiqueta "Novo" nos recentes.
- Cabeçalho novo nos avisos, aniversariantes e eventos; cartões novos em eventos e feriados; saiu o "Tela 1 de 2".
- Corrigido: no celular, a turma do aniversariante aparecia cortada.

## Publicado em 01/01/2027 (`a3dae33`)

### Andamento das turmas no livro
- No dashboard, dá para escolher o livro e o professor e ordenar por quem fez mais ou menos páginas ou em ordem alfabética. "Todos" volta ao padrão.

### Dashboard
- Os gráficos com muitas turmas ou critérios mostram cinco barras, com "Ver mais" para abrir o resto.
- O mesmo nos cartões compridos: andamento das turmas, alertas de frequência e de desempenho, notificações, planejamentos pendentes, turmas lotadas, atividades, aniversariantes e livros sem avaliação.
- Corrigido: no começo do mês, a variação de um número grande saía do cartão.

### Equipe e acesso
- Depois de cadastrar um professor ou funcionário, um aviso oferece criar o acesso, com a pessoa já escolhida.

### Voltar para a página anterior
- Botão com seta acima do título de todas as páginas do sistema: leva à página de onde a pessoa veio. No tutorial e nas Dúvidas frequentes também.

## Publicado em 31/12/2026 (`4438df5`)

### Solicitações
- O professor vê só os pedidos que fez, com a situação de cada um, sem os números de pendentes, em andamento e realizadas.
- No dashboard do professor, a próxima aula, as aulas sem registro, as notificações e os comunicados vêm antes das solicitações.
- Botão Finalizar no pedido realizado ou recusado: quem pediu indica que viu o resultado, e quem atendeu fica sabendo.

## Publicado em 31/12/2026 (`c9da0d2`)

### Formandos e formados
- Formandos e formados no filtro Situação, em Alunos e em Turmas: quem está no último livro do curso e quem já concluiu.

## Publicado em 31/12/2026 (`e63ca8e`)

### Cronômetro na aula
- Botão Cronômetro dentro da aula aberta, para o intervalo, uma atividade ou uma prova.
- O tempo ocupa a tela inteira, dá para pausar ou somar 1 minuto, e um alarme toca no fim.

## Publicado em 31/12/2026 (`bd09733`)

### Certificado
- Modelo novo, o que a escola enviou, já preenchido: nome, nível, livro, horas do contrato e data.
- A direção pode corrigir esses dados antes de emitir. A mudança vale só para aquele certificado e fica na auditoria.
- O certificado do curso de espanhol sai todo em espanhol, com "Language School" na logo.
- Guess What, Global Changer e Pippa and Pop com o nível do CEFR.

## Publicado em 31/12/2026 (`981ae61`)

### Falhas do sistema
- Cartão no dashboard do Administrador, com os incidentes, os em andamento, os resolvidos e um gráfico de resolvidos por mês.
- Um incidente pode ser colocado em andamento, e os outros administradores veem quem está cuidando.
- Quando algo quebra em uma tela, a pessoa recebe um aviso do que fazer. Antes, o botão só parecia não responder.
- Página nova no menu do Administrador, com cada falha, a causa e a solução passo a passo. Só ele vê.

### Usuários e permissões
- Cargo novo, Administrador, com acesso a tudo.
- Cada acesso pode ter um nome de usuário. A pessoa entra com ele ou com o e-mail, na mesma tela e com a mesma senha.
- Só um dos dois é obrigatório: quem não tem e-mail entra só com o nome de usuário.

### Velocidade e segurança
- Tela inicial rápida mesmo com muita gente entrando ao mesmo tempo.
- As listas grandes não ficam mais lentas depois de alguns minutos de uso.
- Um envio malformado não vira mais aviso de falha para o Administrador.

### Ligação com o servidor
- Salvar não é mais recusado ao acaso quando a tela faz vários pedidos ao mesmo tempo.
- Falhas inesperadas nas telas ficam registradas no servidor, sem dados pessoais.
- Quem está com o sistema aberto durante uma atualização cai na versão nova sozinho.
- Avisos, comunicados e solicitações aparecem na hora para quem está com o sistema aberto.
- Busca do topo mais leve.
- Contratos e documentos antigos não somem mais da lista.
- Apagar os dados de uma pessoa (LGPD) volta a funcionar.
- Turma nova avisa quando ainda não há ano letivo cadastrado, com o caminho para cadastrar.
- Auditoria com o nome de todos os campos do contrato e do livro.

### Gerador de documentos
- Apagar um material e trocar de aba rápido não apaga mais o pedido de livro de mesmo número.
- As folhas de notas de uma turma usam a pontuação com que ela começou o livro, a mesma do boletim. Mudar um critério no livro não altera a folha das turmas em andamento.

### Dúvidas frequentes
- Página nova no menu com o caminho de cada tarefa, passo a passo, como "Alunos › Selecione o aluno › Boletim escolar". São 102 dúvidas, de todos os módulos, em 12 assuntos.
- Dá para escrever o que se quer fazer, como "como lançar notas". Cada dúvida tem um botão que leva à tela.
- Cada pessoa vê só as dúvidas do que o cargo dela permite. Em português, inglês e espanhol.

### Turmas
- Ao criar uma turma, o nome vem com sugestões de países que ainda não foram usados. Escolher um já põe a bandeira.
- O emoji da turma não repete entre as turmas ativas, como já acontecia com o nome. O aviso diz qual turma já usa.

### Gabaritos e PDFs
- Cada prova tem ao lado um lugar para o PDF do gabarito, no perfil do livro e no gerador de documentos. O gabarito pode ser impresso ou só visto na tela, com botões para aumentar.
- Os botões de cada PDF têm o mesmo tamanho: ver em destaque, trocar e remover lado a lado.
- Na tela de lançar notas, "Ver gabarito" abre as respostas daquela prova sem sair da página nem perder o que foi digitado.
- O gerador ganhou "Remover PDF", com confirmação, para livro, prova e gabarito.
- Só a secretaria e a direção enviam, trocam e removem PDFs. A coordenação, que antes podia, continua vendo e imprimindo.

### Painéis da TV
- Aniversariantes: a idade aparece junto da turma e no destaque de quem faz aniversário hoje. Em Painéis, "Mostrar a idade dos aniversariantes" vem marcada e pode ser desligada.

### Fechamento do livro
- No último livro do Guess What, do Global Changer e do Pippa and Pop, a direção escolhe se a turma continua em outro livro, inclusive de outra coleção, ou se o curso termina. Antes a turma era encerrada sem perguntar.

### Site: equipe e intercâmbio (no ar desde 31/12/2026)
- Fotos da escola no lugar de três desenhos: as pessoas foram recortadas do fundo e aparecem dentro dos cartões dos cursos. A foto da equipe ocupa a largura da página e se funde às cores do site.
- Parte nova sobre o CCA Abroad, o intercâmbio em parceria com a Egali Intercâmbio, com destinos, como funciona e botão que abre o WhatsApp com o assunto pronto.
- "Intercâmbio" entrou no menu no lugar de "Notas", que continua na página e no rodapé. Pergunta nova sobre intercâmbio.

### Segurança
- Requisitos obrigatórios com prova e fase de cada um (`docs/SEGURANCA.md`) e plano de resposta a incidentes.
- Anexos: o conteúdo precisa corresponder ao tipo; arquivos com macro são recusados.
- Relatórios: os filtros, que podem ter nome de aluno, não vão mais no endereço da consulta.
- Em produção, o registro de erros do navegador não leva dados pessoais.

### Documentação
- Guia do código, com o caminho de uma chamada, os módulos, onde está cada regra e receitas para mudanças comuns.
- README, arquitetura e testes atualizados. O README ainda descrevia a versão antiga.
- `CLAUDE.md`: a documentação passa a ser atualizada junto com cada pedido.

### Tela de entrada
- Novo visual: formulário em quadro, ícones nos campos, botão de olho para ver a senha e cargos em botões do mesmo tamanho.
- Idiomas escolhidos pela bandeira, em bolinhas abaixo do formulário, e botão para alternar entre tema claro e escuro. O tema e o idioma escolhidos ali continuam valendo depois de entrar.

### Critérios dos livros de espanhol
- Nova tabela da escola para o Espacio Joven: Libro de ejercicios vale um pouco mais que Participação, sempre em números inteiros.

### Solicitações
- O som volta ligado a cada entrada no sistema e toca se houver pedido pendente para o setor.
- O tutorial guiado explica as solicitações, e o passo dos números do dashboard voltou a destacar os números.
- Som de chegada novo, no estilo do vídeo enviado pela escola: três notas curtas de sino.
- Novo cartão no dashboard e página própria para pedir impressão de prova, páginas do livro, material ou outra coisa à secretaria, à coordenação ou à direção.
- Quem recebe é avisado com som, no sino e no cartão; o som pode ser desligado, e o botão toca o som ao ligar e ao desligar. Quem pediu acompanha a situação e troca mensagens no próprio pedido.
- O cartão fica no alto do dashboard e mostra quantas estão pendentes, em andamento e realizadas. Cada número abre a lista correspondente.
- "Pedir impressão" no gerador, para quem não envia os PDFs, e "Abrir e imprimir" no pedido, já com o livro e a prova escolhidos.
- As notificações passam a ser conferidas também com a aba em segundo plano.

### Provas em PDF
- Um lugar para o PDF de cada prova no perfil do livro, na mesma divisão do boletim: 8 no Interchange, 12 no Passages, e assim por diante.
- Novo documento "Provas" no gerador: escolhe o livro e as unidades, confere as páginas e imprime. Mostra quantas provas de cada livro já foram enviadas.
- Correção: "Remover PDF" do livro removia, mas mostrava erro e deixava o arquivo guardado no navegador.

### Páginas do livro
- Correção: as páginas saíam cortadas na impressão. Agora abrem em um PDF A4, inteiras e com margem.
- Botão "Imprimir páginas do livro" no perfil de cada livro e novo documento no gerador, com escolha por intervalo, pares, ímpares, números digitados ou toque na página.
- Um lugar para cada livro cadastrado, com a situação do PDF. O envio é ali mesmo ou no perfil do livro, para quem edita os materiais.
- Simulação: a leitura e a gravação do banco voltam a acontecer juntas; um teste garante que chamadas simultâneas não se apagam.

### CCA Champions
- A nota da Thematic Class já dá à turma os pontos da apresentação, sem lançar de novo, e um aviso mostra quantos pontos entraram.
- Histórico de pontos: de onde veio cada um, com o dia, a atividade, os alunos e a conta. A página já abre com os pontos de todas as turmas juntas, e todos os cargos podem ver uma turma por vez.
- "Como pontuar" fica no topo da página, com os pontos que cada aluno dá em cada forma.
- "Lançar pontos" virou um botão ao lado de "Ver o painel" e abre uma página própria.

### Horários
- Quem vê a escola toda escolhe entre semana, por dia e por professor. Todas as aulas aparecem por inteiro, mesmo com muitas turmas no mesmo horário.
- Turmas sem horário cadastrado aparecem em uma lista no fim da página.

### Recados e notificações
- Comunicados separados em "Para ler", "Agendados" e "Já publicados", com o começo do texto à vista e a quantidade em cada filtro.
- Quem confirma a leitura já pode ir para o próximo recado. A direção vê na lista quantos confirmaram.
- Comunicado que mudou depois da confirmação volta para "Para ler".
- Notificações separadas por dia, com ícone e cor por assunto, filtros em botões e o tempo escrito como "há 5 minutos" ou "ontem, 09:00".
- Sino: mensagens não lidas em destaque; ao clicar, a mensagem fica branca, como lida, e continua na lista.
- Sino: urgentes primeiro e "Marcar todas como lidas" sem sair da página.

### Tutorial guiado
- Explica todas as telas: assuntos novos para CCA Champions, Conversation Club, Thematic Class, livros e provas e painéis da TV, e mais passos nos que já existiam.
- O tutorial agora passa pelas telas reais, destaca cada item e explica para que serve. Dá para ir direto a um assunto ou pedir a explicação da tela aberta.

### Corrigido
- Todas as buscas do sistema seguem a mesma regra: só nomes que começam com as letras digitadas. Código, turma, telefone e outros campos valem quando nenhum nome começa assim.
- Conversation Club: a busca do aluno mostra só os nomes que começam com as letras digitadas, em ordem alfabética. Antes, também achava pelo sobrenome e pela turma.
- Conversation Club: quem digitava o nome e apertava Enter muito rápido não marcava a presença, e o nome seguinte se juntava ao anterior.
- Telas com notas ficavam lentas com muitas turmas.
- Folha dos relatórios: linhas podiam passar do fim da página quando uma coluna tinha a largura exata do texto.
- Tela travada com o menu do perfil, do idioma ou das notificações aberto: agora ela rola e o menu fecha.

### Removido
- Pessoas, turmas e registros fictícios. O sistema abre só com as turmas e os professores da escola.
- CCA Champions, adiado na época (a pontuação voltou com a TV da recepção): menu, permissão e tipo de evento. Seus dados de demonstração voltam ao estado inicial nesta versão.

### Adicionado
- Site de divulgação da escola, em `site/`, separado do sistema: descoberta do curso, frases do dia a dia, cursos, como são as aulas, acompanhamento, como começar, perguntas, contato pelo WhatsApp e entradas para o Portal do colaborador e o Painel do aluno (este ainda em preparação). Usa as cores, a águia e as faixas da tela de login e mostra endereço, mapa e horários, com aviso de aberto ou fechado. Tocar em um livro mostra o nível dele no CEFR, com um resumo. As frases do dia a dia em inglês e espanhol estão escritas e recebem áudio natural e lento quando a escola gravar. No ar em `ccaidiomas.com.br`, com e sem `www`.
- Thematic Class: a secretaria escolhe uma ou mais datas, o sistema mostra as turmas com aula nelas, e quem tem aula em mais de uma recebe a data escolhida. Os dias aparecem no perfil da turma e no calendário. A nota tem quatro critérios de mesmo valor (fala, desenvoltura, criatividade e capricho), e a soma vai sozinha para o boletim, em uma ou mais unidades.
- Quem entra começa sempre no dashboard. A página aberta antes, ou a do link usado, não é mais lembrada.
- Link de teste: uma turma fictícia para cada um dos 20 livros, com 100 alunos, notas, chamadas, faltas e tarefas. As turmas da escola não mudam.
- Em Professores, cada turma é um botão com o emoji dela, que abre o perfil da turma. Vale no cartão e na ficha.
- O dashboard cumprimenta com bom dia, boa tarde ou boa noite, conforme a hora, nos três idiomas.
- Perfil "Coordenador/Professor": vê a escola toda e, nas próprias turmas, faz a chamada, justifica faltas e planeja. O perfil "Coordenação" continua igual. O link de teste tem um botão para cada um.
- Conversation Club: encontros com alunos de todas as turmas. A presença é marcada pesquisando o nome do aluno e já fica salva; os pontos vão sozinhos para a turma no CCA Champions.
- Dashboard do professor: cartão "Sua Conversation Club", com os encontros que ele dá e o botão "Abrir Conversation Club".
- Gerador de documentos: lista de presença, Conversation Club, diário, tabelas de notas, Thematic Class, folhas para aulas, materiais, solicitação de livros e calendário, em inglês e espanhol.
- As 46 turmas da escola com seus professores; feriados móveis, do Distrito Federal e recesso de julho no Calendário.
- Painéis para a TV: acesso próprio, com aniversariantes, avisos, CCA Champions e eventos se alternando.
- CCA Champions no menu: pontos da semana, classificação e formas de pontuar.
- Matrícula e rematrícula com o contrato da escola: campos para preencher, prévia, numeração, impressão, assinatura com cópia anexada e cancelamento. Texto e valores sugeridos em Configurações. Dados da escola preenchidos com os do contrato.
- Contrato com dois modelos de mensalidade fixa; desconto e valor do livro digitados em cada contrato.
- Pippa and Pop I, II e III: 9 unidades, sem prova (participação, comportamento, workbook e atividade extra).
- Histórico escolar com todos os boletins do aluno no mesmo arquivo, em pé, uma página por ano letivo.
- Reposição de aula por aluno: marcar, remarcar, confirmar e ver o histórico. A falta reposta conta como presença.
- Escolha de qualquer bandeira ou emoji para a turma, com categorias e busca.
- Turmas fictícias com nome de país. Bandeiras aparecem também no Windows.
- Espacio Joven com pontos fixos: Thematic Class 20, e Libro de ejercicios e Participação com metade do restante.
- Secretaria vê, sem alterar, as observações do professor. Guess What e Global Changer com a avaliação completa.
- Nota de workbook e de libro de ejercicios calculada pelas tarefas de casa, direto no boletim. A tarefa agora tem unidade e páginas.
- Ficha da turma: tarefas de casa, com totais por aluno, quem fez cada uma e o que falta conferir.
- Tarefa de casa: registro na aula, conferência por aluno na aula seguinte e contagem na ficha e no lançamento de notas.
- Observações do professor sobre o aluno: internas, na ficha, com permissão própria.
- Professores e funcionários: lista em cartões e ficha com os dados no topo.
- Alunos: lista em cartões e ficha com um painel por idioma.
- Avaliações e notas e Frequência: turmas nos mesmos cartões da tela Turmas, com a lista no botão "Lista".
- Boletim: espaço para a assinatura da coordenação e dos pais ou responsáveis.
- Espacio Joven: valor da prova escrita de cada unidade, mínimo de 40% e divisão dos outros pontos pelo professor, em cada turma.
- Turmas em cartões, com o progresso no livro e cor por idioma. A tabela continua no botão "Lista".
- Visual novo em todo o sistema, no modelo enviado pela escola: menu, topo, faixa com ilustração, cartões coloridos, rosca por idioma e evolução em área.
- Busca geral no topo: alunos, turmas e comunicados.
- Dashboard: comparação de alunos e turmas com o mês anterior e período de 6 meses nos gráficos.
- Boletim com a aparência do modelo enviado pela escola, em folha A4 deitada.
- Livros: pontos e mínimo próprios em cada prova, como no Espacio Joven, sempre somando 100. O boletim mostra quanto cada nota valia.
- Professor com substituição marcada não pode mais ser desativado; o sistema diz em quais turmas.
- Servidor: calendário, planejamento de aulas, andamento do livro e meta de páginas. Feriados e recessos deixam de contar como aula sem chamada.
- Servidor: chamada, correções com aprovação, justificativas, conferência da tarefa de casa, reposições e painel de frequência.
- Servidor: ano letivo e turmas, com entrada e transferência de alunos, substituições, conflitos de horário e exceção da direção.
- Servidor: alunos, responsáveis, idiomas de cada aluno, anotações e importação de planilha.
- Servidor: cadastro de professores e funcionários, ausências e registro de quem abre cada ficha.
- Servidor: livros, sequência e formas de avaliação, já com os da escola.
- Servidor: cargo Coordenador/Professor, conta da TV e as permissões novas, iguais às das telas.
- Base do servidor (`backend/`): entrada com bloqueio e limite de tentativas, sessões, duas etapas, usuários, permissões, alertas e auditoria, em PostgreSQL. Ainda não ligada às telas.
- Demonstração online, com dados fictícios, para a revisão da escola.
- Tutorial na primeira entrada, conforme o cargo, com botão para rever quando quiser.
- Segurança: verificação em duas etapas, aparelhos conectados, tempo de sessão, registro de acessos, alertas e auditoria com antes e depois.
- Backups (telas) e LGPD: pedidos de titulares, cópia dos dados, anonimização, tempo de guarda e autorização de uso de imagem. Seus dados de demonstração voltam ao estado inicial nesta versão.
- Relatórios: 16 relatórios de alunos, frequência, notas, turmas e professores, com filtros, impressão ou PDF e Excel. A folha tem o mesmo visual das declarações e do certificado.
- Foto de perfil de alunos, professores, funcionários e de quem usa o sistema, com enquadramento antes de salvar. Mural de fotos por função e por turma, com filtros e impressão.
- Documentos: declaração de matrícula, declaração de frequência, certificado e histórico escolar, com prévia, numeração e segunda via. Os quatro seguem o mesmo visual, baseado no certificado impresso da escola. Os dados de demonstração voltam ao estado inicial.
- Correção no dashboard: mover um cartão logo depois de arrastar outro podia embaralhar a ordem.
- Usuários: novo acesso com senha provisória, desbloqueio, nova senha, mudança de cargo e desativação.
- Permissões de cada cargo, com histórico e volta ao padrão.
- Configurações: dados da escola, documentos, regras e alertas, idiomas e níveis, política de senhas. O boletim já usa o cabeçalho da escola. Seus dados de demonstração voltam ao estado inicial nesta versão.
- Comunicados com prioridade, anexos, agendamento e confirmação de leitura.
- Notificações: sino no topo, central com histórico e preferências, e cartões no dashboard. Seus dados de demonstração voltam ao estado inicial nesta versão.
- Andamento das turmas por páginas: páginas feitas em cada aula, quantas faltam, meta por aula, previsão de término e cartão no dashboard. Seus dados de demonstração voltam ao estado inicial nesta versão.
- Fase 4, calendário acadêmico: visões de mês, semana, dia e lista, filtros, eventos gerais e de turma, anexos e próximos eventos no dashboard. Seus dados de demonstração voltam ao estado inicial nesta versão.
- Fase 3, dashboard e alertas: indicadores, 8 gráficos com filtros, personalização por pessoa, alunos em risco e aniversariantes.
- Fase 3, planejamento de aulas: semana, planejamento por aula, comentários, ajustes, histórico e avisos.
- Volumes e sequência de Guess What, Global Changer e Espacio Joven.
- Turma permanente, que passa de um livro para o outro e guarda o histórico de cada um; emoji da turma.
- Fase 3, ano letivo: anos com datas, fechamento em três etapas, aprovação, avanço de livro, reabertura e unidades opcionais para quem entra depois.
- Fase 3, avaliações e notas: lançamento por unidade, recuperação até passar, médias, painel e boletim para impressão.
- Testes no motor do Safari (`npm run safari`) e correções visuais para iPhone.
- Fase 3, frequência: "Sua próxima aula" para o professor, chamada com conteúdo ministrado, correção com aprovação, justificativas, painel e alertas.
- Fase 3, turmas e horários: vagas, transferências, conflitos com exceção da direção, substituições e grade semanal.
- Fase 3, pessoas: alunos, responsáveis, nivelamento, importação de planilha, professores com disponibilidade e ausências, e funcionários.
- Fase 3, catálogo: cadastro de livros com unidades, provas, critérios próprios, prévia do boletim, cópia de avaliação e sequência.
- Fase 2: frontend Angular com login simulado, menu por cargo, temas, três idiomas, preferências por usuário, componentes e API simulada.
- Tela de critérios de nota, com rascunho, ativação, versão e mínimo por critério.
- Fase 1: análise de requisitos, plano, arquitetura, decisões, design system e modelo inicial do banco.

### Alterado
- Correção: o botão "Abrir aula", na lista de aulas da turma, não abria a data escolhida.
- Feriados e recessos do calendário suspendem a aula em "Sua próxima aula", nas aulas sem registro e nos avisos de planejamento.
- Links azuis viram botões em todas as telas; aulas dadas em blocos clicáveis, com a data em formato de calendário.
- A lista de alunos aceita situação e idioma pelo endereço. Seus dados de demonstração voltam ao estado inicial nesta versão.
- Planejamento: datas em formato de calendário e turmas com emoji, no lugar dos links azuis.
- "Game Changer" passa a "Global Changer". Seus dados de demonstração voltam ao estado inicial nesta versão.
- O fechamento passa a ser do livro, não do ano, e não encerra mais a turma. Seus dados de demonstração voltam ao estado inicial nesta versão.
- Professor passa a ver os alunos das próprias turmas. Seus dados de demonstração voltam ao estado inicial nesta versão.
- Idioma de um livro não muda depois que ele tem turmas ou alunos.
- Aviso de erro some quando a pessoa começa a corrigir: no celular, ele cobria o botão de salvar.
- Avaliação passa da coleção para o livro; recuperação sem limite de tentativas; falta justificada fora do percentual.
- Modelo do banco com as respostas da escola: livro como unidade de progressão, mínimo por critério, avaliações por unidade, sem períodos.

## v1 (Django) — 27/12/2026
- Primeira versão em Django e SQLite: alunos, cursos, turmas, matrículas, frequência e relatórios. Mantida como referência.
