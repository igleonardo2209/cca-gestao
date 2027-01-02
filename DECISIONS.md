# Decisões técnicas

Formato: decisão, motivo e o que se abre mão. Situação: **aceita**, salvo indicação.

### D01 — Código novo ao lado da v1 em Django
`frontend/`, `backend/` e `infra/` neste repositório. A v1 fica intacta na raiz como referência de regras.
Removê-la é uma ação destrutiva e depende de confirmação. Os dados não migram automaticamente: a v1 usa outro modelo (SQLite, cursos e matrículas).
A escola respondeu às perguntas da Fase 1 sem pedir outro repositório; segue-se neste até indicação contrária.

### D02 — Monólito modular, uma aplicação
Um backend Spring Boot com módulos internos e um PostgreSQL. São até 50 usuários e 300 alunos: microsserviços, filas e cache
distribuído só trariam custo. Limites entre módulos são verificados por teste (ArchUnit), o que permite separar algo no futuro.

### D03 — Versões
Consultadas nos registros oficiais em 27/12/2026 e testadas juntas (ver [TESTING.md](TESTING.md)).

| Parte | Versão |
| --- | --- |
| Angular, CLI e Material/CDK | 22.3 |
| TypeScript | 6.0 (é a faixa que o Angular 22 instala; a 7 ainda não serve) |
| Transloco (idiomas) | 8.4 |
| ECharts (sem ngx-echarts, ver D32) | 6.1 |
| FullCalendar | não usado, ver D33 |
| angular-gridster2 | não usado, ver D32 |
| Vitest / Playwright | 5 / a instalada no ambiente |
| Java | 21 LTS |
| Spring Boot | 4.2.1 (Spring 7.1, Security 7.2, Hibernate 7.4, Flyway 12.11) |
| PostgreSQL | 16 ou superior |

### D04 — Simulação por HTTP falso, com contrato único
Na Etapa 1 os serviços Angular já fazem chamadas HTTP reais para `/api`. Um interceptor responde com dados fictícios e regras simuladas,
tudo em `frontend/src/mock/`. Na integração, o interceptor sai e os serviços ficam. `npm run build` falha se a simulação for parar no build de produção.
Custo: algumas regras são escritas duas vezes, uma delas descartável.

### D05 — Sessão em cookie, não JWT
Frontend e API na mesma origem. Cookie `HttpOnly`, `Secure`, `SameSite=Lax`, com sessão no PostgreSQL e token CSRF.
Permite encerrar sessões na hora (troca de senha, bloqueio, desligamento) e não deixa credencial ao alcance de scripts.
Senhas em Argon2id. 2FA por TOTP com segredo cifrado. Bloqueio após 5 erros, com comando de emergência no servidor.
Um portal ou app futuro poderá usar tokens, com outro filtro de segurança.

### D06 — Permissão = ação + escopo
Código como `nota:lancar`, com escopo `TODOS` ou `PROPRIAS_TURMAS`. O backend decide sempre; o frontend só esconde o que não se aplica.
Não delegáveis: reabrir notas (direção e coordenação); autorizar exceções, confirmar encerramento e gerir permissões (direção).

### D07 — "Percurso" é a unidade acadêmica
Percurso = aluno + idioma. Livro atual, vínculos, notas, frequência e resultado pertencem a ele. Isso torna os idiomas independentes por construção.

### D08 — Vínculo com turma e horários protegidos pelo banco
Vínculo tem início e fim, então o histórico nunca é sobrescrito. O PostgreSQL impede professor em dois lugares ao mesmo tempo, dois vínculos ativos no
mesmo idioma e aluno em turma de outro idioma, mesmo com dois cadastros simultâneos. Exceções exigem uma autorização registrada.
Vagas, disponibilidade e choque de horário do aluno são verificados no serviço, com bloqueio de linha durante a gravação.

### D09 — Cálculo de notas
A avaliação pertence ao **livro**: quantidade de unidades, unidades por prova e critérios. Isso gera as lacunas do boletim, e cada uma vale 100 pontos.

1. Nota considerada = maior entre a original e todas as recuperações.
2. Nota do critério na lacuna = média das avaliações dele ali, cada uma como fração do seu máximo, ponderada pelo peso, vezes os pontos do critério.
3. Total da lacuna = soma dos critérios. Há recuperação se ficar abaixo do mínimo (60) ou se um critério ficar abaixo do seu mínimo. Repete-se até passar.
4. Média do livro = média das lacunas (a confirmar: R1). Comparações usam o valor arredondado para 2 casas, o mesmo do boletim.
5. Critério sem nota não vale zero: a média aparece como **parcial** e o fechamento fica bloqueado até completar.

A avaliação tem versão, congelada na turma. Só fica ativa com unidades definidas e critérios somando 100, garantido também pelo banco. Tudo em `BigDecimal`/`numeric`.

### D10 — Frequência: uma situação por aluno e chamada
É o mínimo que sustenta percentual, período, aprovação e auditoria. Totais são calculados, não gravados, e viram fotografia no fechamento.
Percentual = presenças ÷ (presenças + faltas sem justificativa). Alerta abaixo de 70%, configurável.

### D11 — Correção de chamada por solicitação
O professor propõe, a coordenação aprova ou recusa, e a chamada só muda na aprovação. Há no máximo uma solicitação pendente por chamada. Justificar falta é operação separada e não passa por aprovação.

### D12 — Fechamento por turma, confirmação do ano
Professor finaliza → coordenação revisa → direção confirma. A confirmação grava `resultado_livro` com cópia de tudo que vai para o histórico e define o próximo livro, numa única transação. Reabrir exige motivo e desfaz as etapas daquela turma.

### D13 — LGPD
Exclusão vira anonimização, porque o registro acadêmico precisa continuar íntegro. A auditoria só aceita inserção e mascara CPF, telefone, e-mail e endereço.
Leitura de dado sensível é registrada. Prazos de retenção precisam de validação jurídica da escola.

### D14 — Backups
Diário e semanal, retenção de 90 dias, cifrados, em conta separada da aplicação. Um backup só conta como concluído depois de conferido. Mensalmente, uma restauração automática em banco temporário comprova que ele funciona. Restaurar nunca sobrescreve o banco em uso.

### D15 — Interface
Angular Material com tema próprio. Vermelho da marca só em identidade e destaque. Cores e contrastes em [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md).
Gráficos, calendário e editor do dashboard são carregados por rota: juntos na carga inicial, passaram do limite de 1 MB no teste.

### D16 — Notificações por SSE
O fluxo é só servidor → navegador, então Server-Sent Events bastam e reconectam sozinhos. WebSocket seria mais do que o necessário.

### D17 — PDF e Excel no backend
PDF por HTML → PDF (openhtmltopdf) e XLSX por Apache POI, o que garante permissão e números iguais aos da tela. Na Etapa 1, a simulação usa a impressão do navegador para PDF e gera a planilha no navegador.

### D18 — Filiais futuras
`unidade` existe desde já, ligada a turmas e colaboradores, com um único registro. Não há telas de filial nesta versão.

### D19 — Nuvem
**Substituída pela D146.**
Requisitos: região no Brasil, container gerenciado, PostgreSQL gerenciado com recuperação pontual e armazenamento de objetos. **Situação: proposta.**
Recomendo Google Cloud em São Paulo (Cloud Run, Cloud SQL, Cloud Storage), pela operação simples e reversão por revisão. O armazenamento fica atrás de uma interface, então AWS segue possível.
Decisão e custos na Fase 9.

### D20 — Livro é a unidade de progressão
A escola certifica cada livro concluído e classifica níveis pelo CEFR. Vários livros podem estar no mesmo nível, então quem avança é o livro: `livro.proximo_livro_id`, com o nível derivado dele. Substitui a progressão por nível proposta antes.

### D21 — Fonte e ícones servidos pelo próprio sistema
Public Sans e ícones do Material Design (`@mdi/js`, só os usados). Nada é carregado de terceiros, por privacidade e para funcionar em redes restritas. Substitui a fonte do sistema operacional prevista antes.

### D22 — Critérios antecipados para a Fase 2
A pedido da escola, a tela de critérios entrou antes do restante do catálogo. Serviu também para provar tabela, formulário, confirmação e permissões num fluxo real.

### D23 — Pessoas
- Responsável tem cadastro próprio; o aluno guarda só o vínculo (parentesco, principal, recebe comunicados). Editar o contato vale para todos os alunos ligados.
- Menor de 18 anos exige responsável principal com telefone. É leitura nossa, a confirmar com a escola (R5).
- Aluno repetido é o de mesmo CPF ou, sem CPF, mesmo nome e data de nascimento. O sistema recusa e indica o cadastro existente.
- Inativar ou registrar desistência interrompe todos os idiomas. Ao voltar, cada idioma é retomado separadamente, com teste.
- Professor sem turma não vê alunos: a API filtra pelo escopo `PROPRIAS_TURMAS`.

### D24 — Planilhas
`read-excel-file` e `write-excel-file`, carregadas só quando usadas. Quem lê e confere é a API (hoje a simulada, na Etapa 2 o backend com POI); a tela só mostra o resultado. A confirmação confere tudo de novo antes de gravar.

### D25 — Turmas, conflitos e exceções
- A API devolve todos os conflitos de uma vez (409 `conflitos`). Reenviar com `autorizar` exige `excecoes:autorizar`, só da direção, e registra cada tipo dispensado no histórico da turma.
- Ao editar, confere só o que mudou: uma exceção já autorizada não é pedida de novo.
- Conflitos valem dentro do mesmo ano letivo. Aulas encostadas não conflitam. Professor sem disponibilidade cadastrada não gera conflito de disponibilidade.
- A turma guarda uma cópia da avaliação do livro ao ser criada. Se o livro ainda não tem avaliação, recebe a primeira que for ativada.
- Transferência só entre turmas do mesmo livro. Trocar de livro exige sair da turma antes.
- "Quase lotada" a partir de 80% das vagas. É valor nosso, a confirmar (R6).

### D26 — "Sua próxima aula" (pedido da escola)
A página inicial do professor mostrará a próxima aula, calculada dos horários das turmas e das substituições. Ao abri-la, ele faz a chamada e registra o conteúdo ministrado na mesma tela. Salvar a chamada marca a aula como dada. O conteúdo ministrado segue separado do planejamento, como pede a seção 20. Entra junto com a frequência.

### D27 — Frequência na prática
- Quem estava na turma na data entra na chamada. Quem saiu naquele dia já não entra.
- O percentual é do aluno no idioma e no ano: quem troca de turma leva a sua frequência.
- O conteúdo ministrado é opcional ao salvar a chamada e pode ser completado depois, sem aprovação.
- Aceita aula fora do dia normal da turma (reposição), com um aviso. Não aceita data futura.
- O substituto registra só as aulas do período dele. Se ele esquecer, a pendência volta ao titular.
- Quem pode aprovar (coordenação e direção) corrige na hora. O pedido guarda o que muda, de que valor para qual.
- Aula lançada no dia errado é excluída só por coordenação ou direção, com registro no histórico da turma.

### D28 — Notas na prática
- Cada critério nasce com uma avaliação padrão, que vale os pontos dele e só é gravada com a primeira nota. Evita cadastrar 40 avaliações por turma.
- Critério abaixo do mínimo põe em recuperação na hora; total abaixo da média, só com a prova completa. No primeiro caso só aquele critério é refeito; no segundo, qualquer um.
- Quem troca de turma traz as notas do mesmo livro e ano, até receber nota no mesmo critério e prova na turma nova.
- A gravação envia a nota que a tela mostrava. Se outra pessoa mudou antes, nada é gravado.
- Alterar ou apagar nota e lançar ou desfazer recuperação ficam registrados.
- Coordenação também lança notas, por gerenciar avaliações (seção 11). Secretaria só consulta e imprime.
- O boletim não diz aprovado nem reprovado antes do fechamento do ano.

### D29 — Ano letivo na prática
Parte substituída pela D30: o fechamento é do livro, não do ano, e a turma não encerra.
- Reprovado é quem termina com alguma prova em recuperação (escola, 28/12/2026). Nota obrigatória faltando impede o fechamento, não reprova.
- Unidades anteriores à entrada na turma são opcionais. O sistema sugere a prova em que a turma está; a secretaria e a direção mudam por aluno. Opcional sem nota não falta nem entra na média; com nota, conta como as outras. Na transferência, a unidade inicial vai junto.
- Finalizar trava as notas de todos. Antes da confirmação, reabrir devolve ao professor. Depois dela, só coordenação e direção mudam notas e refazem as etapas.
- Reabrir uma turma confirmada não devolve os alunos a ela: eles ficam onde estão, e a nova confirmação ajusta o livro. Quem já está em outra turma ou mudou de livro não é movido, e a tela lista os nomes. Detalha a C16.
- Encerrar a turma à mão continua possível e não gera resultado. Serve para turma cancelada ou livro sem avaliação.
- Mínimos e média são por livro, em Materiais didáticos, editáveis por direção, coordenação e secretaria. Mudança ativada vale para turmas criadas depois.
- Não há períodos de avaliação no ano: a escola avalia por unidades.

### D30 — Turma permanente
Pedido da escola em 28/12/2026. Substitui, na D29, o encerramento da turma no fechamento.
- A turma é sempre a mesma: código, nome, emoji, professor, horários e alunos. O que muda é o livro. Cada livro guarda as próprias notas, observações, chamadas, critérios e fechamento.
- O fechamento é por livro, quando ele termina, e não pelo calendário. Quem não termina até dezembro continua no mesmo livro no ano seguinte. O resultado entra no ano em que foi confirmado.
- Confirmado o resultado, a turma passa para o próximo livro da sequência com quem foi aprovado. No último livro, o curso termina e a turma encerra; nas coleções infantis, a direção escolhe (D113).
- Reprovado sai da turma e fica no mesmo livro, para entrar em outra, porque a regra da escola é repetir o livro. Se ninguém passar, a turma recomeça o livro junta. A saída do reprovado foi confirmada pela escola em 28/12/2026; a turma que recomeça junta é interpretação nossa.
- Reabrir um livro anterior não tira a turma do livro atual. Se um aprovado vira reprovado e ainda não tem nota no livro novo, ele sai da turma e volta ao anterior; com nota, a tela lista o nome para conferência.
- Turma com alunos não encerra à mão. Para cancelar uma, os alunos são retirados ou transferidos antes.
- Endereços: `/avaliacoes/3` é o livro atual da turma 3 e `/avaliacoes/3-1` é o primeiro que ela fechou.
- Conflitos de horário não olham mais o ano, porque a turma continua. O nome não repete entre turmas ativas.
- O emoji é opcional e aceita qualquer um. Não repete entre turmas ativas (D120).

### D31 — Planejamento de aulas
- Um planejamento por turma e dia, escrito pelo professor titular, por quem substitui nesse dia ou pela direção. A coordenação lê, comenta e pede ajuste. A secretaria não tem acesso, como no pedido original.
- Não há aprovação. Um pedido de ajuste é atendido quando o planejamento é editado por quem já viu o pedido. Se o pedido chegar enquanto a pessoa escreve, ele continua em aberto.
- Cada edição guarda o texto anterior dos campos que mudaram.
- Aviso de planejamento não preenchido: aulas de hoje e dos seis dias seguintes, só de turma ativa, com alunos e dentro do ano letivo. O prazo de 7 dias é nosso e irá para Configurações. Fica na página inicial e no módulo; a central de notificações vem na Fase 4.
- Na chamada, o planejado aparece só para consulta. O conteúdo ministrado continua em campos próprios, sem comparação automática.

### D32 — Dashboard e alertas
- Gráficos com ECharts em um componente próprio, sem ngx-echarts: só barras e linha, carregados quando o primeiro gráfico aparece. Todo gráfico tem a mesma informação em tabela, com links, para teclado e leitor de tela.
- Reordenar com o arrastar do Angular CDK, já instalado, em vez de gridster2. Os botões de mover fazem o mesmo que arrastar. Tamanhos fixos: pequeno, médio e grande.
- Cartões, ordem, tamanhos e atalhos são de cada pessoa. O padrão muda por cargo; o professor começa com o que é da rotina dele. Só aparecem cartões que o cargo pode ver. No banco, cabem em `usuario.preferencias`.
- Os filtros dos gráficos ficam no endereço da página. O período vale só para frequência, aprovação e evolução.
- Alertas, só de alunos em turmas ativas e no livro atual. Os limites são nossos, a confirmar com a escola:
  - risco de reprovação: está em recuperação em alguma prova;
  - média baixa: abaixo da mínima do livro;
  - frequência baixa: a mesma regra do módulo de frequência, por idioma e no ano;
  - várias notas baixas: duas ou mais avaliações abaixo da mínima, contando a melhor nota da recuperação;
  - avaliação pendente: a turma já tem notas nela e o aluno não.
- Aniversários mostram dia e mês, sem ano nem idade, e só de quem o cargo pode ver. Quem nasceu em 29/02 aparece em 28/02 nos anos comuns.
- A evolução do número de alunos é refeita pelo histórico de cada aluno, sem tabela nova.
- Próximos eventos e comunicados recentes entram no dashboard com os módulos deles, na Fase 4.

### D33 — Calendário e anexos
- Visões próprias (mês, semana, dia e lista) em vez do FullCalendar: precisamos só ler e abrir eventos, com o visual e a acessibilidade do resto do sistema. No celular, o mês mostra pontos e a lista embaixo.
- Feriado e recesso, da escola toda ou de algumas turmas, são de dia inteiro e fazem o sistema não esperar aula: somem de "Sua próxima aula", das aulas sem registro e dos avisos de planejamento. Registrar uma aula nesse dia continua permitido, para reposição.
- Início e término do ano letivo aparecem no calendário a partir do cadastro de anos, sem cópia.
- Filtrar por turma ou idioma mantém os eventos de toda a escola, que valem para ela também.
- O professor vê os eventos gerais e os das próprias turmas; em evento de várias turmas, só o nome das dele.
- Evento excluído sai das telas e fica registrado para a auditoria.
- Anexos: até 5 por evento, 10 MB cada, PDF, JPG, PNG, DOCX, XLSX ou PPTX. Abrem só para quem vê o evento. Envio que não foi salvo em nenhum registro é descartado depois de um dia. Os limites são nossos. Na simulação ficam no navegador, que guarda poucos megabytes.
- Já vêm os feriados nacionais de data fixa. Os móveis (Carnaval, Sexta-feira Santa, Corpus Christi) e os da cidade são cadastrados pela escola.

