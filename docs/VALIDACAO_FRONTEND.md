# Validação do frontend (Fase 5)

**Situação:** varredura técnica concluída em 28/12/2026. Falta a revisão da escola.
Tudo com dados simulados: "pronto" aqui não quer dizer protegido nem gravado em servidor.

## Varredura técnica

| O que foi conferido | Como | Resultado |
| --- | --- | --- |
| Navegação | Robô seguiu os links com os quatro cargos, em computador, tablet ou celular | 80 tipos de tela na direção, 64 na secretaria, 50 na coordenação e 26 no professor. Nenhum link quebrado, erro ou acesso negado |
| Botões sem ação | O robô procurou, em cada tela, botão sem resposta ao toque | Nenhum |
| Largura | Sobra lateral em cada tela | Nenhuma |
| Idiomas | Texto em português esquecido, chave sem tradução (secretaria em espanhol, direção em inglês) | Só o que é em português de propósito: documentos oficiais (D40) e textos digitados |
| Formulários | 23 formulários enviados em branco, em tela de celular | Todos mostram o que falta e levam o foco ao campo. O de documentos só tem opções de marcar |
| Permissões | 187 operações da API simulada, sem entrar e com cada cargo | Batem com as regras. Sem entrar, tudo é recusado. Professor em turma alheia recebe "não encontrado" |
| Fluxos | 405 testes de tela (computador, tablet e celular) e 49 no motor do Safari | 402 passaram na bateria completa. Os 3 restantes eram um mesmo teste, que não previa o tutorial; corrigido e repetido |

A conferência de permissões virou teste permanente (`src/mock/permissoes-api.spec.ts`) e é a base do teste de autorização do servidor.

**Não conferido:** iPhone de verdade, Firefox, leitor de tela real, impressão em papel, arquivo aberto no Excel, leitura do QR code por aplicativo.

## Para o servidor (Fase 6)

- Validar o formato de tudo que chega. A simulação confia nas telas e quebra com corpo incompleto.
- Conferir a permissão antes dos dados, em toda rota.

## Revisão da escola

| Quem | O que fazer | Aprovado? |
| --- | --- | --- |
| Secretaria | Cadastrar aluno com responsável, montar turma, incluir aluno, emitir declaração | |
| Professor | Abrir a próxima aula, fazer a chamada, registrar páginas, lançar notas, planejar | |
| Coordenação | Aprovar correção, comentar planejamento, revisar notas, ver relatórios | |
| Direção | Dashboard, confirmar livro, usuários e permissões, configurações, segurança | |

Ao terminar: ajustes pedidos, contrato da API (OpenAPI) e aprovação da escola.

## Ajustes pedidos