### D34 — Andamento das turmas por páginas
- Pedido da escola em 28/12/2026. Ao registrar a aula, o professor informa da página X até a Y. A tela já propõe continuar de onde a turma parou. É opcional: sem a última página, a aula fica sem páginas.
- Página repetida em outra aula conta uma vez só. Páginas puladas aparecem à parte.
- Média é páginas novas por aula, só entre as aulas que registraram páginas. "Na meta" compara essa média com a meta.
- Meta de páginas por aula é da turma, definida pelo professor dela, pela coordenação ou pela direção. Cada mudança fica no histórico. Continua valendo quando a turma muda de livro; a contagem de páginas recomeça.
- Previsão de término: usa a média da turma ou, sem ela, a meta, e conta só dias de aula do calendário, sem feriados e recessos.
- O total de páginas é cadastrado em cada livro. Os números da demonstração são exemplos, a trocar pelos da escola.
- Conta um livro só: o Workbook não entra. A confirmar com a escola.

### D35 — Comunicados
- Publicam: direção e secretaria. Coordenação e professores consultam. A escola pode mudar isso quando houver a tela de permissões.
- A leitura é confirmada em um botão, não ao abrir a página. Só a direção vê quem confirmou, com data e hora. Quem escreveu não entra na conta.
- Data futura agenda: até o dia, só quem publica vê. Depois de publicado, a data não muda.
- Se o texto mudar depois, a confirmação antiga continua registrada, marcada como anterior à edição, e a pessoa pode confirmar de novo.
- Excluir tira das telas e das notificações; o registro continua guardado.

### D36 — Notificações
- Cada aviso é gravado por pessoa, só para quem pode ver o assunto, e nunca para quem fez a ação. O texto é montado no idioma de quem lê.
- Avisos do dia (comunicado agendado, evento de hoje ou amanhã, aluno em risco, aula sem planejamento até amanhã) saem de uma rotina do servidor. Na simulação, a conferência ocorre na consulta.
- Alerta acadêmico vai para o professor da turma, a coordenação e a direção, uma vez por motivo em cada livro.
- Aula sem planejamento avisa só quem planeja. O aviso dá baixa sozinho quando a aula é planejada; o de aprovação, quando alguém decide.
- Cada pessoa desliga os tipos que não quer, menos comunicados.
- Tempo real: na demonstração, a tela consulta a cada 30 segundos; na Fase 7 passa a receber na hora (D16).

### D37 — Usuários e senhas
- O acesso nasce de uma pessoa já cadastrada na equipe. Desligar a pessoa corta o acesso na hora.
- Senha provisória: criada pelo sistema, mostrada uma única vez, com troca obrigatória na primeira entrada. O sistema não envia e-mail.
- Ninguém muda o próprio cargo nem desativa o próprio acesso, e sempre resta ao menos uma direção.
- Bloqueio após 5 erros é fixo. Tamanho mínimo (12), troca periódica (90 dias; 0 desliga) e senhas lembradas (5) são configuráveis.
- A mensagem de acesso desativado só aparece para quem acerta a senha.
- O segundo fator (2FA) e a lista de sessões ficam com Segurança e auditoria.

### D38 — Permissões por cargo (detalha D06)
- Cada cargo tem um alcance (todas as turmas ou só as próprias) e uma lista de permissões. O alcance vale para o cargo inteiro: escopos diferentes por módulo mostrariam telas que se contradizem.
- A direção tem tudo e não se edita, para ninguém trancar a escola do lado de fora.
- Só da direção: usuários e permissões, configurações, segurança, exceções e confirmação do resultado. Só da direção e da coordenação: revisar e reabrir notas e aprovar correção de chamada.
- Toda ação exige poder ver o módulo; ações sobre cadastros exigem alcançar todas as turmas. O servidor confere de novo.

### D39 — Configurações
- Saem do código: frequência mínima, turma quase lotada, média sugerida, vagas sugeridas, prazos de aviso, política de senhas, idiomas e níveis. Os critérios de cada livro continuam no livro.
- Cada seção guarda quem mudou, quando, de quanto para quanto. A imagem da logo não entra no histórico, só o fato de ter mudado.
- Idioma ou nível em uso não sai da lista. Idioma citado em qualquer registro só pode ser desativado.
- O CNPJ aceita letras, conforme o formato em vigor desde 2026.
- Logo: PNG, JPG ou WebP, redesenhada no navegador em tamanho menor. SVG é recusado, porque pode carregar código.
- Limites de anexos (5 arquivos de 10 MB) continuam fixos.

### D40 — Documentos acadêmicos
- Quatro documentos: declaração de matrícula (vínculo ativo com turma), declaração de frequência (período escolhido, falta justificada fora da conta), certificado (um por livro concluído com aprovação) e histórico (aprovações, reprovações e o que está em andamento).
- A prévia não numera. Ao emitir, o documento recebe número sequencial no ano (`0001/2027`) e guarda o que dizia: a segunda via sai igual, mesmo que o cadastro mude. Só a logo é a atual. O PDF não é guardado.
- Certificado cujo resultado foi reaberto ou mudou aparece como sem validade e não se imprime. O registro fica.
- O texto é fixo em português, qualquer que seja o idioma da tela. O certificado é em inglês e segue o modelo impresso que a escola já entrega: papel deitado, cantos azul e vermelho, faixa com o livro.
- Em 29/12/2026 a escola viu duas versões mais decoradas do certificado, uma em dourado e outra em azul e vermelho, e preferiu manter a atual. As duas não foram publicadas e ficam na branch `claude/certificado-decorado`.
- O modelo do certificado mudou em 31/12/2026: vale o D132.
- Assinatura sempre à mão, em espaço próprio. Nada de assinatura digitalizada.
- Na demonstração, todo documento sai marcado como sem validade.
- Até existir o servidor, o PDF sai pela impressão do navegador (D17).

### D41 — Fotos de perfil e mural
- Uma foto por cadastro de aluno ou de colaborador. Quem usa o sistema usa a do próprio cadastro na equipe.
- Quem edita o cadastro troca a foto. Cada pessoa também troca a própria, em Minha conta. O histórico guarda quem trocou e quando, sem a imagem.
- A foto é recortada em quadrado e reduzida no aparelho (320 px, JPEG). O arquivo original e seus metadados, como o local, não são enviados.
- O mural é interno e mostra só pessoas ativas: nome, foto, função e turma. O alcance é o do cargo: o professor vê a equipe e os alunos das turmas dele.
- Módulo próprio (`mural:ver`), liberado de início para todos os cargos.
- Foto de aluno, quase sempre menor, é dado pessoal: o registro da autorização do responsável entra na etapa de LGPD. No servidor, a imagem só sai para quem pode ver a pessoa e nunca por endereço público.

### D42 — Relatórios
- Todos seguem o mesmo formato: filtros, resumo, tabela, folha A4 deitada e planilha. O papel e a planilha levam o período e os filtros usados.
- Os números usam as mesmas contas das telas de origem (frequência, médias, alunos em risco, ocupação). Uma regra não é escrita duas vezes.
- Além de `relatorios:ver`, cada relatório exige a consulta do módulo de onde vêm os dados. O cargo precisa alcançar todas as turmas.
- O Excel é gerado no aparelho com as linhas que a API já devolveu, em vez de no backend (muda a parte de XLSX da D17). A permissão é conferida na consulta. Números e datas vão como valores, e texto nunca vira fórmula.
- O motivo da ausência de professor fica só na ficha, porque pode tratar de saúde.
- A aula conta para quem a deu: o substituto, no período dele.
- Livros feitos antes de a turma existir no sistema entram sem turma.
- A folha tem o visual dos documentos (`moldura.scss`). As páginas são montadas pelo sistema, que mede as linhas no tamanho do papel: cada uma recebe cantos, logo, cabeçalho da tabela e número. Na tela aparecem até 150 linhas; a impressão leva todas.

### D43 — CCA Champions adiado
- A pedido da escola, o módulo sai desta versão e será feito no futuro. Saíram o item do menu, a permissão, o tipo de evento e as tabelas do modelo. Nenhuma tela dele chegou a ser feita.
- Nome e emoji da turma ficam: identificam a turma em todo o sistema.
- Em 29/12/2026 a escola pediu o painel do Champions na TV da recepção. A pontuação voltou, com as regras do site que a escola já usava (D70).

### D44 — Segurança em todas as fases
- Os 15 requisitos da escola são obrigatórios. `docs/SEGURANCA.md` diz como cada um será atendido, provado e em que fase.
- Com vulnerabilidade crítica ou alta em aberto, não se publica, salvo risco aceito por escrito pela direção, com prazo.
- Cada publicação passa por revisão de segurança.
- Consultar dado sensível também é auditado, não só alterar.
- O backup cobre os arquivos, além do banco.

### D45 — Acesso e auditoria
- Duas etapas com código de aplicativo (TOTP), opcional por pessoa. Oito códigos de reserva, de uso único. Sem o celular e sem eles, a direção desliga, e as sessões da pessoa terminam.
- Sessão vence por falta de uso (60 minutos, configurável) e dura no máximo 12 horas. Trocar a senha encerra as outras; nova senha, mudança de cargo ou desativação encerram todas.
- A auditoria compara os dados antes e depois de cada gravação, em um ponto só: módulo novo não depende de alguém lembrar de auditar, e um teste acusa coleção sem definição.
- CPF, telefone e e-mail aparecem mascarados. Endereço, nascimento, textos livres e senha aparecem só como "alterado". Abrir ficha, gerar relatório e exportar também ficam registrados.
- Alertas: conta bloqueada, 10 erros de entrada no mesmo aparelho em 15 minutos, recusas repetidas, cerca de 40 fichas abertas em 10 minutos e backup com falha. Tratar exige dizer o que foi feito.

### D46 — Backups e LGPD
- Restaurar é um pedido com motivo, senha e palavra digitada. O banco em uso não muda (D14).
- Pedido de titular tem prazo de 15 dias (LGPD, art. 19). A direção baixa os dados em planilha, corrige ou anonimiza.
- Anonimizar não tem volta e só vale para quem saiu e para responsável sem aluno ativo. Notas e presenças ficam sem nome. Valores antigos daquela pessoa somem também da auditoria. Texto livre em comunicados e observações de aula não é varrido: precisa de conferência.
- Dados da equipe não são apagados por aqui, por causa da guarda trabalhista.
- Tempo de guarda de quem saiu: 5 anos por padrão, configurável, **a validar com advogado**. Vencido o prazo, a ficha aparece para a direção decidir; nada é apagado sozinho.
- Autorização de imagem fica na ficha do aluno. Foto sem autorização não é impedida, mas aparece em uma lista para a direção. Retirar a autorização apaga a foto e impede outra até nova autorização.

### D47 — Tutorial
- Abre sozinho na primeira entrada, depois da troca da senha provisória. Mostra só o que o cargo da pessoa usa, conforme as permissões.
- Visto ou pulado, fica gravado na conta, não no aparelho. Para rever: "Ver tutorial" no fim do menu e no menu do nome.
- É um passeio pelas telas reais (`cca-guia`): escurece tudo, destaca o item e o item do menu, e explica ao lado. Nada é acionado de verdade durante o passeio.
- "Explicar esta tela" aparece para quem já viu o tutorial. Sair no meio deixa a pessoa na tela; terminar volta para onde ela estava.
- Módulo novo acrescenta seu assunto em `features/tutorial/passos.ts`, com o seletor do que destacar e texto nos três idiomas. Item não encontrado: destaca o título da tela, e o teste `e2e/tutorial.spec.ts` falha.

### D48 — Demonstração online
- Para a revisão da escola, a versão com dados fictícios vai para o Cloudflare Workers (plano gratuito), a partir da branch `demonstracao`. Só ela é publicada.
- Fica fora dos buscadores (`X-Robots-Tag`) e com política de segurança de conteúdo fechada (`frontend/demonstracao/_headers`).
- Não há servidor: cada navegador guarda os próprios dados, e quem tem o link entra pelas contas de exemplo. **Nunca** usar dados reais.
- Não é a hospedagem oficial, que será escolhida na Fase 9.

### D49 — Base do servidor
- Feita antes da aprovação das telas só no que não depende dela: acesso, permissões, configurações lidas do banco e auditoria. Alunos, turmas, notas e os demais módulos esperam a revisão da escola.
- **Permissão:** cada rota declara o que exige. A que não declara é recusada, e um teste percorre todas com cada cargo. A conferência vem antes de ler o que foi enviado. Cargo e permissões são lidos do banco a cada pedido: retirar um acesso vale na hora.
- **Entrada:** conta inexistente, bloqueada e senha errada têm a mesma resposta, no mesmo tempo. Isso muda a demonstração, que avisava "conta bloqueada": quem olha de fora não descobre mais quais contas existem. O texto do erro já explica o bloqueio.
- **Limites:** 5 erros bloqueiam a conta. Em 15 minutos, 10 erros no mesmo aparelho e rede, ou 30 na rede inteira, barram novas tentativas. A escola sai toda por um endereço só, por isso os dois números.
- **Senha certa não zera os erros** enquanto faltar o código da segunda etapa. Errar a senha atual em Minha conta também conta.
- **Dois usuários no banco:** o do sistema não altera a estrutura, a auditoria nem o registro de acessos.
- **Auditoria** ligada à gravação das entidades, na mesma transação. Toda entidade é auditada ou diz por que não.
- **Registro do sistema** sem mensagens de erro do banco, que repetiriam CPF ou e-mail: ficam o tipo da falha e o número do pedido.
- **Primeiro acesso e emergência** por comando no servidor, com senha provisória mostrada uma vez.

### D50 — Valores próprios em cada prova
- Pedido da escola na revisão: no Espacio Joven, a prova escrita de cada unidade vale um valor diferente. A unidade continua valendo 100, e os outros critérios mudam junto.
- O livro escolhe entre um valor por critério (Interchange, Passages) e um valor por critério **em cada prova**, com mínimo opcional também por prova. Vale para qualquer livro.
- Só ativa quando toda prova soma 100 e, no critério marcado com mínimo, toda prova tem o seu. O rascunho pode ficar pela metade.
- `criteriosNaProva` é a única fonte de pontos e mínimos: lançamento, recuperação, boletim e relatórios passam por ela. No banco, `criterio_lacuna`.
- Turmas em andamento continuam com a avaliação em que começaram, como já era (D09).
- O número D49 é da base do servidor, na branch dela.

### D51 — Boletim no modelo da escola
- A escola enviou a imagem do boletim, e ele segue esse modelo em qualquer livro: moldura azul e vermelha, folha A4 deitada, tabela com o total em vermelho e o resumo embaixo (`folha-boletim`).
- Medidas em proporção à largura da folha. No celular as mesmas peças ficam uma embaixo da outra; a impressão sai sempre como no modelo.
- Todo boletim tem espaço para a assinatura da coordenação e dos pais ou responsáveis, acima da legenda, a pedido da escola. As linhas da tabela ficaram um pouco mais baixas para a folha continuar em uma página, mesmo com oito observações.
- O modelo não previa observações nem os dados da escola (Configurações > Documentos): só aparecem quando existem, acima e abaixo da legenda.
- Moldura e ícones são vetoriais. A águia de fundo foi recortada da imagem enviada. Letras Noto Sans e Noto Serif (licença OFL), as mais próximas do modelo.

### D52 — Visual no modelo da escola
- A escola enviou a imagem de um dashboard e pediu essa aparência no sistema inteiro: menu, topo, faixa do título, cartões, botões, tabelas e gráficos.
- A ilustração de Londres foi recortada dessa imagem. Se a escola tiver o original em tamanho maior, basta trocar o arquivo em `public/marca`.
- A águia do menu é a da marca, enviada depois pela escola e redesenhada em vetor (`aguia-menu.svg`). Aparece forte quando sobra espaço abaixo dos itens e suave quando fica atrás deles.
- Onde a imagem tinha dados de exemplo, valem os do sistema: a variação dos números compara com o fim do mês passado e, sem diferença, diz isso.
- O que a imagem não mostrava continua: módulos (agora em "Escola"), filtros dos gráficos (botão "Filtrar gráficos"), cartões extras do dashboard, tema escuro e celular.
- Diferenças conscientes: o eixo da evolução começa em zero, para não exagerar o crescimento; o centro da rosca conta matrículas, porque quem estuda dois idiomas conta em cada um; Relatórios não tem a seta de submenu, porque não há submenu.
- A busca do topo usa as mesmas listas das telas, então respeita o alcance de cada cargo. Na Fase 7, passa a ter um endereço próprio no servidor.

### D53 — Turmas em cartões
- A lista de turmas abre em cartões: emoji, nome, idioma, livro e nível, professor, horário e quantos alunos cabem. O cartão inteiro abre a turma.
- Azul para inglês e vermelho para espanhol, como nos gráficos. O idioma também está escrito.
- A tabela continua no botão "Lista", para ordenar por coluna. A escolha fica no endereço (`?visao=lista`), então se mantém ao voltar de uma turma.
- A pedido da escola, a barra do cartão mostra o progresso no livro (páginas feitas), não a lotação. Alunos e vagas ficam em texto. Sem o total de páginas do livro, o cartão avisa em vez de mostrar porcentagem.

### D54 — No Espacio Joven, o professor divide o que sobra da prova
- **Mudou na D63:** a escola fixou os pontos. A opção "O professor divide" continua no cadastro do livro.
- A escola informou o valor da prova escrita de cada uma das 6 unidades dos cinco livros, com mínimo de 40% dela. Cada unidade segue somando 100.
- O livro marca o critério como "O professor divide" (`Criterio.livre`). Em cada turma e unidade, quem lança notas reparte o que falta entre esses critérios, antes da primeira nota. Zero tira o critério daquela unidade.
- A divisão fica na cópia da avaliação que a turma já guarda (D09): não muda o livro nem as outras turmas. Muda até a primeira nota em um critério dividido, e fica no histórico da turma.
- Média para passar: 60, confirmada pela escola em 28/12/2026. Suposto: uma prova por unidade, porque a escola informou um valor de prova para cada uma.
- Estes livros não têm prova oral (escola, 28/12/2026). Os critérios divididos são thematic class, libro de ejercicios (no lugar de workbook, a pedido da escola) e participação. Tudo pode mudar no cadastro do livro.
- Os dados da demonstração são atualizados sem recomeçar do zero. Livro que alguém já tinha configurado fica como estava.

### D55 — O mesmo cartão em Turmas, Avaliações e Frequência
- A pedido da escola, as três telas mostram as turmas no mesmo cartão (`cca-cartao-turma`). Muda só o rodapé (`cca-medida-cartao`): progresso no livro, média da turma ou frequência no período, com os avisos de cada tela.
- O cartão leva à tela do assunto: em Avaliações, às notas da turma; em Frequência, às aulas dela. Turma em livro sem avaliação aparece sem link em Avaliações.
- A tabela continua no botão "Lista" nas três, com a escolha no endereço (`cca-alternar-visao`).
- As duas consultas passam a devolver os dados do cartão (`DadosDoCartao`), sem a lista de alunos.

### D56 — Alunos em cartões e ficha com um painel por idioma
- A pedido da escola, a lista de alunos abre em cartões: foto ou iniciais, nome, código, situação, livro de cada idioma, turmas e telefone. O telefone é o do aluno ou, sem ele, o do responsável principal, como já era na lista.
- São as mesmas linhas da tabela (`cca-tabela` com `ccaCartao` e `emCartoes`): busca, filtros e páginas valem nas duas formas. A tabela continua no botão "Lista".
- Na ficha, foto, situação e dados pessoais ficam juntos no topo, e cada idioma tem um painel com frequência, média, boletim e turma. Nenhuma informação foi retirada.
- As cores dos idiomas passaram a ter um lugar só (`tom-idioma`).

### D57 — Professores e funcionários no mesmo visual dos alunos
- As três listas usam o mesmo cartão (`cca-cartao-pessoa`); cada tela põe suas linhas. Professor: idiomas, turmas, telefone e e-mail. Funcionário: cargo, setor, telefone e e-mail.
- A busca de professores passou a achar também pelo nome da turma, que agora aparece no cartão.
- Na ficha, foto, situação e dados pessoais ficam juntos no topo, como na do aluno.

### D58 — Tarefa de casa e observações do professor sobre o aluno
Pedido da escola em 28/12/2026. As observações pedagógicas, antes adiadas, entram nesta versão.
- **Tarefa:** quem registra a aula escreve a tarefa para a próxima. Na aula seguinte, marca por aluno: fez, em parte ou não fez. Sem marcação não conta contra o aluno; "todos fizeram" pula quem faltou.
- A conferência é salva à parte da chamada, em qualquer ordem, e só vale para a tarefa da última aula registrada antes daquele dia.
- A ficha e o lançamento de notas mostram a contagem no livro. O sistema não calculava a nota de workbook; a escola definiu a regra em 29/12/2026 (D60).
- **Observações:** ficam na ficha do aluno, com autor e data. São internas: não vão para boletim, documentos nem relatórios. As do boletim (`boletim:observar`) continuam separadas.
- Permissões novas, `anotacoes:ver` e `anotacoes:escrever`. De fábrica: professor (só alunos das próprias turmas), coordenação e direção. A secretaria não vê, por privilégio mínimo; a direção pode mudar. A escola mudou isso na D61: a secretaria vê.
- O professor lê também o que os colegas escreveram sobre um aluno seu. Só o autor edita; excluir, o autor ou quem alcança todos os alunos.
- A auditoria registra quem criou, mudou ou excluiu, sem o texto. A cópia da LGPD inclui as observações, e a anonimização as apaga.
- Os dados da demonstração são atualizados sem recomeçar do zero. Cargo que já vê alunos ganha as permissões novas (professor e coordenação).

### D59 — Histórico de tarefas de casa por turma
- Pedido da escola em 29/12/2026. Fica dentro da ficha da turma, como a escola pediu. Mostra as 5 tarefas mais recentes, com um botão para ver todas.
- Por aluno: total no livro atual, com quem mais deixou de fazer primeiro. É a mesma conta da ficha do aluno.
- Por tarefa: todas as da turma, inclusive de livros anteriores, com quem fez e quem não fez.
- Tarefa cuja aula seguinte já foi dada e ninguém foi marcado aparece como "Não conferida", com o caminho para conferir. Sem aula seguinte, "Aguardando a próxima aula".
- Usa a permissão de ver frequência (`frequencia:ver`): o professor vê só as próprias turmas. Conferir continua só de quem registra a aula.

### D60 — Nota de workbook pelas tarefas de casa
- Regras da escola em 29/12/2026. Substitui, na D58, a parte em que o professor decidia a nota.
- **Conta:** fez vale 1, em parte vale metade e não fez vale 0. A média das tarefas conferidas vira os pontos do critério. Ex.: 4 de 5 em um workbook de 15 dá 12.
- Tarefa sem marcação, como a de quem faltou no dia, fica fora da conta. Sem nenhuma marcação não há nota, e o professor digita.
- **Unidade:** ao passar a tarefa, o professor escolhe a unidade e informa as páginas. A unidade já vem da última tarefa. Ela diz em qual prova do boletim a tarefa conta. Página ou instrução: basta uma das duas.
- **Vai direto para o boletim**, sem ninguém lançar, e muda a cada conferência.
- **O professor pode digitar outra nota**, e ela vale mais. Apagar volta para a conta. As duas trocas ficam no histórico de alterações do boletim.
- Nota calculada não tem recuperação própria: para mudar, corrige-se a marcação ou digita-se outra nota.
- **Livro fechado não muda:** com as notas finalizadas, a tarefa que conta nelas não pode ser conferida, trocada de unidade nem excluída junto com a aula. Reabrir as notas libera.
- O critério é escolhido no cadastro do livro, um por livro. Vem marcado em Workbook (Interchange e Passages) e em Libro de ejercicios (Espacio Joven), que usa os pontos que o professor deu a ele na divisão.
- Tarefas registradas antes desta versão ficam sem unidade e não mudam nota nenhuma até alguém escolher.

### D61 — Secretaria vê as observações; avaliação dos livros infantis
- Escola, 29/12/2026. A secretaria **vê** as observações do professor sobre o aluno (muda a D58), mas não escreve, edita nem exclui. A direção pode mudar em Usuários e permissões.
- Guess What I, II e III e Global Changer Starter, I e II têm 8 unidades.
- **Guess What:** uma prova por unidade; prova escrita 20 (mínimo 8), Thematic Class 30, Workbook 30 (pelas tarefas de casa, D60) e Participação 20. Recuperação com total abaixo de 60 ou prova abaixo de 8.
- **Global Changer:** uma prova por unidade; prova escrita 60 (mínimo 24), Thematic Class 10, Workbook 20 (pelas tarefas) e Participação 10. Recuperação com total abaixo de 60 ou prova abaixo de 24.
- Na demonstração, só o rascunho de fábrica é completado; o que a equipe já preencheu fica como está.

### D62 — Responsável técnico e atualizações depois do deploy oficial
- Definido em 29/12/2026: o responsável técnico é o dono do projeto. O nome e o contato não entram aqui, porque o repositório é público; vão para a configuração do ambiente na fase 9.
- Ele recebe os alertas de queda e de segurança, tem o acesso à hospedagem e aprova cada publicação.
- Proposta para as fases 9 e 10: um ambiente de teste com dados fictícios e o oficial; mudança passa primeiro pelo de teste; backup e revisão de segurança antes de cada publicação oficial.
- Continuam em aberto: um substituto para quando ele não puder atender e o encarregado de dados (LGPD).

### D63 — Espacio Joven com pontos fixos
- **Mudou na D90:** Libro de ejercicios e Participação não valem mais o mesmo, e não há mais meio ponto.
- Escola, 29/12/2026. Em todas as unidades dos cinco livros: Thematic Class vale 20, e Libro de ejercicios e Participação ficam com metade cada um do que sobra. Ex.: prova de 58, 20, 11 e 11. Sobra ímpar dá meio ponto (4,5 e 4,5 na unidade 2 do A2.2).
- O professor não divide mais, e as notas podem ser lançadas direto. Prova escrita, mínimo de 40% e média 60 não mudam.
- Na demonstração, unidade que já tem nota em Thematic Class, Libro ou Participação fica com a divisão que o professor fez, para não mudar o boletim. Livro que a escola mexeu e notas finalizadas também ficam.

### D64 — Turmas fictícias com nome de país e bandeira
- Pedido da escola, 29/12/2026. Só nos dados fictícios: Canadá, Japão, Austrália, Itália, México e Egito. Turma que a equipe já renomeou fica como está.
- O Windows não desenha emoji de bandeira. O sistema leva uma fonte só de bandeiras (78 kB, Twemoji, licença em `public/fontes/LICENCA.txt`), baixada apenas quando há uma na tela. Vale para qualquer país que a escola escolher.

### D65 — Escolha de bandeira ou emoji da turma
- Pedido da escola, 29/12/2026: escolher qualquer bandeira ou emoji ao criar ou editar uma turma. Substitui a lista curta e o campo de digitar.
- Janela com 1.923 emojis em 9 categorias, bandeiras primeiro, busca por nome no idioma da pessoa e tons de pele. Quem quiser um que não está na lista, como um casal com tons diferentes, cola na busca.
- Dados do pacote emojibase-data 18 (MIT), gerados por `scripts/gerar-emojis.mjs` em `public/emojis`. São baixados só ao abrir a janela.
- **O desenho é o do aparelho de quem vê:** no iPhone, os da Apple; no Windows e no Android, os deles. Os desenhos da Apple são protegidos e não podem ser distribuídos com o sistema. As bandeiras de países usam a fonte da D64, iguais em todo lugar.
- Emoji recente que o aparelho não desenha some da lista dele. Falta a bandeira de Sark, que a fonte ainda não tem.

### D66 — Reposição de aula por aluno
- Regras da escola, 29/12/2026: a falta reposta **vira presença**; a reposição é uma aula com um professor, em dia e horário marcados; **só a falta justificada** pode ser reposta (mudança pedida no mesmo dia; antes eram todas).
- A chamada guardada não muda. A troca acontece ao contar, em um só lugar (`situacoesDe`), e vale para frequência, alerta de 70%, boletim, documentos, dashboard e relatórios. No relatório de faltas, aparece como "Reposta".
- Marcam: direção, coordenação, secretaria e professor (permissão `reposicoes:marcar`). O professor marca só para si, nas turmas dele. Confirma quem dá a reposição, a coordenação ou a direção, a partir do dia; a confirmação pode ser corrigida.
- Recusa professor ocupado ou ausente e aluno em outra aula. Vários alunos podem repor juntos, no mesmo horário.
- "Não veio" mantém a falta, que pode ser marcada de novo. Falta já reposta precisa ter a reposição corrigida antes de a chamada ser corrigida ou a aula excluída.
- Falta sem justificativa precisa ser justificada na chamada antes. Se uma correção tira a justificativa, a reposição marcada sai junto.
- Podem ser repostas as faltas justificadas do ano ou do livro atual, de quem segue estudando o idioma. O professor recebe um aviso quando outra pessoa marca com ele.

### D67 — Histórico escolar com todos os boletins
- Pedido da escola, 29/12/2026: o histórico traz, no mesmo arquivo, todos os boletins do aluno, do primeiro livro ao atual. O boletim é o mesmo da tela (D51), com as observações.
- Ajuste da escola no mesmo dia: o documento inteiro é em pé, com uma página por ano letivo. Os livros feitos no mesmo ano dividem a página, e o tamanho se ajusta para caber. O livro em andamento entra com a média parcial. O boletim avulso continua deitado, no modelo aprovado (D51).
- No histórico só a coordenação assina os boletins; a assinatura dos pais ou responsáveis fica no boletim avulso.
- Quem saiu no meio de um livro tem o boletim no ano em que saiu.
- Os cantos das folhas passaram a ser formas de cor cheia (`canto.ts`), e não um degradê: alguns leitores de PDF borravam o degradê, e a borda vermelha ficava rosa. Vale para todos os documentos e relatórios.
- Quem trocou de turma no meio do livro tem um boletim só, o da turma nova, que já traz as notas.
- Livro feito antes do sistema não tem notas por prova: aparece no resumo, com o aviso "Sem boletim no sistema".
- Vale a regra da segunda via: o histórico emitido guarda os boletins daquele dia e não muda depois. O emitido antes desta mudança fica como saiu. A anonimização da LGPD limpa também o nome e as observações guardados nele.
- A demonstração ganhou uma turma concluída (Irlanda, Interchange Intro), para existir aluno com mais de um boletim.

### D68 — Matrícula e rematrícula com contrato
- Pedido da escola, 29/12/2026. O documento é o contrato que a escola usa ("INTER - PASSAGES"), com a mesma ordem, os mesmos quadros e as cláusulas sem mudança. A pedido da escola, no mesmo dia, ganhou o logo, as cores e a letra dos outros documentos, sempre em duas folhas. O que varia virou campo, preenchido pelo cadastro ou por direção e secretaria.
- Os valores ficam **só no contrato**: não há controle de pagamento. O total e o valor com desconto são calculados.
- O contrato emitido guarda uma cópia de tudo e não muda depois. Para corrigir, cancela-se com motivo e faz-se outro. A numeração recomeça a cada ano e não repete número.
- Um contrato válido por aluno, idioma e ano. Quem assina precisa ter CPF: o responsável do menor, ou o próprio aluno adulto.
- A assinatura é no papel. A secretaria registra a data e anexa a cópia (PDF, JPG ou PNG), que pode vir depois.
- Rematrícula todo ano: a direção abre o período, e a lista mostra quem falta renovar, quem falta assinar e quem já renovou, idioma por idioma.
- Permissões: secretaria e direção fazem; só a direção muda o período, o texto e os valores sugeridos. A coordenação não vê, mas a direção pode liberar. Abrir um contrato ou a cópia assinada fica na auditoria. A exportação e a anonimização da LGPD incluem os contratos.
- A confirmar com a escola: o texto cita material da Cambridge (13.1), então pode faltar um modelo para espanhol; a renovação automática (13.3) convive com a rematrícula anual; a numeração pula de 13.1 para 13.3 e tem dois itens "b)".
- Dois modelos, informados pela escola em 29/12/2026, com **mensalidade fixa** e desconto digitado em cada contrato por quem faz a matrícula: R$ 199,90 (Global Changer, Interchange Intro, 1, 2 e 3, Passages e Espacio Joven) e R$ 179,90 (Pippa and Pop e Guess What). O modelo sai da coleção do livro do aluno. Coleção sem modelo: quem faz o contrato escolhe. O desconto começa vazio e é obrigatório (0 vale), para ninguém esquecer.
- Só a direção muda a mensalidade e os outros valores de cada modelo. As cláusulas são as mesmas nos dois.
- O **valor do livro** também é digitado em cada contrato, por direção ou secretaria (pedido da escola, 29/12/2026). Começa vazio e é obrigatório (0 vale). Saiu dos modelos.

### D69 — Pippa and Pop: livros sem prova
- Informado pela escola em 29/12/2026: Pippa and Pop I, II e III, nesta ordem, com 9 unidades cada e sem prova. Cada unidade vale 100: participação 20, comportamento 40, workbook 30 e atividade extra 10. O boletim tem uma coluna por unidade.
- Sem prova, nenhum critério tem mínimo próprio: só o total abaixo de 60 leva à recuperação (média confirmada pela escola).
- O workbook sai das tarefas de casa, como nos outros livros, e o professor pode mudar.
- Nível CEFR e total de páginas ficam em branco até a escola informar.

### D70 — TV da recepção e pontos do CCA Champions
- Pedido da escola em 29/12/2026. Um tipo de acesso só para a TV abre direto a tela da recepção e não alcança mais nada: o que ele pode ler é uma lista fechada, conferida antes de qualquer permissão. Só a direção cria essa conta, que não é de nenhuma pessoa.
- Quatro painéis se alternam: aniversariantes do mês (com destaque para o dia), avisos, CCA Champions e eventos e feriados. Direção e secretaria escolhem o que aparece, o tempo de cada tela (10 a 120 segundos) e escrevem os avisos. Painel sem nada para mostrar é pulado; o Champions aparece sempre.
- A senha da TV não é provisória nem vence, porque ninguém fica ao lado para trocar. A sessão dura até 180 dias, ou 30 sem uso. Desativar a conta ou gerar outra senha derruba a TV.
- Aniversariantes aparecem com os dois primeiros nomes e a turma. A idade, antes de fora, virou opção (D116). **A foto do aluno só aparece com a autorização de uso de imagem valendo**; sem ela, ficam as iniciais. A tela é pública.
- Comunicados internos, prazos, reuniões pedagógicas e eventos de uma turma só não vão para a TV.
- O Champions segue o visual e as regras do site da escola: pontos por turma, semana e forma de pontuar; quatro trimestres e o geral; quem pontuou. Lançar de novo a mesma semana corrige, não soma. Mudar o valor de uma forma de pontuar não muda o que já foi lançado. Empate divide a posição.
- Direção, coordenação e secretaria lançam para qualquer turma; o professor, só para as dele. Os pontos do site antigo não foram trazidos.
- As letras do painel vão junto com o sistema (licença livre), sem buscar nada em outro site.
- No servidor (Fase 7): conta sem colaborador, tabelas da TV e do Champions.
- Ajuste pedido pela escola no mesmo dia: a área se chama **Painéis**, e o CCA Champions tem item próprio no menu, com o lançamento de pontos, a classificação e as formas de pontuar. As permissões são separadas (`champions:ver`, `champions:lancar`, `champions:editar`).
- O painel entra com nome de usuário, não com e-mail (4 a 30 caracteres, sem `@`, para nunca se confundir com um e-mail). As pessoas continuam com e-mail. Na demonstração, o acesso pronto é `ccapainelrecep`. Ele só mostra: não tem menu nem nada para alterar.

### D71 — Gerador de documentos e turmas da escola
- Pedido da escola em 29/12/2026. As dez folhas do gerador que a escola usava entram no sistema com o mesmo desenho, em inglês e espanhol, comparadas pixel a pixel com o original. Todos os cargos usam (`gerador:ver`, `gerador:editar`); a direção pode mudar em Usuários.
- A turma preenche livro, professor, dias, horário e alunos. O que se troca na tela vale só para aquela impressão. O professor vê só as próprias turmas e alunos.
- Critérios e pontos vêm do cadastro do livro, não de uma tabela fixa. Livro sem prova não tem tabela de notas; usa a geral.
- Feriados, recesso e eventos vêm do Calendário, sem assunto interno nem evento de uma turma só. Entraram os feriados móveis, os do Distrito Federal e o recesso de julho do arquivo.
- Materiais e solicitações de livros ficam guardados para a equipe. O professor só apaga o que ele mesmo pediu. Os pedidos de livro entram na exportação da LGPD e somem na anonimização.
- Não vieram: entrada pelo Firebase, lista de equipe e cópia de segurança do arquivo, porque o sistema já tem as dele.
- As folhas em espanhol mantêm o dourado escolhido pela escola, que tem pouco contraste na tela. Em inglês, três textos pequenos ficaram mais escuros que no original para dar leitura.
- **Turmas:** 46 cadastradas, com os cinco professores do arquivo (só o primeiro nome). O arquivo não traz livro, horário nem alunos: ficam em branco, com o livro "Livro a definir". As três de espanhol ficaram com a única pessoa que dá espanhol na lista: a escola confirmou.
- No servidor (Fase 7): tabelas de materiais e pedidos, e turma sem livro definido.