| Pedido | O que foi feito | Decisão |
| --- | --- | --- |
| Erro interno aparece para o administrador em um lugar próprio, com a solução; aviso para quem estava usando | Página "Falhas do sistema", só do Administrador, e aviso na tela | D129 |
| Cargo de administrador com acesso a tudo, sem restrição | Cargo Administrador, com todas as permissões e as duas ações que eram só do autor | D128 |
| Entrar também com nome de usuário | Campo no acesso de cada pessoa; a entrada aceita um ou outro | D127 |
| A General Sheet deve seguir a regra de nota de cada turma | A folha usa a pontuação com que a turma começou o livro, igual ao boletim | D123 |
| Dúvidas frequentes no menu, com pesquisa e o caminho de cada tarefa | Página com 100 dúvidas de todos os módulos, os passos de cada uma e um botão para a tela | D122 |
| Sugerir países ainda não usados no nome da turma | Lista ao tocar no campo e ao digitar; a bandeira entra junto; outro nome continua valendo | D120 |
| Não criar turma com nome ou emoji de outra | O nome já era recusado; o emoji agora também, dizendo de que turma é | D120 |
| Botões de ver, trocar e remover PDF mais organizados e do mesmo tamanho | Prova e gabarito em quadros próprios; ver ocupa a linha, trocar e remover dividem a de baixo | D119 |
| Gabarito em PDF ao lado de cada prova, para imprimir ou só ver, e em outro lugar fácil para o professor | No gerador, no perfil do livro e na tela de lançar notas | D119 |
| Remover o PDF anexado com confirmação, só secretaria e direção | "Remover PDF" também no gerador; permissão própria, que não vai para outros cargos | D119 |
| Opção para mostrar a idade dos aniversariantes nos painéis | Vem marcada; a direção ou a secretaria desligam em Painéis, para alunos e equipe; publicado em 31/12/2026 com a bateria completa aprovada | D116 |
| Turma que termina o Guess What passar para o Interchange | No fechamento do último livro das coleções infantis, a direção escolhe continuar em outro livro ou encerrar o curso; publicado em 31/12/2026 | D113 |
| Horários bagunçados para quem vê todas as turmas | Três visões sem aulas cobertas: semana, dia e professor | D84 |
| Nota da Thematic Class dar os pontos do Champions | Automático ao salvar a nota | D85 |
| Histórico de pontos de todas as turmas para todos os cargos | Liberado, com "Ver histórico" em todas as turmas do ranking | D85 |
| Lançar pontos do CCA Champions | Botão ao lado de "Ver o painel", que abre uma página própria; aprovado pela escola | D85 |
| Ver o histórico de todas as turmas juntas, sem filtro | O CCA Champions já abre com o histórico geral, logo abaixo de "Como pontuar"; na página com filtros, "Todas as turmas juntas" tira todos; aprovado pela escola | D85 |
| Avisar que a turma pontuou e mostrar de onde vem cada ponto | Aviso ao salvar a nota e página "Histórico de pontos", com um card por linha | D85 |
| Melhorar a forma de ver os recados e as notificações | Recados por ler em destaque com o começo do texto; notificações por dia e assunto; no sino, não lidas em destaque | D83 |
| Site de divulgação para o domínio principal, com entrada para o painel do colaborador | Site de uma página em `site/`, no ar em `ccaidiomas.com.br` e `www` desde 30/12/2026 | D82 |
| Site com a cara da logo e as cores da tela de login; endereço e horários da escola | Paleta, águia e faixas do login; parte "Venha nos visitar" com mapa e horários | D82 |
| Cabeçalho do site com destaque e integrado ao restante | Azul da página, logo grande no centro e curva da marca; menu dos dois lados | D82 |
| Endereço do sistema: subdomínio `portalcolaborador` | Caminho testado; a ligação é feita na implantação | D81 |
| Clicar em um livro do site e ver o nível, com resumo do CEFR | Janela com a escala, o resumo e exemplos, nos 20 livros | D82 |
| Áudios de nativos nas frases do site, em ritmo lento e natural | Frases trocadas por outras do dia a dia; botões Natural e Lento prontos, à espera das gravações da escola | D82 |
| "Portal do colaborador" no lugar de "Painel do colaborador"; ligar site e sistema só na implantação | Nome trocado e botão desligado até lá | D81 |
| Thematic Class dentro da turma, com dias, tema, notas por critério e soma no boletim | Seção no perfil da turma, página própria com "Definir dias" para várias datas e turmas, conforme o horário de cada uma, folha de notas e dias no calendário | D80 |
| Abrir sempre no dashboard ao entrar | A página de antes não é lembrada; atualizar a página com a sessão aberta mantém onde está | D79 |
| Dados fictícios para testar, com uma turma por livro, notas e faltas | 20 turmas "Teste", com cinco alunos cada, em situações variadas | D76 |
| No Espacio Joven, a prova escrita de cada unidade vale um valor diferente | O livro pode ter pontos e mínimo próprios em cada prova, sempre somando 100. Os valores dos cinco livros já estão preenchidos | D50, D54 |
| Nesses livros, o professor decide como dividir o resto dos pontos | Tela "Divisão dos pontos" na unidade, antes de lançar notas | D54 |
| Todos os boletins com a aparência da imagem enviada | Boletim refeito no modelo, na tela, na impressão e no PDF | D51 |
| Todo o sistema com a aparência do dashboard enviado | Menu, topo, faixa do título, cartões, botões, tabelas e gráficos refeitos, com os dados reais do sistema | D52 |
| Lista de turmas mais agradável de ver | Cartões no lugar da tabela, que continua no botão "Lista" | D53 |
| Espacio Joven sem prova oral, e com Libro de ejercicios no lugar de Workbook | Critérios trocados nos cinco livros | D54 |
| Assinatura da coordenação e dos pais ou responsáveis no boletim | Duas linhas para assinar em todo boletim, sem passar de uma página | D51 |
| Conversation Club com presença valendo ponto no CCA Champions | Encontros com alunos de várias turmas; a presença, marcada pela busca do nome, e os vencedores pontuam a turma sozinhos | D74 |
| Tutorial guiado do CCA Champions e de todas as telas | Cinco assuntos novos e mais passos nos outros, conforme o cargo; publicado em 30/12/2026 com a bateria completa aprovada | D93 |
| Som ligado a cada entrada, tocando se houver pedido pendente; solicitações no tutorial | O som volta ligado ao entrar e toca uma vez com o número de pendentes; assunto novo no tutorial, conforme o cargo; publicado em 30/12/2026 com a bateria completa aprovada | D92 |
| Som das solicitações como o do vídeo enviado | Notas, tempos e volumes medidos no vídeo e recriados pelo navegador; publicado em 30/12/2026 com a bateria completa aprovada | D91 |
| Solicitações no dashboard, como um help desk, com som | Pedido de impressão, material ou outro assunto para um setor, com situação, mensagens e os números de pendentes, em andamento e realizadas; aprovado pela escola | D89 |
| Provas em PDF | Uma por lacuna do boletim, no perfil do livro e no gerador, com seletor de unidades; aprovado pela escola | D88 |
| Páginas do livro em PDF no gerador | Um lugar para cada livro, envio ali ou no perfil do livro e impressão só das páginas escolhidas; aprovado pela escola | D87 |
| Impressão das páginas do livro | Saíam cortadas; agora em PDF A4, inteiras; aprovado e conferido pela escola em impressão real | D87 |
| Todas as buscas pelo começo do nome | A mesma regra em todas as telas; aprovado pela escola | D86 |
| Busca da presença pelo começo do nome | Só aparecem os nomes que começam com as letras digitadas, em ordem alfabética; aprovado pela escola | D74 |
| Turmas do professor como botões | No cartão e na ficha, cada turma abre o perfil dela; o resto do cartão abre a ficha do professor | – |
| Saudação conforme a hora | Bom dia das 5h às 11h59, boa tarde até 17h59 e boa noite depois, pelo relógio do aparelho | – |
| Coordenador/Professor e coordenação que não dá | Dois cargos de acesso; o que dá aula faz chamada e planejamento só nas próprias turmas | D75 |
| Encontro no dashboard do professor escolhido | Cartão "Sua Conversation Club", com "Abrir Conversation Club" | D74 |
| Perfil para a TV da recepção, com aniversariantes, avisos, CCA Champions e eventos | Acesso que só abre a tela da TV; painéis se alternam; o Champions tem a aparência do site da escola | D70 |
| Gerador de documentos para todos os cargos e turmas com seus professores | Dez folhas iguais às do arquivo, preenchidas pela turma; 46 turmas cadastradas, faltando livro e horário | D71 |
| Matrícula e rematrícula com o contrato da escola | Campos para direção e secretaria; o documento enviado sai preenchido, em duas folhas. Assinatura com cópia, lista de quem falta renovar, texto e valores em Configurações | D68 |
| Dois modelos de contrato com mensalidade fixa; valor do livro em cada contrato; Pippa and Pop | O modelo sai do livro do aluno; desconto e valor do livro são obrigatórios (0 vale); Pippa and Pop I, II e III com 9 unidades, sem prova | D68 e D69 |
| Histórico com todos os boletins | A folha de resumo e, no mesmo arquivo, uma página em pé por ano letivo com os boletins do ano. As bordas não ficam rosa no PDF | D67 |
| Reposição de aula por aluno | Página em Frequência, seção na ficha do aluno e na página inicial do professor; a falta reposta vira presença | D66 |
| Escolher qualquer bandeira ou emoji ao criar ou editar a turma | Janela com categorias, busca e tons de pele | D65 |
| Turmas fictícias com nome de país e a bandeira | Seis países; bandeiras aparecem em todo aparelho | D64 |
| Novos critérios dos livros de espanhol | Tabela da escola nos cinco livros, com Libro valendo mais que Participação; publicado em 30/12/2026 com a bateria completa aprovada | D90 |
| Espacio Joven: Thematic Class 20 e o resto dividido por igual (mudou na D90) | Pontos fixos em todas as unidades; o professor não divide mais | D63 |
| Secretaria vê as observações do professor; avaliação do Guess What e do Global Changer | Só leitura para a secretaria; os seis livros infantis liberados para notas | D61 |
| Nota de workbook pelas tarefas de casa | Calculada por unidade, direto no boletim; o professor pode mudar | D60 |
| Histórico de tarefas de casa por turma | Na ficha da turma, com totais por aluno, quem fez cada tarefa e o que falta conferir | D59 |
| Falhas do sistema no dashboard, como um help desk, com incidentes, em andamento, resolvidos e gráfico por mês | Cartão só do Administrador, e o incidente pode ser colocado em andamento | D129 |
| Incluir tarefa de casa e observações do professor sobre o aluno | Conferência por aluno na aula seguinte; observações internas na ficha | D58 |
| O visual de alunos também em Professores e Funcionários | O mesmo cartão e a mesma ficha | D57 |
| Tela de alunos mais agradável de ver | Lista em cartões e ficha com dados no topo e um painel por idioma | D56 |
| Certificado novo, preenchido sozinho, com campos para a direção corrigir; o de espanhol todo em espanhol e com "Language School" na logo; livros infantis com nível do CEFR | Modelo da escola redesenhado, horas do contrato e correção registrada na auditoria | D132 |
| Aviso e botão para criar o acesso ao terminar um cadastro de professor ou funcionário | Janela com Criar acesso, que já traz a pessoa | D141 |
| Melhorar o painel de avisos da TV | Uma tela só, com a marca, letra grande e etiqueta Novo | D142 |
| Melhorar o cabeçalho dos avisos, aniversariantes e eventos; águia mais transparente; tirar "Tela 1 de 2" | Cabeçalho de largura toda nos três painéis, cartões de eventos redesenhados, etiqueta retirada | D142 |
| Ver mais também no andamento das turmas, nos alertas de frequência e em todo cartão comprido | Três ou quatro itens e o botão para abrir o resto | D140 |
| Limite de tamanho nos gráficos por turma e por critério | Cinco barras e um botão Ver mais | D140 |
| Filtrar o andamento das turmas no livro por livro, professor e quem fez mais ou menos páginas | Três campos no cartão do dashboard | D139 |
| Botão para voltar à página anterior em todas as páginas | Um botão com seta acima do título, igual em todo o sistema | D138 |
| Professor vê só as solicitações que fez, com a situação, e finaliza a realizada | Sem os números para o professor; botão Finalizar no cartão, na lista e no pedido | D135 |
| Filtrar formandos e formados em Alunos e em Turmas | Opções novas no filtro Situação das duas telas | D134 |
| Cronômetro em tela cheia, com alarme, dentro da aula aberta | Botão no topo da aula, para intervalo, atividade ou prova | D133 |
| Turmas em cartões também em Avaliações e notas e em Frequência | O mesmo cartão, com a média da turma ou a frequência no rodapé | D55 |
| No cartão da turma, mostrar onde ela está no livro, não a quantidade de alunos | Barra com as páginas feitas do livro | D53 |
| Auditoria de segurança, com três mudanças de uso | Bloqueio de 15 minutos, confirmação com a própria senha e limite de desconto | D148 |
| Lista de quem precisa do próximo livro a partir de 80%, com o pagamento | "Solicitação de Livro", em Materiais didáticos, na ficha do aluno e no dashboard; só secretaria, direção e administrador | D149 |
| Manual para os funcionários | Um PDF por cargo, com telas numeradas e o caminho de cada tarefa | D147 |