### D72 — O sistema abre só com o cadastro da escola
- Pedido da escola em 29/12/2026: sair com os dados fictícios e manter as turmas e os professores dela. Saíram alunos, responsáveis, professores, turmas, aulas, notas, contratos, comunicados, eventos, avisos, pontos, acessos e cópias de exemplo.
- Continuam livros, critérios, feriados, recesso, dados e contrato da escola e as formas de pontuar. O total de páginas dos livros era um palpite e voltou a ficar em branco.
- Os acessos prontos continuam, porque sem eles ninguém entra. As pessoas inventadas viraram "Direção CCA", "Coordenação CCA" e "Secretaria CCA"; o de professor mostra as turmas de Amanda.
- Quem já usava o link perde os exemplos e fica com o que cadastrou ou renomeou. Aula, nota e presença de aluno de exemplo saem junto com ele. Todos entram de novo uma vez.
- Voltar ao início agora pede confirmação, porque pode apagar cadastro de verdade.
- Os testes seguem com as pessoas e turmas fictícias, que a escola não vê (`CCA_EXEMPLOS`), e há testes próprios do sistema vazio.

### D73 — Tela de entrada
- Pedidos da escola em 29/12/2026: visual novo, "Sistema de Gestão Escolar", idiomas por bandeira em bolinhas abaixo do formulário, botão de tema claro e escuro, e logo centralizada em todos os aparelhos.
- A bandeira não diz o idioma para quem usa leitor de tela: cada botão tem o nome do idioma, que também aparece ao passar o mouse.
- O tema e o idioma escolhidos antes de entrar passam para a conta da pessoa.
- "Entrar para testar" só existe na demonstração.

### D74 — Conversation Club
- Pedido da escola em 29/12/2026: aula de conversação com presença, que dá pontos à turma no CCA Champions.
- Cada encontro tem dia, horário, idioma, professor e tema opcional, como na folha da escola, e junta alunos de todas as turmas ativas. Pode ser marcado antes; a presença, só no dia ou depois.
- A presença é marcada pela busca do nome, que olha todas as turmas. A pedido da escola, aparecem só os nomes que começam com as letras digitadas, na mesma sequência e em ordem alfabética: sobrenome e turma não entram, e acento não atrapalha. Escolher o aluno já salva; não há botão de salvar. Quem estuda dois idiomas pontua para a turma do idioma do encontro.
- Cada aluno presente vale 10 pontos para a turma dele, e cada vencedor da dinâmica, mais 5: os valores que já existiam no Champions, que continuam editáveis. Mudar o valor não muda encontro já registrado.
- **Os pontos são calculados da presença, não copiados.** Corrigir ou excluir o encontro corrige a classificação. Por isso as duas formas de pontuar não podem mais ser removidas nem lançadas à mão, a não ser em turma sem aluno cadastrado, por quantidade. O que já tinha sido lançado à mão continua valendo e pode ser diminuído.
- Escolha da escola: direção, coordenação e secretaria marcam qualquer encontro; o professor, só os que ele dá, e ali vê nome e turma de todos os alunos, sem mais nada.
- Escolha da escola: não muda a frequência da turma, e quem não vai não leva falta. A ficha do aluno mostra a que encontros ele foi.
- O dashboard do professor mostra os encontros que ele dá, no mesmo estilo da próxima aula, com "Abrir Conversation Club": os de hoje, os próximos e os dos últimos 7 dias sem presença.
- Nos textos em português, o nome vai no feminino: "a Conversation Club".
- O painel aberto lê os pontos de novo a cada minuto. Na demonstração, só vê o que foi marcado no mesmo navegador; entre aparelhos, depende do servidor.
- No servidor (Fase 7): tabelas de encontro e de presença no encontro.

### D75 — Dois perfis de coordenação
- Pedido da escola em 29/12/2026: um perfil para a coordenação que dá aula e outro para a que não dá.
- "Coordenação" continua igual. "Coordenador/Professor" (`COORDENACAO_PROFESSOR`) tem tudo da coordenação, na escola toda, e mais três permissões que valem **só nas próprias turmas**: fazer a chamada, justificar falta e planejar aula.
- O limite das três fica no código (`DE_QUEM_DA_AULA`), porque o alcance do cargo é um só e o deste é a escola toda. A direção pode tirar qualquer uma, mas não estendê-las às outras turmas.
- O nome "Coordenador/Professor" foi escolhido pela escola.
- O link de teste tem um acesso próprio para ele, "Coordenador/Professor CCA", em Professores e sem turmas. Não usa o nome de ninguém da escola, e não existe na versão oficial.
- Exige ficha em Professores, como o cargo de professor: é ela que liga a pessoa às turmas.
- O dashboard mostra a próxima aula e a Conversation Club de quem as dá. Os avisos de aula sem planejamento chegam só pelas próprias turmas.
- Quem já usava o sistema recebe o cargo novo com as permissões que a escola tinha escolhido para a coordenação, mais as três.
- No servidor (Fase 7): o cargo novo e o alcance por permissão.

### D76 — Turmas de teste no link da equipe
- Pedido da escola em 30/12/2026: ao menos uma turma por livro, com alunos, notas e faltas, para testar.
- São 20 turmas, chamadas "Teste" e o nome do livro, com o emoji 🧪. As 46 da escola não mudam, e os professores são os que já existem.
- Cada turma tem cinco alunos, sempre nas mesmas situações: vai bem; tem falta e falta justificada; está em recuperação; já se recuperou; falta demais (abaixo de 70%). O sobrenome começa por "Teste" e a ficha diz que é fictício.
- Interchange Intro, Guess What I e Espacio Joven A1 já têm todas as notas, para testar o fechamento e o certificado.
- Quem já usava o link recebe as turmas uma vez, sem perder o que cadastrou. Quem apagar as suas não as recebe de novo.
- O total de páginas dos livros continua em branco: a escola ainda não informou.
- A versão oficial não tem nada disso. Muda, no link de teste, o que a D72 dizia.

### D77 — Teste de carga antes de publicar
- Aprovado em 30/12/2026: a versão oficial só vai ao ar se passar em um teste com 1.000 alunos fictícios, alguns anos de histórico e 50 funcionários ao mesmo tempo.
- Meta: as telas principais abrem em até 2 segundos em um celular comum.
- Para chegar lá, no servidor (Fase 6): listas por página, índices por aluno, turma e data, e os totais do dashboard calculados no banco. Cada tela recebe só o que mostra.
- O link de teste não serve de medida: sem servidor, o navegador guarda tudo e refaz as contas a cada tela.

### D78 — App e portal do aluno ficam para um futuro distante
- Em 30/12/2026 a escola pediu para registrar as duas ideias no plano, sem data. Nada é construído agora.
- Ordem sugerida: sistema instalável pelo navegador, portal do aluno e do responsável, e só então as lojas de aplicativos.
- O servidor (Fase 6) não ganha telas nem acessos para isso, mas não deve supor que todo usuário é funcionário.
- Antes do portal, a escola define o que o aluno e o responsável veem, conforme a LGPD. Observações internas não aparecem por padrão. O teste de carga (D77) é refeito com o novo número de pessoas.

### D79 — Entrar abre sempre o dashboard
- Pedido da escola em 30/12/2026. Vale para todos os cargos, também depois de a sessão terminar sozinha ou de abrir um link direto sem ter entrado.
- Com a sessão aberta, atualizar a página ou abrir um link direto continua levando à página pedida: ali ninguém está entrando de novo.
- A conta da TV continua indo direto para os painéis (D70).

### D80 — Thematic Class com dia, tema e quatro critérios
- Pedido da escola em 30/12/2026. Critérios: fala, desenvoltura, criatividade e capricho. Cada um vale um quarto dos pontos que o livro dá à Thematic Class. Os quatro são preenchidos juntos, ou nenhum.
- Respostas da escola: uma Thematic Class pode dar a mesma nota em mais de uma unidade, e o professor também marca e muda o dia nas próprias turmas.
- Direção, coordenação e secretaria marcam em qualquer turma. A secretaria não lança notas, como já era.
- A soma vira uma avaliação comum em cada unidade escolhida. Ela só muda na Thematic Class; na tela de notas aparece pronta, com o caminho para lá. Recuperação continua na tela de notas.
- "Definir dias" aceita várias datas e lista só as turmas com aula nelas. Turma com aula em mais de uma recebe a Thematic Class em uma só, escolhida na lista; sem escolha, vale a primeira. Turma sem horário cadastrado aparece à parte, porque o sistema não sabe em que dia ela tem aula: hoje são as 46 turmas da escola.
- As unidades escolhidas juntas precisam dar os mesmos pontos. Se a unidade já tem outra nota de Thematic Class, vale a média, que é a regra de sempre para duas avaliações do mesmo critério, e a tela avisa.
- Turma sem livro definido, ou com livro sem este critério (Pippa and Pop), aceita o dia, mas não a nota.
- Com notas lançadas, não dá para apagar, passar para data futura ou trocar por unidade de outro valor. O sistema não descarta nota nem recuperação sem alguém pedir.
- Os pontos do CCA Champions pela apresentação vêm da nota desde a D85.

### D81 — Domínio próprio na versão oficial
- **O domínio é `ccaidiomas.com.br`**, comprado pela escola e informado em 30/12/2026. Substitui os dois nomes pensados antes. **Lembrar na Fase 9, antes de colocar o sistema no ar.**
- Site em `ccaidiomas.com.br` e sistema em `portalcolaborador.ccaidiomas.com.br`. O site está no ar desde 30/12/2026, com o portal "em preparação"; o sistema entra na Fase 9. O DNS do domínio fica na Cloudflare.
- O e-mail público da escola é `ccaidiomas@gmail.com`, e não uma caixa no domínio.
- O site fica no domínio principal e o sistema no subdomínio `portalcolaborador`, escolha de 30/12/2026 (no mesmo dia, antes, `painelcolaborador`). Substitui o caminho `/painelcolaborador`, pedido antes: o subdomínio não custa outro domínio, separa a sessão do sistema da página pública e deixa hospedar e atualizar cada um por conta própria.
- A ligação entre site e sistema é feita na implantação oficial (Fase 9), a pedido da escola: preencher `sistema` em `site/publico/contato.js`. Até lá o botão não aparece.
- O cookie de sessão vale só para o subdomínio, sem `Domain`, para o site nunca o receber.
- As imagens, letras e traduções do sistema não dependem mais da raiz do endereço, o que também permite usar um caminho.

### D82 — Site de divulgação separado do sistema
- Pedido da escola em 30/12/2026: um site para o público no domínio principal. O sistema fica no subdomínio `portalcolaborador` (D81).
- Páginas estáticas em `site/publico/`, sem bibliotecas nem serviços externos. Nada é guardado: o formulário só monta a mensagem, e a própria pessoa envia pelo WhatsApp dela.
- Só traz o que a escola já informou. Sem preços, número de alunos, depoimentos ou fotos.
- As faixas "para quem" de cada livro infantil são redação nossa, a conferir pela escola. Valem também para as sugestões de "Qual é o seu curso?" (`curso.js`), que sempre lembram o nivelamento de quem já estudou.
- Visual refeito a pedido da escola: desenhos de alunos feitos para o site (`arte/`), sem fotos nem pessoas reais, descoberta do curso, frases para ouvir e atalhos para o WhatsApp.
- Paleta e elementos da tela de login, a pedido da escola: azul-marinho com brilho, águia ao fundo, faixas vermelha e branca, vermelho da logo com contorno branco e títulos em letra pesada, parecida com a da logo (Alfa Slab One, licença livre).
- Endereço e horários enviados pela escola em 30/12/2026; a cidade vem do contrato. "Aberto agora" usa o horário de Brasília e não conhece feriados.
- Cabeçalho escolhido depois de duas versões recusadas (cápsula transparente e barra branca): azul-marinho da página, logo grande no centro sobre o brilho da tela de login, faixas vermelha e branca em curva por baixo e o menu dividido dos dois lados. Ao rolar, logo e curva diminuem. Até 1300 px vira o botão Menu.
- Nível de cada livro no site (`niveis.js`): Pippa and Pop Pre-A1; Guess What I Pre-A1 a A1, II e III A1; Global Changer Starter Pre-A1 a A1, I A1, II A2; Interchange Intro A1, 1 A2, 2 e 3 B1; Passages 1 B2, 2 C1; Espacio Joven pelo nome. Vem do catálogo da editora, que às vezes diverge entre páginas; Interchange 2 e 3 são sugestão. Entraram no cadastro do sistema em 31/12/2026, a pedido da escola (D132).
- Seis frases do dia a dia: "How are you?", "Nice to meet you!", "See you tomorrow!", "¿Cómo estás?", "¡Mucho gusto!" e "¡Hasta mañana!". A própria escola vai gravar os áudios, em ritmo natural e lento; até lá ficam só escritas. A voz artificial do aparelho saiu porque soava robótica, e as gravações livres encontradas tinham som ruim ou frases pouco úteis.
- Cada frase com gravação tem `som/nome.mp3` e `som/nome-lento.mp3`, e `data-som="nome"` faz aparecer os botões Natural e Lento. O lento é gravado devagar: esticar o som deixa a voz metálica. Quem gravar precisa autorizar o uso da voz no site.
- WhatsApp e telefone já estão em `contato.js`. E-mail e Instagram foram informados em 30/12/2026 e entram junto com o domínio, porque revelam o nome dele (D81).
- Publicação aprovada em 30/12/2026, em um projeto próprio (`cca-site`) que publica a branch `site`. Até o registro do domínio, usa o endereço provisório da Cloudflare.
- Os dados de contato ficam em um arquivo só, `contato.js`. Enquanto faltar algum, o topo mostra o aviso de prévia com a lista.
- No mesmo dia o site foi adiado e depois retomado, já para o domínio novo (D81).
- O site leva à entrada do sistema pelo **Portal do colaborador** (antes Painel do colaborador), no menu e no fim da página. É só um link: login, senha e permissões continuam no sistema.
- O **Painel do aluno** também tem aba, a pedido da escola. O portal em si continua no futuro distante (D78): até existir, a página diz que está em preparação e leva à secretaria pelo WhatsApp.
- O endereço do sistema fica em `contato.js`, montado a partir do domínio em que o site está, sem escrever o nome dele no código. Se ficar vazio, o botão não aparece e a página diz o que falta.

### D83 — Leitura de recados e notificações
Detalha D35 e D36. As regras de quem publica, quem recebe e quem vê as confirmações não mudaram.
- Comunicados em três grupos: **Para ler**, **Agendados** (só quem publica) e **Já publicados**. "Para ler" inclui o que a pessoa confirmou e mudou depois.
- A lista mostra o começo do texto, com até 160 letras. Abrir o comunicado continua não valendo como confirmação.
- Quem acompanha as leituras vê na lista quantos confirmaram. Quem leu antes da edição não entra nessa conta; dentro do comunicado, continua aparecendo como "Leu antes da edição".
- Depois de confirmar, aparece um botão para o próximo comunicado a ler.
- No sino, a não lida fica com fundo azul, marca lateral e ponto. Clicar abre o assunto, e ela passa a branca, mas continua na lista: até 6 mensagens, as não lidas antes.
- Urgente vem primeiro no sino e em "Para ler". Na página de notificações, a ordem continua pela hora.
- Notificações separadas em Hoje, Ontem, Últimos 7 dias e Antes, com um ícone e uma cor por assunto. Os filtros são botões com a quantidade, e só aparecem os assuntos que a pessoa recebeu.
- Para o servidor: a lista de comunicados passa a trazer `trecho`, `mudou` e `confirmacoes` (`null` para quem não tem `comunicados:leituras`).

### D84 — Horários da escola toda
- Vale para quem vê todas as turmas. O professor continua com a grade das próprias aulas.
- Três formas de ver, guardadas no endereço: **Semana** (horas nas linhas, dias nas colunas), **Por dia** (um dia, com o livro de cada turma) e **Por professor** (um professor por linha).
- Aulas no mesmo horário ficam uma embaixo da outra e a linha cresce. Antes dividiam a largura do dia e, com seis turmas, o texto sumia.
- Computador abre na semana; tela estreita abre no dia de hoje. Com professor, turma ou aluno escolhido, abre sempre na semana, que mostra tudo dele.
- Sábado só aparece quando há aula. Turma sem horário não some: fica em uma lista no fim, com link para completar o cadastro.
- Na visão por professor, a aula com substituto continua na linha do titular, com o nome de quem substitui.

### D85 — Pontos do Champions pela Thematic Class
- Pedido da escola em 30/12/2026: ao receber a nota da Thematic Class, o aluno já dá à turma os pontos de "Apresentação | Thematic Class" (hoje, 5).
- Vale ter apresentado, não o valor da nota. Zero nos quatro critérios não pontua.
- Uma vez por Thematic Class, mesmo com a nota em várias unidades. Conta na semana do dia dela, ainda que a nota seja lançada depois; mudar a data muda a semana.
- Os pontos são calculados da nota, como os do Conversation Club (D74): corrigir ou apagar a nota corrige a classificação. O valor fica fixado na primeira nota.
- Por isso esta forma de pontuar não pode mais ser removida nem lançada à mão. Exceções: turma sem aluno cadastrado, por quantidade, e turma sem livro ou com livro sem esta nota (Pippa and Pop), que de outro modo nunca pontuaria.
- O que já estava lançado à mão na mesma semana continua valendo e não soma de novo com a nota.
- Ao salvar as notas, um aviso diz quantos pontos a turma ganhou, e ele continua na página da Thematic Class.
- **Histórico de pontos** (`/champions/historico`): cada linha mostra o dia, a turma, a forma de pontuar, os alunos, a conta e de onde veio, com o caminho para o encontro ou a Thematic Class. No lançamento à mão, mostra quem lançou. No topo, quanto veio de cada forma de pontuar, que também serve de filtro; abaixo, uma linha compacta por ponto, agrupada por dia, com ícone e cor fixos para cada forma. A soma é a mesma da classificação do período.
- A pedido da escola, no mesmo dia, todos os cargos veem o histórico de todas as turmas, com o nome dos alunos que pontuaram. Nos pontos de outro professor, "Abrir" só aparece quando a pessoa pode ver aquele encontro ou Thematic Class. Lançar à mão continua restrito às próprias turmas.
- No topo do CCA Champions fica "Como pontuar", com o valor de cada forma. Logo abaixo, a página já abre com o histórico geral, sem nenhum filtro: os 5 pontos mais recentes e "Mostrar mais pontos" para os seguintes. "Lançar pontos" é um botão ao lado de "Ver o painel" e abre uma página própria, porque quase todos os pontos entram sozinhos. "Filtrar o histórico" leva à página com turma, período e forma de pontuar, e lá "Todas as turmas juntas" tira os filtros. No geral, os pontos de todas as turmas no mesmo dia aparecem lado a lado, cada um com o nome da turma.
- No servidor (Fase 7): `origem` na forma de pontuar e o valor fixado na Thematic Class.

### D86 · Uma regra só para todas as buscas
- Pedido da escola: digitar "ca" deve mostrar só nomes que começam com "ca", na mesma sequência. Antes, a busca achava as letras em qualquer parte do nome, do sobrenome e dos outros campos.
- Vale em todas as buscas: listas, busca do topo, mural, comunicados, Thematic Class, reposições, Conversation Club, responsável já cadastrado, emojis e filtro de aluno dos relatórios. A regra está em um lugar só, `shared/buscar.ts`.
- Os outros campos, como código, turma, professor, CPF, telefone e e-mail, só entram quando nenhum nome começa com o que foi digitado, e também pelo começo. Assim, "ca" não traz quem só tem o responsável ou a turma com essas letras, e ainda dá para achar por telefone.
- Os nomes achados vêm em ordem alfabética. Sobrenome não acha ninguém. Acento, maiúscula e espaço a mais não atrapalham.
- Em títulos de comunicado e temas de Thematic Class, sem título que comece assim, vale o começo de qualquer palavra. Nos emojis, os nomes que começam com o texto vêm primeiro, e os do mesmo assunto depois.

### D87 · Páginas do livro em PDF no gerador
- Pedido da escola: um botão no perfil de cada livro leva ao gerador, que mostra o PDF e imprime só as páginas escolhidas: por intervalo (todas, pares ou ímpares), digitando ("1, 3, 5-8") ou tocando nelas.
- Quem edita os materiais envia, troca ou remove o PDF no perfil do livro (desde a D119, só a secretaria e a direção). Quem usa o gerador só vê e imprime. Só PDF, conferido pelo conteúdo, até 100 MB (limite nosso).
- Em "Páginas do livro", cada livro cadastrado já tem o seu lugar, com a situação do PDF e o envio ali mesmo. Livro novo aparece sozinho.
- Os números são os impressos no livro: o perfil guarda em que folha do PDF está a página 1. As folhas antes dela aparecem como "Início" e entram só pelo toque.
- **Direitos autorais:** só entram arquivos que a escola tem autorização para copiar, e a tela de envio diz isso. Cópia sem autorização da editora não entra no sistema nem no repositório, que é público. Os testes usam um PDF fictício, só com números.
- Na demonstração, o arquivo fica só no navegador de quem enviou (IndexedDB). No servidor (Fase 7): bucket privado, antivírus, `GET/PUT/PATCH/DELETE /api/livros/{id}/pdf` e a mesma permissão.
- O leitor é o `pdfjs-dist`, da Mozilla (Apache 2.0), carregado só nesta tela. As páginas viram imagem para imprimir: 200 pontos por polegada até 40 páginas e 150 acima disso.
- **Impressão por PDF.** Na primeira versão o sistema imprimia a própria tela, e a escola recebeu páginas cortadas: margem e tamanho dependiam do navegador e da impressora. Agora ele monta um PDF A4 só com as páginas marcadas, cada uma inteira, centralizada e com 7 mm de beirada, e o abre em outra aba. Página deitada ganha folha deitada. Se o navegador bloquear a aba, o PDF fica no botão de baixar.

### D88 · Provas em PDF, uma por lacuna do boletim
- Pedido da escola em 30/12/2026: um espaço no perfil de cada livro para anexar as provas e um seletor de unidades para imprimir, também no gerador.
- A quantidade não é digitada: vem da mesma divisão do boletim (`provasDoLivro`). Interchange tem 8 (de 2 em 2), Passages 12, Espacio Joven 6. Pippa and Pop não tem prova e a tela diz isso. Se a divisão mudar, as lacunas mudam junto, e a prova enviada antes continua no perfil, marcada como fora do boletim atual, para ser removida.
- Vale para a prova o que já valia para o livro (D87): quem edita os materiais envia, troca e remove (desde a D119, só a secretaria e a direção); quem usa o gerador, professores inclusive, vê e imprime; só PDF, até 100 MB e só com autorização para copiar. A prova abre com todas as páginas marcadas, porque costuma sair inteira.
- No servidor (Fase 7): `GET/PUT/DELETE /api/livros/{id}/provas/{lacuna}`, no mesmo bucket privado, com registro de quem enviou, removeu e abriu.

### D89 · Solicitações entre a equipe, com som
- Pedido da escola em 30/12/2026: um cartão no dashboard, como um help desk, em que o professor pede, por exemplo, a impressão de uma prova, e a secretaria recebe na hora, com som.
- Quatro tipos: prova, páginas do livro, material e outro assunto. Vai para um setor (secretaria, coordenação ou direção), e não para uma pessoa: qualquer pessoa do setor atende. Os dois perfis de coordenação recebem o que é da coordenação.
- Todos os cargos podem pedir. Vê o pedido quem fez e o setor que recebe; a direção vê e atende todos. Para os outros, o pedido não existe (404).
- Situações: nova, em andamento, concluída, recusada (com motivo) e cancelada (só por quem pediu). Pedido encerrado não reabre; faz-se outro.
- O cartão é o primeiro do dashboard, no mesmo estilo dos outros (a faixa azul da primeira versão destoava, segundo a escola), e o destaque são três números que abrem a lista: pendentes, em andamento e realizadas. Quem atende conta o que é do setor; a direção, todos os setores; o professor, o que ele pediu. Recusadas e canceladas não entram nos números e ficam em "Encerradas".
- **O som ao entrar mudou na D92.** O som toca uma vez por aviso novo, em qualquer página, só para quem recebe. Cada pessoa pode desligar o seu; o botão toca o som ao ligar e ao desligar, a pedido da escola. O navegador só permite som depois do primeiro clique na página; se o pedido chegar antes, toca nesse clique.
- O aviso de solicitação não pode ser desligado nas notificações, como o de comunicado, porque alguém espera resposta.
- **Limite da demonstração:** os dados ficam em um navegador só. O pedido feito em um computador não chega a outro; isso começa na Fase 7, com o servidor (D16).
- No servidor: `GET/POST /api/solicitacoes`, `GET /api/solicitacoes/opcoes`, `GET /api/solicitacoes/{id}`, `PUT /{id}/situacao` e `POST /{id}/mensagens`.

### D90 · Novos critérios dos livros de espanhol
- Tabela enviada pela escola em 30/12/2026, para os cinco livros do Espacio Joven. Prova escrita, mínimo de 40%, Thematic Class 20 e média 60 não mudam.
- O que sobra é repartido em números inteiros, com o Libro de ejercicios sempre valendo mais que a Participação: 22 vira 12 e 10; 13 vira 7 e 6. Os 30 conjuntos da tabela seguem essa conta, e um teste guarda a tabela inteira.
- Turmas em andamento passam para os novos valores nas unidades em que Libro e Participação ainda não têm nota lançada. Unidade com nota fica como estava, para o boletim não mudar, assim como livro que a escola alterou e notas finalizadas. Nas turmas de teste, as notas são ajustadas na mesma proporção.

### D91 · Som de chegada das solicitações
- A escola enviou em 30/12/2026 um vídeo com o som que quer: duas notas de sino quase juntas (sol♯ e ré♯) e uma mais aguda logo depois (dó), que somem em pouco mais de um segundo.
- O som é recriado pelo próprio navegador (`som.ts`), com as notas, os tempos e os volumes medidos no vídeo. O áudio do vídeo não foi copiado: é de outra pessoa, e o repositório é público.
- Substitui as três notas da D89. Quando toca, para quem e como desligar não mudam.

### D92 · Som ligado a cada entrada, e solicitações no tutorial
- Pedido da escola em 30/12/2026. Toda vez que a pessoa entra no sistema, o som de solicitação volta ligado, mesmo que ela o tenha desligado antes. Desligar vale até sair.
- Quem entra e tem pedido pendente para o próprio setor vê quantos são e ouve o som uma vez, mesmo que já tenha ouvido aquele pedido. Pedido em andamento não conta. A direção ouve pelos que são para a direção, não pelos dos outros setores.
- Recarregar a página com a sessão aberta não é entrar: não liga o som nem toca de novo.
- O tutorial ganhou o assunto Solicitações: pedir e acompanhar, para todos; atender e o som, só para quem recebe pedidos.

### D93 · Tutorial guiado de todas as telas
- Pedido da escola em 30/12/2026: o tutorial explica o CCA Champions e todas as funcionalidades. Assuntos novos: Livros e provas, Thematic Class, Conversation Club, CCA Champions e Painéis da TV. Dashboard, pessoas, notas, dia a dia, documentos e administração ganharam passos.
- O passeio completo ficou longo (67 passos na secretaria), por isso a abertura continua oferecendo cada assunto separado, e dá para sair a qualquer momento.
- Cada cargo vê só os passos do que pode usar. Um teste confere que toda tela do menu tem ao menos um passo em cada cargo: tela nova sem explicação faz o teste falhar.

### D94 — Início do servidor completo
- Autorizado por quem responde pelo projeto em 30/12/2026. As telas continuam podendo mudar; a demonstração segue no ar, com dados fictícios, até a ligação (Fase 7).
- Ordem: acessos novos, livros e critérios, equipe e alunos, turmas e ano letivo, frequência, notas e fechamento, planejamento, calendário e comunicados, matrículas, e o resto (painéis, Champions, Conversation Club, Thematic Class, solicitações, gerador, documentos, relatórios e LGPD).
- Permissões e ponto de partida de cada cargo ficam em `backend/src/test/resources/permissoes-das-telas.json`, conferido por um teste do servidor e um das telas: mudar um lado só faz o teste falhar.
- **Conta da TV:** tem uma linha própria em `colaborador`, do tipo `PAINEL`, só para ter nome e número. Não aparece entre as pessoas da equipe, não vira conta de pessoa e nem o contrário. No servidor, até as rotas que só pedem entrada a recusam, menos ver a sessão e sair.
- O cookie da TV dura até 180 dias, para ela voltar sozinha depois de desligada. O das pessoas some ao fechar o navegador.
- A primeira migration foi ajustada em vez de ganhar outra, porque nenhum banco oficial existe ainda. Depois da primeira instalação, toda mudança é uma migration nova.

### D95 — Livros e avaliação no servidor
- Os 22 livros, a sequência e os critérios que a escola já aprovou entram junto com o banco (`V2__catalogo.sql`). Um teste de cada lado confere que são iguais aos das telas (`livros-das-telas.json`).
- Uma avaliação em uso nunca é reescrita: mudar cria outra versão, e a turma segue com a que tinha.
- O banco também recusa prova que não soma 100, mesmo que o programa erre. Com critério livre, precisa sobrar o que o professor dividir.
- Livro que já teve aluno ou turma não troca de idioma. Os PDFs entram com o módulo de arquivos.

### D96 — Professores e funcionários no servidor
- Desativar a pessoa na ficha encerra as sessões dela na hora. Ninguém desativa a si mesmo por ali, e sempre resta alguém da direção.
- Outros módulos podem recusar uma mudança na ficha sem que a equipe os conheça (`GuardaDaEquipe`). As turmas usarão isso para impedir a saída de professor com turma ativa.
- Abrir uma ficha fica na auditoria. Voltar a ela em 10 minutos conta uma vez só, e 40 fichas em 10 minutos geram alerta.
- O motivo da ausência pode ser de saúde: a auditoria diz só que as ausências mudaram.
- O histórico das fichas passou a ter uma tabela só (`movimento`).
- A foto entrou com o módulo de arquivos (D107).

### D97 — Alunos e responsáveis no servidor
- Quem vê só as próprias turmas recebe a ficha sem CPF, endereço nem observação administrativa, e não abre a lista de responsáveis. Aluno fora do alcance responde como se não existisse.
- Um cadastro por vez: duas pessoas salvando o mesmo aluno ao mesmo tempo não criam dois (ver a fila em D98).
- A planilha é lida no servidor (`fastexcel`), sem macro nem fórmula externa. Arquivo pequeno que cresce demais ao abrir é recusado. Na confirmação, tudo é conferido de novo, sem confiar no que a tela devolve.
- A auditoria passou a registrar também mudança em listas ligadas à ficha, como os responsáveis, sem mostrar o conteúdo.
- Notas (D101), foto e autorização de imagem (D107) já entraram na ficha, e a anonimização veio com a LGPD (D108).

### D98 — Ano letivo e turmas no servidor
- Cada livro que a turma faz é uma linha (`turma_ciclo`), com o professor e a versão da avaliação daquela época. O livro anterior não muda quando a turma segue.
- Cada passagem do aluno pela turma também é uma linha (`vinculo`) e nunca é apagada. O banco só aceita uma turma por idioma de cada vez.
- **Fila única:** mudanças em alunos, turmas, livros e professores entram uma de cada vez (`Fila`), porque as regras envolvem todos eles. Assim, duas pessoas não ocupam a mesma última vaga, nem um professor é desativado enquanto recebe uma turma. Importar mil alunos segura a fila por alguns segundos.
- Conflito impede por padrão. Só quem tem `excecoes:autorizar` dispensa, e cada tipo dispensado fica no histórico da turma. Editar outra coisa depois não pede a autorização de novo.
- O substituto vê a turma e os alunos dela só durante o período. Quem tem alcance "próprias turmas" para alunos vê só os das turmas em que dá aula, mesmo que possa ver todas as turmas. Aqui o servidor é mais restrito que a demonstração.
- O banco oficial começa sem ano letivo: a direção cadastra o primeiro antes da primeira turma.
- O fechamento, o resumo do ano, a unidade inicial de quem entra com o livro em andamento, a meta de páginas e as fotos entraram com os próprios módulos.
- Professor com substituição marcada para hoje ou depois não pode ser desativado: a aula ficaria sem ninguém. O sistema diz em quais turmas. Decidido pela escola em 30/12/2026; vale no servidor e nas telas.

### D99 — Frequência no servidor
- Aula só existe com a chamada salva. Uma por turma e por dia, garantida pelo banco: duas pessoas salvando juntas gravam uma só.
- As somas de presença são feitas no banco. A falta reposta vale presença na soma, e a chamada guardada não muda (D66).
- Cada mudança de presença fica na auditoria por aluno, com o antes e o depois. O texto da justificativa, que pode ser de saúde, não vai para a auditoria.
- O substituto vê todas as aulas da turma durante o período, mas só registra os dias dele.
- Reposição marcada ou feita só existe uma por falta, também garantido pelo banco.
- Feriados, recessos, planejamento e meta de páginas foram ligados depois (D100).
- O histórico de tarefas, a trava das notas finalizadas e as fotos entraram com os próprios módulos. Os encontros da Conversation Club também (D111).

### D100 — Calendário, planejamento e andamento do livro no servidor
- Um só lugar responde se há aula no dia (`Agenda.temAula`): turma ativa, com alunos, com horário naquele dia, em ano letivo cadastrado e fora de feriado e recesso. Usam essa resposta as aulas sem chamada, a próxima aula, o planejamento e a previsão do fim do livro. A reposição só consulta o feriado e o recesso.
- Em feriado, a chamada ainda pode ser salva: a escola pode ter dado a aula. Ela só deixa de ser cobrada.
- Evento excluído sai das telas e fica no banco, com quem excluiu e quando.
- O planejamento é um por turma e por dia, garantido pelo banco. Cada edição guarda o texto anterior.
- Pedido de ajuste só é atendido por quem leu o último comentário: um pedido que chega enquanto o professor escreve continua em aberto.
- Quem não tem permissão de planejamento recebe a aula sem o texto planejado. É o caso da Secretaria.
- A meta de páginas é da turma, vai para o histórico dela e só entra quando muda.
- Os anexos dos eventos entraram com o módulo de arquivos (D107). Os dias de Thematic Class (D112) e os próximos eventos no dashboard também.

### D101 — Notas, boletins e fechamento no servidor
- A conta é feita com números exatos e arredondada uma vez só, no resultado, para duas casas; a metade sobe. Critério, prova e livro têm um lugar único: `avaliacoes/dominio/Calculo`.
- A avaliação padrão de cada critério só é criada na primeira nota. Até lá, a tela recebe a avaliação sem número.
- Cada gravação confere tudo antes de gravar: uma nota errada ou mudada por outra pessoa recusa o envio inteiro.
- Toda nota criada, mudada ou apagada vai para a auditoria. A mudança de uma nota já lançada também aparece no boletim de quem acompanha a escola toda.
- O resultado do aluno em cada livro é uma fotografia do dia da confirmação: livro, professor, média e faltas não mudam se o cadastro mudar.
- Reabrir apaga os resultados e guarda os que valiam. Na nova confirmação, só quem mudou de resultado muda de livro. Quem já seguiu outro caminho (outra turma, notas no livro novo ou curso interrompido) fica na lista para conferir, e o sistema não mexe nele.
- As perguntas de outros módulos (a tarefa ainda pode mudar? em que prova a turma está?) são respondidas por interfaces deles, para não haver dependência em círculo.
- A nota da Thematic Class entrou com o módulo dela (D112), e os pontos do Champions, com o dele (D114).

### D102 — Comunicados e notificações no servidor
- O aviso é gravado junto com a ação que o causou: se a ação falha, o aviso não existe. Os módulos avisam por uma porta só (`compartilhado/avisos`), sem conhecer o módulo de notificações.
- Ninguém é avisado do que ele mesmo fez, do tipo que desligou ou depois de perder o acesso. A conta da TV não recebe avisos.
- Ligados: conta bloqueada, alerta de segurança, permissões mudadas, ausência, troca de titular e de horário, substituição, correção de chamada, reposição, comentário no plano e as etapas do fechamento.
- Conferidos quando a pessoa consulta o sino: comunicados e eventos a cada consulta; aluno em risco e aula sem planejamento, contas mais pesadas, no máximo a cada dez minutos. Planejar dá baixa na hora.
- Texto livre não viaja no aviso: motivo da ausência, justificativa, comentário e motivo da substituição ficam só na tela de origem. O aviso de risco leva o nome do aluno, a turma e o tipo do problema, e só chega a quem lança nota dele.
- Aviso de risco usa as permissões de notas e de frequência da pessoa, e sai uma vez por motivo em cada livro.
- Excluir um comunicado tira das telas e dos avisos; ele fica no banco com quem excluiu e quando.
- Os anexos dos comunicados entraram com o módulo de arquivos (D107). Os avisos de solicitação também (D117). **Falta ligar:** envio na hora para a tela aberta (Fase 7). Os avisos do aluno anonimizado são apagados (D108).

### D103 — Fotos de pessoas e intercâmbio no site
- O repositório é público: enviar uma foto já é publicá-la. Foto de pessoa só é enviada depois que a escola confirma a autorização de quem aparece; de criança, a do responsável, por escrito.
- As fotos vão sem os dados do aparelho e do local, e sem nome na página.
- O texto do CCA Abroad só diz o que a escola informou: a parceria com a Egali Intercâmbio e os destinos das camisetas (Canadá e Santiago). Datas, duração, valores e exigências ficam para a conversa.
- As fotos só têm o fundo recortado ou esmaecido; as pessoas não são alteradas. Foto nova precisa da largura e da altura certas na página: sem isso, o menu para no lugar errado no Safari.
- A escola confirmou em 31/12/2026 a autorização de todas as pessoas das fotos atuais, inclusive a dos responsáveis pela criança.

### D104 — Configurações e documentos no servidor
- Cada parte das configurações é gravada sozinha. O histórico guarda quem mudou, quando e só o que mudou; a aplicação não consegue alterá-lo nem apagá-lo.
- Enquanto a escola não grava nada, valem os dados do contrato dela e os números padrão, iguais aos das telas.
- A logo só é aceita se o começo do arquivo for mesmo de PNG, JPEG ou WebP, até cerca de 500 KB. SVG fica de fora, porque pode carregar código.
- Idioma ou nível em uso não sai. Quem usa responde por uma interface do catálogo: livros, turmas ativas, professores e testes de nivelamento.
- O documento emitido guarda o que o papel dizia no dia: escola, aluno, assinatura e conteúdo. A segunda via sai igual; só a logo é a atual.
- O número recomeça a cada ano e não se repete, garantido pelo banco. O emitido não se altera nem se apaga.
- O certificado aponta para o resultado do livro. Se o livro for reaberto ou o resultado mudar, aparece como sem validade; confirmado de novo com aprovação, volta a valer.
- Quem emite documentos vê, no histórico, todos os livros e boletins do aluno, mesmo sem outra permissão de notas. As alterações de nota não saem no papel.
- Emitir fica na auditoria e no histórico do aluno. A prévia conta como consulta ao aluno, porque mostra o CPF; abrir um documento emitido por outra pessoa também fica registrado.
- O texto e os valores do contrato entraram com as matrículas (D110). Os dias de eventos do dashboard entraram com o dele. O prazo de guarda e a limpeza dos documentos do aluno anonimizado entraram com a LGPD (D108).

### D105 — Relatórios no servidor
- Os 16 relatórios usam as mesmas contas das telas de notas, frequência, planejamento e turmas. Nenhuma regra foi escrita de novo no módulo de relatórios.
- Cada relatório exige `relatorios:ver` e as permissões dos módulos de onde vêm os dados. As colunas, os tipos e as permissões ficam em um arquivo só, conferido pelos testes do servidor e pelos das telas.
- Os filtros vão no corpo do pedido, porque podem ter nome de aluno e endereços ficam em registros. O nome procurado também não entra na auditoria.
- Gerar um relatório fica na auditoria como consulta. O mesmo relatório refeito em até dez minutos conta uma vez só, e muitas consultas em pouco tempo geram o alerta que já existe.
- O motivo da ausência do professor e o da substituição não saem nos relatórios: podem tratar de saúde.
- A aula de um dia com substituto conta para quem substituiu. Em livro passado, conta para o professor daquele livro.
- Nas recuperações contam as deste livro, inclusive as feitas na turma de onde o aluno veio no meio dele. As de uma vez anterior, em que ele foi reprovado, não contam. Nos dados simulados essas ainda entram na soma.
- "Alunos em risco" passou a ter um cálculo só no servidor, usado pelo relatório e pelos avisos, e pronto para o dashboard. Nota que falta lançar aparece no relatório, mas não vira aviso sobre o aluno.
- **Falta ligar:** o relatório de notas de um ano inteiro pode passar de 10 MB; compactar as respostas entra na configuração do servidor (Fase 9).

### D106 — Dashboard e busca do topo no servidor
- Cada parte do dashboard sai da mesma conta da tela de origem: riscos, médias, frequência, eventos e comunicados. Quem não tem a permissão da origem recebe a parte vazia, e não só escondida.
- O professor vê números, gráficos, riscos, aniversariantes e atividades só das turmas dele. O histórico dos alunos na lista de atividades é só de quem vê a escola toda.
- "Como estava no mês passado" e a evolução são refeitas pelo histórico de cada aluno e de cada turma; nada disso é guardado em separado.
- Aniversariante sai com o dia, sem o ano: a idade não aparece. Quem nasceu em 29 de fevereiro é lembrado no dia 28 nos anos comuns.
- As escolhas de cartões são de cada pessoa, ficam no banco e não vão para a auditoria, por serem gosto pessoal.
- A busca do topo segue a regra única (D86) e procura no servidor, com até cinco resultados por grupo. O termo vai no corpo do pedido, porque costuma ser nome de aluno e endereços ficam em registros.
- **Para a integração (Fase 7):** a busca das telas ainda baixa as listas inteiras; passa a usar `POST /api/busca`, esperando a pessoa parar de digitar.

### D107 — Fotos, anexos e mural no servidor
- **Onde ficam:** em uma pasta do próprio servidor, fora do que é publicado, e não em um serviço de nuvem à parte: menos um custo e menos um lugar com dados de alunos. Trocar por nuvem depois muda uma classe só (`Armazem`).
- Cada arquivo é cifrado antes de ir para o disco, com nome sorteado. Quem copiar a pasta não abre os arquivos nem sabe de quem são. Arquivo alterado no disco é recusado. **A chave do servidor precisa estar guardada fora dele:** sem ela, o backup dos arquivos não abre.
- **Anexos:** valem os limites de sempre (5 por registro, 10 MB cada, PDF, JPG, PNG, DOCX, XLSX e PPTX). O servidor confere o conteúdo, recusa macro e pacote que cresce demais ao abrir, e passa o antivírus.
- **Sem antivírus, nada entra.** Se ele estiver fora do ar, o envio é recusado com aviso, em vez de guardado sem conferir. Arquivo recusado pelo antivírus não é guardado e vira alerta de segurança.
- O anexo abre só para quem vê o evento ou o comunicado, e sempre para baixar. Enviado e não salvo, só quem enviou vê, e some depois de um dia. Cada pessoa tem até 50 nessa situação.
- Um arquivo pertence a um registro só, e só entra no registro o que foi enviado pela mesma pessoa que está salvando.
- **Fotos:** a imagem é desenhada de novo no servidor, para não sobrar local, aparelho nem outro dado escondido. Trocar ou remover apaga a anterior do disco.
- A autorização de uso de imagem entrou junto: retirar apaga a foto na hora e impede outra até nova autorização (D41 e LGPD).
- O mural mostra só quem está ativo, sem dado de contato. O professor vê a equipe e os alunos dele.
- As imagens anexadas em eventos e comunicados são guardadas como vieram, sem regravar: podem trazer o local da foto. Só as de perfil são limpas.
- Os PDFs de livros e provas entraram com o gerador (D118), e a pasta entra na cópia de segurança (D109). As fotos na TV entraram com os painéis (D115). A anonimização já apaga a foto (D108).

### D108 — LGPD no servidor
- Valem as regras de D46: só a direção, prazo de 15 dias, resposta obrigatória, pedido concluído uma vez só.
- **Anonimizar** pede a senha de novo e a palavra ANONIMIZAR. Senha errada conta para o bloqueio da conta. Só vale para aluno que não estuda mais e para responsável sem aluno ativo. Quem só era responsável por aquele aluno é anonimizado junto.
- **Some:** nome (também os antigos), CPF, contatos, endereço, observações, anotações da equipe, justificativas de falta, foto, autorizações de imagem, avisos com o nome dele, o nome na linha do tempo das turmas e no fechamento do livro, e os dados nos documentos já emitidos. Do nascimento fica o ano.
- **Fica, sem dono:** notas, presenças, reposições feitas e resultados, para os números da escola continuarem certos. Da auditoria fica quem mexeu, quando e em que campo, sem os valores.
- Ou limpa em todo lugar, ou em nenhum.
- A aplicação continua sem poder mudar a auditoria nem os documentos. A limpeza é uma função do próprio banco, que só age sobre cadastro já anonimizado: uma aplicação invadida não consegue usá-la para apagar rastros de quem está ativo.
- **A cópia dos dados** traz tudo o que o sistema guarda da pessoa e fica registrada na auditoria. A da equipe existe, mas os dados dela não são anonimizados, por obrigação trabalhista.
- Cada módulo entrega e limpa a própria parte (`DadosPessoais`). Um teste para quando aparece tabela nova ligada a aluno, até alguém tratar dela.
- **Não é varrido:** texto livre em comunicados, eventos, planos, observações de aula, motivo de correção e resposta de pedido, e nome de arquivo anexado. Precisa de conferência.
- **Backups** antigos ainda têm os dados até vencerem (90 dias). Se um deles for restaurado, a anonimização feita depois dele precisa ser refeita: o comando de restauração lista quem (D109).
- Os contratos entraram com as matrículas (D110). A Conversation Club (D111), a Thematic Class (D112) e o Champions (D114) também entraram. As solicitações (D117) e os pedidos de livro (D118) também.

### D109 — Backups no servidor
- Cada cópia leva o **banco e os arquivos** (anexos e fotos) do mesmo instante, com o sistema em uso.
- A cópia do banco é cifrada em blocos com a `CCA_CHAVE`. Cortar, alterar ou trocar um pedaço impede abrir. Os arquivos já são cifrados no disco e saem assim.
- Só vale como **concluída** depois de relida do disco, decifrada e comparada com o original. O hash mostrado é o do arquivo guardado.
- Anexos e fotos são copiados **uma vez só**, porque o conteúdo deles nunca muda.
- Arquivo que o sistema usa e sumiu ou estragou no disco não para a cópia, mas gera alerta. Falha também gera alerta e fica na lista.
- Uma cópia por vez, mesmo com dois servidores ligados.
- Usa o `pg_dump` do próprio PostgreSQL, na mesma versão do banco ou mais nova. Os testes passaram a usar o PostgreSQL 16.
- **Sem a `CCA_CHAVE` nenhuma cópia abre.** Ela precisa estar guardada fora do servidor.
- **Ensaio:** a última cópia é restaurada no banco `cca_ensaio`, separado e fechado para a aplicação. Compara a versão, a quantidade de registros de cada tabela e abre cada anexo e foto. Depois tudo é apagado de lá. Se falhar, gera alerta.
- **Restaurar de verdade** é um comando no servidor (`abrir-backup`), que monta a cópia ao lado, em banco e pasta vazios. Recusa o banco em uso e destino com algo dentro. A troca é feita pelo responsável técnico, depois de conferir.
- Anexo ou foto que não abre não impede o resto de voltar: o comando lista o que faltou.
- O comando diz quem foi **anonimizado depois da cópia**, para refazer (D108). Só consegue se o banco em uso ainda existir. Foto apagada depois da cópia também volta.
- **Rotina:** todo dia a partir das 3h; a de domingo é a semanal. Se o servidor estava desligado, copia quando voltar. Falhou, tenta de novo depois de uma hora, até três vezes no dia.
- O ensaio roda sozinho depois da cópia do dia, quando o último bom tem 29 dias ou mais.
- **Limpeza:** cópia de mais de 90 dias sai, e com ela os anexos que só ela usava. Só acontece depois de uma cópia nova dar certo. A que tem restauração pedida fica.
- **Pedido de restauração** na tela: motivo, senha e a palavra RESTAURAR, um por vez, e pode ser cancelado (D46).
- **Falta (Fase 9):** levar a cópia para outra conta, fora do servidor. Até lá ela fica na mesma máquina, e perder a máquina é perder as duas.
- O nome da cópia leva data, hora e milésimos. Só com os segundos, duas cópias seguidas empatavam e a "mais nova" saía por sorteio; apareceu em um teste, em 31/12/2026.

### D110 — Matrículas e contratos no servidor
- Valem as regras do D68, conferidas pelo servidor. O texto inicial e os dois modelos são um arquivo só (`contrato-inicial.json`), que os testes das telas comparam com o delas.
- **O contrato emitido não muda nem pelo banco:** a aplicação só tem permissão para gravar a situação, a data da assinatura e o motivo do cancelamento. Não pode apagar.
- A mensalidade é sempre a do modelo do livro. Outro valor na chamada é ignorado.
- Duas pessoas emitindo ao mesmo tempo: uma consegue e a outra recebe o aviso de contrato repetido. O banco também impede dois válidos para o mesmo aluno, idioma e ano.
- Abrir o formulário, a prévia, o contrato ou a cópia assinada fica na auditoria, porque mostram CPF e endereço. A lista de contratos não os mostra.
- A cópia assinada só abre para quem vê contratos.
- LGPD: a cópia dos dados traz os contratos do aluno e os que o responsável assinou. A anonimização apaga a cópia assinada, o texto e os dados da pessoa; ficam número, datas e valores. O contrato que um responsável anonimizado assinou também é limpo.
- **Número com vírgula em campo de número inteiro é recusado em todo o servidor.** Antes, 10,5 virava 10 sem aviso.
- Os pedidos de livro entraram com o gerador (D118). A lista mostra os 500 contratos mais recentes; a paginação entra na Fase 7.

### D111 — Conversation Club no servidor
- Valem as regras do D74, conferidas pelo servidor.
- A presença é gravada um aluno por vez, com a turma em que ele estava. Duas pessoas marcando o mesmo encontro juntas não apagam o trabalho uma da outra.
- O valor dos pontos fica guardado no encontro na primeira presença. Mudar o valor depois não muda encontro antigo. Tirando todos, o próximo a ser marcado usa o valor do dia.
- As formas de pontuar que o sistema lança sozinho já estão no banco (10, 5 e 5). A tela que as edita entra com o módulo do Champions.
- Quem alcança só as próprias turmas vê e marca só os encontros que dá, e não consegue passá-los para outro professor. Encontro alheio responde como inexistente.
- Cada presença marcada ou tirada fica na auditoria, com o aluno. Excluir o encontro tira as presenças junto e deixa um registro só.
- LGPD: os encontros entram na cópia dos dados. Na anonimização a presença fica, ligada a um cadastro já sem nome, porque os pontos são da turma.
- Idioma com encontro marcado não pode ser apagado das configurações.
- A soma desses pontos na classificação entrou com o Champions (D114).

### D112 — Thematic Class no servidor
- Valem as regras do D80 e do D85, conferidas pelo servidor.
- A soma dos quatro critérios vira uma avaliação comum em cada unidade escolhida, ligada à Thematic Class. A tela de notas recusa mudar, apagar ou excluir essa avaliação.
- Mudar a unidade leva a nota junto. Se isso, ou apagar a nota, fosse perder uma recuperação já lançada, nada muda e a pessoa é avisada.
- Duas pessoas lançando a mesma nota: a primeira vale, e a outra recebe o aviso de conflito.
- Marcar várias turmas de uma vez vale por inteiro ou não vale: um feriado ou um dia repetido em uma delas não deixa as outras marcadas pela metade. O banco também impede duas no mesmo dia para a mesma turma.
- Na primeira nota ficam fixados o livro da turma e o valor dos pontos no Champions. A turma que muda de livro depois não leva a nota para o livro novo.
- Quem alcança só as próprias turmas marca, muda e lança só nelas. A secretaria marca dias, mas não lança nota, nem muda uma Thematic Class que já tem nota.
- Cada nota criada, mudada ou apagada fica na auditoria e no histórico de alterações, por aluno.
- Os dias marcados aparecem no calendário, só com as turmas que a pessoa pode ver.
- LGPD: os quatro critérios entram na cópia dos dados. Na anonimização ficam sem dono, como as outras notas.
- A soma na classificação, sem repetir o que já foi lançado à mão na mesma semana, entrou com o Champions (D114).

### D113 — Fim de uma coleção infantil: continuar em outro livro ou encerrar
Pedido da escola em 31/12/2026, só para Guess What, Global Changer e Pippa and Pop.
- No último livro dessas coleções, se alguém foi aprovado, a direção escolhe, ao confirmar o fechamento: a turma continua em outro livro ou o curso termina. Sem a escolha, nada é gravado. Assim o Guess What III pode ir para o Interchange.
- O sistema reconhece essas coleções pelo público "Infantil" do cadastro do livro. Nos outros, como Passages 2 e Espacio Joven B1.2, terminar o último livro continua encerrando a turma, com o aviso antes de confirmar.
- A lista traz os livros disponíveis do mesmo idioma, de qualquer coleção, menos o que acabou.
- Continuando, vale o mesmo de qualquer troca de livro: turma, professor, horários e aprovados seguem, com as regras de nota do livro novo; reprovados saem e ficam no mesmo livro.
- A escolha vale só para aquela turma. O livro com próximo cadastrado continua seguindo a sequência, sem pergunta.
- Livro anterior reaberto e confirmado de novo segue a escolha já feita, sem perguntar outra vez.
- O contrato do aluno não muda sozinho. Os cursos infantis e o Interchange usam modelos e valores diferentes (D68): a escola decide quando fazer o novo.

### D114 — CCA Champions no servidor
- Valem as regras do D70, do D74 e do D85, conferidas pelo servidor.
- No banco ficam só as formas de pontuar e os pontos lançados à mão. Os da Conversation Club e da Thematic Class são calculados a cada leitura: corrigir a presença ou a nota corrige o Champions na hora, sem cópia para ficar diferente.
- Lançar de novo a mesma semana corrige. O valor da forma de pontuar fica fixado no primeiro lançamento de cada semana.
- Forma de pontuar removida sai das telas, mas continua no banco, porque os pontos antigos ainda são dela. As três automáticas podem mudar de nome e valor, e não podem ser removidas.
- O professor lança só nas turmas dele. O histórico mostra todas as turmas a todos os cargos, e o caminho para abrir o encontro ou a Thematic Class só vai para quem pode vê-los.
- Cada aluno que ganha ou perde um ponto lançado à mão fica na auditoria, com quem lançou.
- LGPD: os pontos lançados à mão com o nome do aluno entram na cópia dos dados. Na anonimização, o aluno sai da lista de quem pontuou e os pontos ficam, porque são da turma.

### D115 — Painéis da TV no servidor
- Valem as regras do D70, conferidas pelo servidor.
- A TV recebe uma resposta única, com o que aparece na tela e nada além: dois primeiros nomes, dia, turma e, se a escola quiser, a idade (D116). Contato, data de nascimento e quem escreveu o aviso ficam de fora. Ela só alcança essa rota e a das fotos; as outras a recusam.
- Foto de aluno só sai com a autorização de imagem valendo e no mês do aniversário dele. Pedir a foto de quem não está na tela responde como inexistente. Retirar a autorização tira a foto da TV na leitura seguinte.
- Prazo, reunião pedagógica e evento de uma turma só ficam de fora no próprio servidor. Vão os próximos 90 dias, até 12 eventos.
- Quem parou de estudar, saiu da escola ou foi anonimizado não aparece entre os aniversariantes.
- Mudanças nos ajustes e nos avisos ficam na auditoria.

### D116 — Idade dos aniversariantes nos painéis da TV
- Pedido da escola em 31/12/2026: opção para mostrar ou não a idade, ligada por padrão. Muda a regra do D70.
- Vale para alunos e equipe juntos. Quem muda é a direção ou a secretaria, em Painéis, e a mudança fica na auditoria.
- O número é a idade que a pessoa completa no ano. Desmarcada a opção, a idade nem sai do servidor.
- Só nos painéis da TV. O dashboard e a lista de aniversariantes continuam sem idade.
- A tela é vista por qualquer visitante e inclui crianças: a tela de ajustes avisa isso, e o ponto entra na revisão da advocacia da escola (LGPD).

### D117 — Solicitações no servidor
- Valem as regras da D89, conferidas pelo servidor. Quem não fez o pedido nem é do setor recebe "não encontrado", também ao tentar mudar ou escrever.
- O pedido chega ao sino de quem é do setor e tem a permissão de solicitações. Quando alguém assume ou encerra, o aviso sai das não lidas de todo o setor.
- Duas pessoas podem abrir o mesmo pedido, mas só uma assume; a outra é avisada de que ele já mudou.
- O pedido guarda só o que vale para o tipo. Turma, só as que a pessoa alcança. Páginas aceitas como "1, 3, 5-8" ou "5 a 8".
- **Texto livre:** assunto, detalhe e mensagens não vão para a auditoria, que não se apaga. Ela registra quem mudou, quando e a situação.
- **LGPD:** a cópia dos dados da equipe traz os pedidos feitos pela pessoa. Ao anonimizar um aluno, o nome dele escrito por inteiro nos pedidos é trocado, e os avisos daquele pedido saem. Nome escrito pela metade ou com erro não é encontrado: o texto não tem ligação com o cadastro.
- O pedido mostra se o PDF da prova ou do livro já está no sistema (D118).
- **Falta ligar:** o aviso chegar sem esperar a próxima consulta, e a lista em partes quando houver anos de pedidos (Fase 7).

### D118 — Gerador de documentos e PDFs no servidor
- Valem as regras das D71, D87 e D88, conferidas pelo servidor. Quem edita materiais envia, troca, numera e remove (desde a D119, só a secretaria e a direção); quem usa o gerador, professores inclusive, só abre e imprime.
- **Até 100 MB, em pedaços:** o PDF é lido direto da rede, cifrado em blocos e gravado aos poucos, sem ficar inteiro na memória nem em cópia temporária legível. Todos os arquivos guardados passaram a usar esse formato, o mesmo dos backups. Os outros envios continuam com o limite de 10 MB.
- Só entra depois de conferidos o nome, o conteúdo, o tamanho e o antivírus. Recusado ou interrompido, não deixa pedaço no disco; se o servidor cair no meio, a sobra sai em um dia.
- A prova só entra em lacuna que o boletim do livro tem hoje. Pippa and Pop não tem prova: não aceita PDF nem pedido de impressão de prova. Prova que saiu do boletim continua guardada até alguém remover.
- A auditoria registra quem enviou, trocou, numerou, removeu e abriu cada PDF.
- Materiais pedidos são vistos por toda a equipe. O pedido de livro leva nome de aluno: o professor só vê e só faz para alunos das próprias turmas. Apaga ou muda quem escreveu, ou quem alcança a escola inteira.
- **LGPD:** os pedidos de livro entram na cópia dos dados do aluno e são apagados na anonimização.
- O calendário para imprimir leva só eventos da escola inteira, sem prazos nem reunião pedagógica.
- **Fase 9:** o antivírus vem com limite próprio de tamanho. Precisa aceitar 100 MB (`StreamMaxLength`, `MaxScanSize` e `MaxFileSize`), senão o envio de livro grande é recusado.

### D119 — Gabarito ao lado da prova, e quem mexe nos PDFs
- Pedidos da escola em 31/12/2026. Cada lacuna do boletim guarda a prova e o gabarito, um independente do outro: remover ou trocar um não mexe no outro.
- **Onde o professor acha:** no gerador, no perfil do livro e na tela de lançar notas, onde ele está quando corrige. Lá o gabarito abre em uma janela por cima, e as notas digitadas ficam como estavam. Se ainda não foi enviado, a tela avisa.
- **Ver ou imprimir:** a janela é só para ler. "Imprimir" leva ao gerador com o gabarito já escolhido.
- **Só a secretaria e a direção enviam, trocam e removem**, com confirmação antes de remover. É a permissão `materiais:pdf`, que não pode ser dada a outro cargo. Muda a D87, a D88 e a D118, em que a coordenação também podia. Editar os dados do livro continua como antes.
- Quem usa o gerador vê e imprime, professores inclusive. A conta da TV não tem acesso. A auditoria separa gabarito de prova e registra quem abriu.
- No servidor: `GET/PUT/DELETE /api/livros/{id}/gabaritos/{lacuna}`, com as mesmas conferências da D118, e o lançamento de notas diz se o gabarito existe (`temGabarito`).

### D120 — Nome e emoji da turma não repetem
- Pedido da escola em 31/12/2026. O nome já não repetia entre turmas ativas; agora o emoji também não. Vale ao criar e ao editar, no servidor e nas telas, e o aviso diz qual turma já usa o emoji.
- O emoji continua opcional: várias turmas podem ficar sem. Turma encerrada libera o nome e o emoji dela.
- Na versão de teste, turmas que já estavam com o mesmo emoji continuam como estão até alguém trocar.
- **Sugestões de nome:** ao criar uma turma, o campo do nome sugere países que ainda não são nome de nenhuma turma, nem das encerradas. São os 193 da ONU, o Vaticano e a Palestina, sempre em português. A busca é a do sistema (D86) e outro nome qualquer continua valendo.
- Escolher um país já põe a bandeira dele, se estiver livre e se a pessoa não tiver escolhido um emoji.

### D121 — Contrato da API e revisão final do servidor
- O contrato fica em `docs/api/openapi.json`, com cada rota, os campos e a permissão exigida. Sai do próprio código: se uma rota ou um campo mudar sem gerar de novo, `ContratoTest` falha.
- O gerador do contrato existe só nos testes. O servidor de produção não publica a lista de rotas nem leva essa biblioteca.
- `DadoAlheioTest` percorre o contrato como um professor de outra turma: nenhuma leitura traz o aluno alheio, e nenhuma rota de turma, aluno ou foto abre ou grava. Rota nova entra sozinha no teste.
- As chamadas e respostas gravadas nos testes das regras das telas foram comparadas com o contrato em 31/12/2026. Nenhuma rota das telas falta no servidor, fora as da demonstração. Os poucos campos que só a simulação devolve não são lidos pelas telas, com uma exceção a conferir na Fase 7: a resposta de aprovar uma correção de chamada, que no servidor é a lista do que ainda está pendente.

### D122 — Dúvidas frequentes com o caminho de cada tarefa
- Pedido da escola em 31/12/2026: além da Central de ajuda (o tutorial), uma parte que mostre o caminho de cada coisa. Fica no pé do menu, para todos os que entram, menos a conta da TV.
- Cada passo do caminho usa o mesmo texto do botão na tela. Se o botão mudar de nome, a dúvida muda junto. O que se escolhe, como o aluno ou a turma, aparece com contorno tracejado.
- A pessoa vê só o que o cargo permite. Quando o caminho muda com o cargo, há uma pergunta para cada um: o professor pede a correção da chamada, a coordenação corrige direto.
- **Pesquisa:** aqui se escreve uma dúvida, não um nome, então não vale a regra das listas (D86). Conta qualquer palavra da pergunta, dos passos, da dica ou de uma lista de palavras parecidas, sem ligar para acento.
- As perguntas ficam em `duvidas/perguntas.ts` e os textos em `public/ajuda`. Módulo novo no menu sem nenhuma dúvida faz o teste falhar.

### D123 — A folha impressa segue a pontuação da turma
- Pedido da escola em 31/12/2026. A turma guarda a pontuação de quando começou o livro, e o boletim já a usava. As folhas do gerador usavam a do livro, que pode ter mudado depois.
- Com a turma escolhida, vale a regra dela. Sem turma, ou trocando o livro só para aquela impressão, vale a atual do livro.
- No servidor, `GET /api/gerador` devolve `avaliacao` em cada turma.
- A folha de avaliação da Thematic Class tem texto fixo ("Até 20 por aula"), como no modelo da escola, e não segue os critérios.

### D124 — Ensaio das telas oficiais com o servidor (Fase 7)
- Autorizado por quem responde pelo projeto em 31/12/2026.
- `frontend/integrado/rodar.sh` compila as telas oficiais, sem nada simulado, liga o servidor com um banco descartável e uma pessoa fictícia de cada cargo, e percorre o uso de verdade em navegadores separados. Qualquer pedido recusado sem o teste esperar é falha.
- Telas e servidor ficam no mesmo endereço, como na produção: o cookie da sessão não precisa valer para outro site.
- O ensaio mostrou o que a simulação escondia, porque o sistema oficial começa vazio:
  - Sem ano letivo cadastrado, a turma nova respondia só "dados inválidos". Agora a tela avisa e leva a direção ao cadastro.
  - Desligar o som das solicitações (D92) era recusado pelo servidor, que não conhecia a preferência.
  - A página de backups dizia "Demonstração" também no sistema oficial.
  - A auditoria mostrava códigos no lugar do nome de 14 campos, e não dizia qual seção das configurações mudou. `TextosDaAuditoriaTest` passa a cobrar o nome de todo campo e módulo auditado.
  - Faltavam as mensagens de backup em andamento e de backup que falhou.

### D125 — Aviso na hora, busca e listas pelo servidor (Fase 7)
- **Aviso na hora (D16):** cada tela aberta mantém um canal com o servidor (`GET /api/notificacoes/ao-vivo`). O canal só diz "mudou"; a tela busca o conteúdo pelo caminho de sempre, que confere sessão e permissão. O aviso sai depois de gravado.
- O canal dura 5 minutos e o navegador liga de novo, conferindo a sessão. Cada pessoa tem até 8 abas ligadas. A consulta a cada 30 segundos continua, como reserva e para o que muda sozinho com o dia.
- O que tem destinatário certo avisa só ele. Comunicado e evento chamam todas as telas, porque cada central confere o que lhe cabe.
- Na Fase 9 o proxy precisa atender em HTTP/2 e não guardar este caminho: em HTTP/1.1 o navegador só abre 6 conexões por endereço, e cada aba usa uma.
- **Busca do topo:** quem procura é o servidor, 200 ms depois da última letra. Antes a tela baixava as três listas inteiras a cada uso. O termo vai no corpo, fora do endereço.
- **Listas:** contratos, documentos e mudanças das configurações vinham cortados nos 500 mais novos, sem dizer. Agora vêm inteiros e compactados, para a busca da tela achar também os anos anteriores. Dividir em partes no servidor não foi necessário: ver a medição em `TESTING.md`.
- **Anonimização (LGPD):** a tela mandava um campo que o servidor recusa, e apagar os dados de alguém falhava sempre. Corrigido.

### D126 — Falhas das telas chegam ao servidor, e atualização com a página aberta (Fase 7)
- Erro inesperado em uma tela vai para o registro do servidor (`POST /api/erros`, linha `ERRO_NA_TELA`): tipo do erro, tela sem números, código do pedido e cargo. A mensagem fica de fora, porque pode citar nome ou CPF. Cada falha vai uma vez, até dez por abertura do sistema.
- Quem está com o sistema aberto durante uma atualização tem telas que não existem mais no servidor. A página recarrega sozinha já na tela pedida.
- **Código contra pedidos forjados (CSRF):** ele mudava a cada pedido. Com pedidos ao mesmo tempo, um "Salvar" podia ser recusado ao acaso, como falta de permissão. Agora muda só na entrada. Página parada por muito tempo tem mensagem própria.
- **Gerador:** trocar de aba logo depois de confirmar "Apagar" um material apagava o pedido de livro de mesmo número. O que apagar passa a ser guardado antes da pergunta.
- `integrado/voltas.spec.ts` abre, muda, desfaz e exclui o que já existe, com o servidor de verdade. Foi o que mostrou os dois defeitos.

### D127 — Nome de usuário em todos os acessos
- Pedido da escola em 31/12/2026. Cada acesso tem e-mail, nome de usuário ou os dois; um deles é obrigatório. A pessoa entra com qualquer um, no mesmo campo e com a mesma senha.
- Mesmo formato que a TV já usava (D71): 4 a 30 letras sem acento, números, ponto ou traço, sem `@`. Assim nunca se confunde com um e-mail. Não se repete.
- A conta da TV deixa de guardar o nome de usuário no lugar do e-mail. Na demonstração, a mudança é feita ao abrir, sem perder o que já foi cadastrado.
- Quem não tem e-mail na ficha recebe uma sugestão com o primeiro e o último nome.
- As mudanças ficam no histórico do acesso e na auditoria.

### D128 — Administrador
- Pedido da escola em 31/12/2026: um cargo com acesso a tudo, como a direção e sem restrição.
- `ADMINISTRADOR` tem todas as permissões, em todas as turmas, e não aparece em "Permissões dos cargos": ninguém as retira. Recebe também o que é pedido à direção.
- Faz duas coisas que a direção não faz: alterar a observação que outra pessoa escreveu sobre um aluno e cancelar a solicitação de outra pessoa, que é avisada.
- O que continua valendo para ele não é falta de permissão, é proteção de todos: ninguém vê a senha de outra pessoa, ninguém altera a auditoria, ninguém desativa o próprio acesso, e sempre resta alguém com acesso total (direção ou administrador).
- É um cargo de acesso. Na ficha da equipe, a pessoa continua com o cargo que tem na escola.
- O link de teste tem um acesso próprio, "Administrador CCA". Não existe na versão oficial.

### D129 — Falhas do sistema, só para o administrador
- Pedido da escola em 31/12/2026: o erro interno aparece para o administrador em uma página própria, com a solução, e quem estava usando recebe um aviso.
- **Quem estava usando:** "Algo deu errado nesta tela. Recarregue a página e tente de novo. Se continuar, avise o administrador."
- **Página "Falhas do sistema"**, no menu: o que aconteceu, onde, quantas vezes e três passos para resolver. Oito causas: tela, versão antiga, servidor, banco, espaço em disco, antivírus, backup e demora. "Copiar para o suporte" leva os detalhes técnicos.
- **Só o administrador:** `falhas:ver` não está na lista de permissões dos cargos, e nem a direção a recebe. O servidor confere. É a única diferença de acesso entre os dois, além das duas de D128. Sem ninguém no cargo, as falhas são guardadas, mas ninguém é avisado.
- Falhas iguais viram uma só, com a contagem. A resolvida sai da lista e volta sozinha se acontecer de novo. O aviso no sino é um só até tudo ser resolvido.
- Nunca se guarda a mensagem do erro, que pode citar nome ou CPF: só o tipo, a tela ou operação sem números e a posição no código.
- A falha espera na memória e é gravada em até cinco segundos. Se o banco estiver fora do ar, é gravada quando ele voltar; se o servidor for reiniciado antes, fica só no registro dele.
- Some sozinha 180 dias depois da última vez.
- **Cartão no dashboard, como um help desk:** Incidentes (em aberto, sem ninguém cuidando), Em andamento e Resolvidos, com o gráfico de resolvidos por mês. Só para o administrador, como a página. "Resolvidos" soma os doze meses do gráfico, pelo horário de São Paulo.
- **Em andamento:** mostra quem está cuidando e desde quando. Acontecer de novo não tira de quem está cuidando. Resolver encerra, e se voltar é um incidente novo, sem dono.
- Cada solução conta no mês em que aconteceu, mesmo que a falha volte depois. As falhas e a contagem ficam guardadas por 400 dias.
- O botão "Simular uma falha" existe só na demonstração.
- **Canal de avisos ao vivo:** quando a pessoa fechava a aba no instante de um aviso, o servidor e o código encerravam o canal ao mesmo tempo, e isso ia para o registro como erro. Agora o canal sai da lista na hora em que o envio falha, e só o servidor encerra o pedido. Sem a primeira parte, um teste repetido mostrou que o canal de quem saiu podia ficar preso até vencer.

### D130 — Muita gente ao mesmo tempo: contas reaproveitadas e limite por pessoa

- **O que o teste mostrou:** com 50 pessoas entrando no mesmo instante e 1.000 alunos, a tela inicial levava mais de 30 segundos e alguns pedidos falhavam. Cada pessoa refazia sozinha a soma das notas e presenças da escola inteira.
- **Memória das contas (`compartilhado/memoria/Memoria.java`):** os alunos em risco e os gráficos do dashboard são calculados uma vez e servem a quem tem as mesmas permissões. Quem só alcança as próprias turmas tem a sua conta separada.
- **Nunca mostra número antigo:** qualquer gravação confirmada no banco descarta tudo na hora. Ficam de fora só as que não mudam essas contas: sessão, entrada, registro de consulta e avisos. Vale porque o sistema roda em um servidor só; com dois, precisa mudar.
- **Plano de cada consulta:** o banco monta o plano para o tamanho real de cada consulta (`plan_cache_mode = force_custom_plan`). Sem isso, depois de alguns usos ele repetia um plano genérico e a lista de alunos ia de 0,2 para 1,8 segundo. Só apareceu com o servidor ligado há alguns minutos, por isso a medição precisa ser longa.
- **Frequência só de quem aparece:** a tela de quem alcança poucas turmas soma só os alunos dela.
- **Limite de pedidos:** a escola inteira usa um endereço de internet só, e o limite antigo (1.500 por minuto) barraria o uso normal. Passou a 9.000 por rede e 600 por pessoa. O bloqueio por senha errada continua igual e separado.
- **Teste de carga (`frontend/carga/`):** repete os pedidos que as telas fazem de verdade, com 50 sessões no mesmo endereço, dois processadores e gravações no meio. Reprova se uma tela passar de 2 segundos no uso normal (D77) ou se um pedido for recusado.

### D131 — Revisão de segurança da Fase 8

- **Ataque de fora para dentro:** varredura do OWASP ZAP em todas as rotas do contrato, com a conta da direção e a de um professor. A sessão precisa ser mantida viva durante a varredura: na primeira tentativa ela caiu logo no início, e o resultado "sem falhas" não valia nada.
- **Ataque com envios de verdade (`frontend/ataque/adulterar.mjs`):** o ZAP inventa os dados e quase tudo é recusado na entrada. Este pega as gravações que as telas fazem no ensaio e adultera um campo por vez, com 27 valores. Reprova se der erro interno, se demorar como se o banco tivesse obedecido ou se a resposta mostrar detalhe interno.
- **Achados, corrigidos na entrada para todas as rotas:** caractere impossível em texto (até na senha, sem ter entrado), parâmetro sem nome no endereço e envio de arquivo malformado viravam falha interna. Ninguém via dado de ninguém, mas dava para encher o administrador de avisos.
- **Proteções do navegador (`frontend/integrado/cabecalhos.json`):** o que o servidor da Fase 9 vai mandar junto com as telas. O ensaio já roda com elas, e qualquer bloqueio reprova o teste. `style-src` aceita estilo embutido porque o Angular Material e os gráficos precisam; código embutido não é aceito em lugar nenhum.

### D132 — Certificado no modelo da escola, preenchido sozinho

- **Modelo:** o que a escola enviou em 31/12/2026. A arte foi redesenhada em vetor, porque a original é uma imagem pequena e sairia borrada no papel. O arquivo recebido tem nome de aluno e não entra no repositório.
- **Nome, livro e data** vêm do resultado do livro concluído. **Nível** vem do CEFR do livro, com o nome dele por extenso (B2, Upper Intermediate).
- **Horas:** do contrato do aluno no mesmo idioma: primeiro o do mesmo livro, depois o do mesmo ano. Contrato cancelado não conta. Sem contrato, valem as horas do modelo de contrato da coleção. Se nem isso houver, o certificado não é emitido até alguém informar.
- **Correção:** permissão `documentos:corrigir`. Direção e Administrador sempre têm; a direção pode dar à secretaria. A correção vale só para aquele certificado, não muda a ficha do aluno, e a auditoria guarda o que era e o que ficou.
- **Idioma:** o do curso. O de espanhol sai todo em espanhol, inclusive o nome do nível, e só nele a logo diz "Language School" (`logo-papel-es.webp`, letra Rokkitt). Se a escola trocar a logo geral, a do espanhol precisa ser trocada à parte.
- **Livros infantis com CEFR**, iguais aos do site: Pippa and Pop, Pre-A1; Guess What I, Pre-A1, II e III, A1; Global Changer Starter, Pre-A1, I, A1, II, A2. Onde a editora dá uma faixa (Pre-A1 a A1), vale o começo dela, para o certificado não atestar mais do que o livro garante. A direção muda o nível em Materiais didáticos.
- Apagar os dados de uma pessoa (LGPD) apaga também o nome guardado no certificado.
- **Um certificado por livro finalizado**, confirmado pela escola em 31/12/2026. O "Passages 1A" do modelo recebido foi um caso isolado; se houver outro, a direção digita.

### D133 — Cronômetro na aula

- Pedido da escola em 31/12/2026. Fica dentro da aula aberta, e não no menu: o professor usa sem sair da chamada, que continua como estava.
- Até 180 minutos, com nome na tela. Muda de cor no último minuto e quando acaba. O alarme toca por até 30 segundos ou até alguém parar, e é diferente do sino das solicitações.
- O alarme é marcado no áudio do navegador já no início. Assim toca na hora mesmo com outra aba na frente, quando o navegador atrasa os relógios da página.
- **Sessão:** ninguém mexe no sistema durante a contagem, e a sessão parada venceria no meio dela, levando junto a chamada não salva. Enquanto conta, a tela avisa o servidor a cada 4 minutos. Pausado ou no fim, o prazo volta a correr.
- Visual com a marca: logo, águia ao fundo e um relógio redondo cujo anel se esvazia. No centro ficam o nome, o tempo e a hora em que termina. Azul, laranja no último minuto e vermelho no fim, iguais nos temas claro e escuro.
- Nada é gravado. Recarregar a página encerra a contagem.
- Vai para a tela cheia a contagem, e não a página. No Safari, a página em tela cheia cobria a contagem, que corria escondida. O teste no motor do iPhone pegou isso antes de publicar.
- No iPhone o navegador não abre em tela cheia: a contagem ocupa a página inteira. Falta ouvir o alarme em aparelhos de verdade.

### D134 — Formandos e formados

- Pedido da escola em 31/12/2026: filtro na própria tela de Alunos e na de Turmas. Fica dentro de Situação, não em um campo à parte. Ninguém marca nada à mão.
- **Formando:** aluno ativo cursando o último livro da sequência, o que não tem seguinte. Hoje, Passages 2 e Espacio Joven B1.2. **Formado:** quem concluiu esse livro com aprovação.
- **Turma formanda:** ativa, no último livro. **Turma formada:** encerrada depois de fechar um livro sem seguinte, com alguém aprovado. Encerrar sem resultado, ou em um livro com seguinte, não conta.
- O último livro infantil não faz formandos, porque a turma pode seguir para outra coleção (D113). Se a direção encerra o curso ali, os aprovados ficam como formados.
- "Livro a definir" não conta.
- Com o filtro de idioma, vale o mesmo idioma: quem se forma em inglês não aparece como formando em espanhol.
- O formado que começa outro livro no mesmo idioma volta a ser aluno em curso e sai de Formados. O resultado antigo continua no histórico.

### D135 — O professor vê só os seus pedidos e finaliza o que ficou pronto

- Pedido da escola em 31/12/2026. Muda a D89.
- Para o professor, saem os números de pendentes, em andamento e realizadas, no cartão e na página. Fica a lista do que ele pediu, com a situação. Quem atende (secretaria, coordenação, direção e administrador) continua com os números.
- Só quem pediu finaliza, e só depois de realizada ou recusada. Vale para qualquer cargo que tenha pedido. A cancelada não precisa: foi a própria pessoa que desistiu.
- Finalizar não é uma situação nova: é uma marca (`finalizada`). O número de realizadas de quem atende não muda, e a recusada continua aparecendo como recusada.
- Até finalizar, o pedido fica "Em acompanhamento" e no cartão, com os prontos primeiro. Depois vai para "Encerradas".
- Ninguém é avisado quando o pedido é finalizado, para não encher de avisos: quem atendeu vê "Finalizada" na lista e no andamento.
- No dashboard do professor, a ordem padrão passa a ser próxima aula (com as aulas sem registro), notificações e alertas, comunicados e só então solicitações. Para quem atende, as solicitações continuam no topo. Quem já personalizou o dashboard mantém a ordem que escolheu.
- Não há prazo: se a pessoa não finalizar, o pedido só continua na lista dela.
- A escola avaliou enviar solicitações para professores e decidiu não fazer agora. Rever no teste com turmas reais.
- No servidor: `POST /api/solicitacoes/{id}/finalizar`.

### D138 — Voltar para a página anterior

- Pedido da escola em 31/12/2026. Um botão só, com uma seta, acima do título da página, na linha do nome da área, igual no computador, no tablet e no celular. A escola preferiu fora do cabeçalho do sistema. Na página sem título próprio, como o boletim ou uma página que não abriu, ele fica no alto.
- Leva à página de onde a pessoa veio. Os botões "Voltar aos alunos", "Voltar às turmas" e parecidos continuam: eles levam à lista, venha a pessoa de onde vier.
- Quem abriu por um link, ou recarregou a página, sobe para a página do menu e, dela, para o início.
- Não aparece no dashboard logo depois de entrar, porque não há para onde voltar.
- Salvar um cadastro tira o formulário do caminho: voltar não reabre o que já foi salvo. Mudar um filtro não conta como outra página. As telas abertas pelo passeio do tutorial também não contam.
- Com algo digitado e não salvo, pergunta antes de sair, como qualquer outro link.
- O caminho fica só na memória, enquanto a pessoa está na conta. Não vai para o navegador, porque o endereço pode ter o que foi pesquisado, e some quando ela sai.

### D139 — Filtros no andamento das turmas no livro

- Pedido da escola em 31/12/2026, no cartão do dashboard: escolher o livro, o professor e a ordem.
- A ordem pode ser alfabética pelo nome da turma (A a Z ou Z a A), por mais páginas feitas ou por menos páginas feitas. "Todos" é o padrão e desfaz tudo, inclusive o livro e o professor; ao escolher um deles, a ordem passa a A a Z, que é a mesma.
- Nas páginas, conta o número de páginas, não a porcentagem, porque foi assim que a escola pediu. Para comparar turmas de livros diferentes, escolha o mesmo livro antes: cada livro tem um total.
- As listas mostram só livros e professores de alguma turma ativa. Quem vê turmas de um professor só, como o próprio professor, não recebe o campo Professor.
- A escolha vale enquanto o dashboard está aberto.
- O cartão mostra quatro turmas; "Ver mais" abre o resto (D140). O filtro e a ordem valem para todas, também as escondidas.

### D140 — Cartões compridos do dashboard com "Ver mais"

- Pedido da escola em 31/12/2026: com dezenas de turmas, Alunos por turma, Médias por turma, Desempenho por critério e Ocupação das turmas tomavam a página inteira.
- Cada um mostra as cinco primeiras barras. "Ver mais", com o número que falta, abre o resto no mesmo cartão, e "Ver menos" fecha. Vale também para um critério ou uma turma a mais que cinco.
- O eixo é o mesmo aberto e fechado: as barras não mudam de tamanho.
- "Ver em tabela" continua com todas as linhas.
- Em 01/01/2027 a escola pediu o mesmo para todo cartão que fica comprido. Mostram três itens: Notificações e alertas, Alertas de frequência e Alertas de desempenho. Mostram quatro: Andamento das turmas no livro, Planejamentos pendentes (também na página Planejamento de aulas), Turmas lotadas ou quase, Atividades recentes, Aniversariantes de hoje e Livros sem avaliação definida.
- Os links "Ver todos" continuam: levam à página completa, com filtros.
- Solicitações, comunicados, eventos e atalhos não mudam: já mostram poucos ou são escolhidos pela pessoa.
- A regra é uma só, `Recorte`, em `shared/ver-mais.ts`.

### D141 — Aviso para criar o acesso depois de cadastrar alguém da equipe

- Pedido da escola em 31/12/2026. Ao salvar um professor ou funcionário novo, uma janela avisa que a pessoa ainda não entra no sistema e oferece "Criar acesso".
- O botão abre Novo acesso com a pessoa escolhida e o e-mail, ou um nome de usuário sugerido, e o cargo preenchidos. Tudo pode ser mudado antes de criar.
- Só a direção e o administrador criam acessos (D06). Para os outros, como a secretaria, a janela diz a quem pedir, sem o botão.
- Não aparece ao mudar um cadastro que já existia, nem para quem foi cadastrado como fora da escola, porque essa pessoa não recebe acesso.

### D142 — Painel de avisos da TV redesenhado

- Pedido da escola em 01/01/2027. Os avisos dividem uma tela só, com a faixa vermelha e o megafone de um lado e os textos do outro, no lugar das caixas brancas separadas.
- A letra é a maior que couber: um aviso curto ocupa a tela; três no tamanho máximo (200 letras) ainda aparecem inteiros.
- O aviso leva a etiqueta "Novo" no dia em que começa e no seguinte.
- Continuam até três avisos por tela, com o mesmo tempo dos outros painéis. Nada mudou no que se cadastra nem no servidor.
- O nome comprido de um evento também diminui até caber no cartão. O ajuste é um só (`letra-que-cabe.ts`) e desliga as transições do texto: com "reduzir movimento" ligado no aparelho, elas faziam a medida sair errada e o aviso longo aparecer cortado.
- O movimento é só de entrada e um pulso leve no megafone; quem pede menos movimento no aparelho não o vê.
- Cabeçalho novo nos painéis de avisos, aniversariantes e eventos: ocupa a largura toda, com o logo maior, a águia bem suave ao fundo e o relógio em vermelho. O Champions ficou como estava.
- Eventos e feriados: data com o corte inclinado da marca. Com número ímpar de eventos, o mais próximo ocupa a linha inteira, em letra maior.
- Saiu o "Tela 1 de 2" de todos os painéis. As telas continuam se alternando.

### D143 — Entrar com a conta Google (previsto para a Fase 9, ainda não feito)

- A escola perguntou em 01/01/2027 e respondeu que a equipe usa Google. A Microsoft fica de fora por enquanto.
- Proposta: só entra quem já tem acesso criado em Usuários e permissões, com o mesmo e-mail da conta Google, e esse e-mail precisa vir confirmado pelo Google. Cargo, permissões e desativação continuam no sistema. A entrada com senha permanece, e a conta da TV não muda.
- Depende do servidor e do endereço oficial. A chave do Google fica fora do código.
- Cada pessoa da equipe tem o próprio e-mail, e todos terminam em `@gmail.com`. Por isso não dá para aceitar só um domínio da escola: quem decide é o e-mail cadastrado em Usuários e permissões.
- A confirmar antes de fazer: o custo e como fica a verificação em duas etapas do sistema para quem entra pelo Google.

### D144 — O sistema oficial começa sem nenhum cadastro

- Pedido da escola em 01/01/2027: nenhum aluno, nenhuma turma e nenhum professor; a escola cadastra tudo do zero. Para a versão oficial, substitui a parte da D72 que mantinha as turmas e os professores da escola.
- O banco oficial já nasce assim. As migrações só gravam idiomas, livros, formas de avaliação, cargos com suas permissões, formas de pontuar do Champions e os ajustes dos painéis.
- A única pessoa do começo é a do primeiro acesso, criada por comando no servidor, com senha provisória.
- Conferir na Fase 10, antes de entregar: listas de alunos, turmas, professores e funcionários vazias, a não ser por esse primeiro acesso.

### D146 — Servidor oficial: um VPS com Ubuntu, sem contêiner

- **Escolha:** um VPS de 8 GB no Brasil, no lugar da nuvem gerenciada da D19. O custo é fixo e menor, e o sistema foi feito para um servidor só (D130). Em troca, quem cuida da máquina somos nós; por isso tudo é automático e ensaiado.
- **Programas do próprio Ubuntu** (PostgreSQL, Java, nginx, ClamAV): as correções de segurança chegam sozinhas, sem montar imagem nova a cada uma.
- **Um comando só instala e atualiza.** Pode repetir sem medo: só faz o que falta. Confere o pacote antes, faz uma cópia, troca e volta sozinho se a versão nova não ligar.
- **A chave nunca é trocada sem querer:** se o banco existe e a chave sumiu, o instalador para. Chave nova deixaria anexos e cópias fechados para sempre.
- **Ambientes `oficial` e `teste`** na mesma máquina, com banco, pasta, chave e senha separados.
- **Cloudflare só no DNS,** sem passar o tráfego por ela: no plano gratuito ela limita o tamanho do envio.
- **O nginx não guarda endereços visitados,** que podem citar o número de um aluno, nem deixa envio ou resposta em disco.
- **Cópia fora do servidor:** sai cifrada, todo dia. Lá fora só é apagado o que venceu aqui há mais de 95 dias, e pouco por vez, para um estrago no servidor não se espalhar.
- **O que o ensaio achou antes da instalação de verdade:** o comando do primeiro acesso não ligava, o antivírus não atendia e o nginx não ligava em máquina sem IPv6. Os três foram corrigidos.
- D145 é do site (slogan).

### D147 — Manual dos funcionários, um por cargo

- Pedido da escola em 01/01/2027. São cinco PDFs: Professor, Coordenação, Coordenador/Professor, Secretaria e Direção. Cada um tem como entrar, as telas principais com números e o caminho de cada tarefa que o cargo faz.
- **Gerado a partir do próprio sistema** (`frontend/manual/`): as fotos são tiradas na hora, e os caminhos vêm das Dúvidas frequentes (D122) abertas com aquele cargo. Se um botão citado some ou muda de nome, a geração falha em vez de sair um manual errado.
- As fotos usam só pessoas inventadas. O Coordenador/Professor usa as contas de exemplo de Coordenação e de Professor, porque não há uma com os dois papéis e turmas de exemplo.
- Os PDFs não ficam no repositório. Mudou uma tela, gere de novo e mande à equipe.
- Falta pôr o endereço oficial, quando existir, e ouvir quem testar.

### D148 — Auditoria de segurança: três mudanças de uso e reforços no servidor

- Pedido da escola em 01/01/2027, com aprovação das três mudanças abaixo. Nada do que já existia foi retirado.
- **Bloqueio de 15 minutos.** Antes, só a direção liberava: quem soubesse o nome de usuário de outra pessoa podia deixá-la para fora errando cinco vezes. Agora a conta volta sozinha e recomeça do zero. As proteções por aparelho e por rede continuam. Muda a C13 e a D05.
- **A própria senha confirma** criar acesso, mudar cargo, gerar outra senha e desligar as duas etapas de alguém. Um computador esquecido aberto não basta para tomar a conta de outra pessoa. Cinco erros ali também bloqueiam.
- **Administrador só é mexido por administrador.** Sem nenhum em uso, a direção escolhe o primeiro, para a escola não ficar sem saída.
- **Limite de desconto por mês**, escolhido pela escola. Quem decide é o servidor; a tela só mostra. Vazio é sem limite.
- **Banco:** dois campos novos (V22). Nenhum dado existente muda.
- **Envios:** o tamanho é conferido antes de ler, conforme o endereço e se a pessoa entrou. O código contra pedido forjado vale só pelo cabeçalho.
- **Uma rede IPv6 conta como uma só.** Cada casa recebe bilhões de endereços, e trocar de um para outro driblaria o limite.
- **ssh:** o instalador só desliga a senha depois que alguém entrou com chave. Assim ninguém se tranca para fora.
- **Verificações automáticas** (`.github/workflows/seguranca.yml`): segredos em todo o histórico, análise do código, bibliotecas e testes de segurança. As regras deixadas de fora estão em `seguranca/analisar.sh`, com o motivo de cada uma.

### D149 — Solicitação de Livro: lista a partir de 80% e pagamento do pedido

- Pedido da escola em 02/01/2027. Entram os alunos ativos das turmas em andamento com 80% ou mais do livro feito. A conta é a mesma do andamento (D34): páginas registradas nas aulas, sobre o total do livro.
- **Fica em Materiais didáticos**, com o nome "Solicitação de Livro", a pedido da escola (antes era "Próximo livro", em Alunos). No código, o módulo é `proximo-livro`.
- **O livro vem da sequência** do catálogo. Quem termina o curso não entra. Na coleção infantil sem livro seguinte (D113), a pessoa escolhe entre os livros do mesmo idioma.
- **Dá para trocar o livro**, no pedido ou na correção, por outro do mesmo idioma: quem fez nivelamento pode ir para um livro fora da sequência. Quem pediu outro livro não volta à lista enquanto a turma estiver no atual. Livro que já chegou não é trocado.
- **Ninguém some da lista:** se a turma já trocou de livro, quem veio com ela e não comprou continua aparecendo, agora com o livro atual. Quem entrou depois da troca não aparece.
- **Um pedido só.** O pagamento completa o registro que a folha do gerador já usava. Pedido pago não pode ser apagado nem trocado de aluno ou livro pelo gerador; quem muda é a lista. Livro que já chegou não volta a "precisa solicitar".
- **Quem vê:** quem edita matrículas (secretaria, direção e administrador). O professor usa o gerador, e o pagamento não vai na resposta dele.
- **Valor zero** é aceito: livro dado pela escola. Não é um módulo financeiro: não há cobrança, parcela nem relatório.
- **Dados pessoais:** quem pagou não fica escrito na auditoria, sai na declaração da LGPD e vira anônimo junto com a pessoa.
- **Banco:** quatro campos novos no pedido (V23), vazios nos que já existem.
- **150 páginas em todos os livros** é número provisório da escola, só no link da equipe. O sistema oficial começa sem total, e a escola informa o de cada livro.
