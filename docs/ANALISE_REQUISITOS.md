# Análise de requisitos

Leitura crítica da especificação: onde ela se contradiz, onde falta uma regra e como cada ponto foi tratado.
`§` indica a seção da especificação. `D` indica a decisão em [DECISIONS.md](../DECISIONS.md).

## 1. Respostas da escola (27/12/2026)

| # | Tema | Resposta | Como ficou |
| --- | --- | --- | --- |
| P1 | Critérios | Interchange 25/25/20/15/15. Passages: escrita 50, oral 25, Thematic Class 10, Workbook 10, participação 5. | Ativos na demonstração. |
| P1 | Guess What, Global Changer (no pedido original, "Game Changer"), Espacio Joven | **Respondida (28 e 29/12/2026):** ver D54 para o Espacio Joven e D61 para os infantis. | Tela de critérios pronta. Sem somar 100, o material não recebe notas. |
| P2 | Recuperação | Total abaixo de 60, **ou** prova escrita abaixo de 16 (Interchange) ou de 20 (Passages). | Mínimo opcional por critério, editável. |
| P3 | Períodos | Não há bimestre nem semestre: a avaliação é por unidades do livro. | Ver segunda rodada. |
| P4 | Espanhol | Espacio Joven. | Quinto material inicial. |
| P5 | Níveis | CEFR (QECR). | Níveis A1 a C2 por idioma; cada livro aponta para um nível. |
| P6 | Certificado | Um por livro concluído. | O livro é a unidade de progressão e de certificado. |
| P7 | Frequência | Alerta em 70%. | Ver segunda rodada. |
| P8 | Dados oficiais | Logo recebida; o restante virá depois. | Logo com fundo transparente extraída da imagem. |

### Segunda rodada (27/12/2026)

| Tema | Resposta | Como ficou |
| --- | --- | --- |
| Mínimos | 16 no Interchange e 20 no Passages, confirmados. | Em cada prova escrita. |
| Frequência | Falta justificada **não** conta como falta. | Presenças ÷ (presenças + faltas sem justificativa). Alerta abaixo de 70%. |
| Unidades | Cada lacuna do boletim vale 100 pontos. Interchange: uma prova a cada 2 unidades (1-2 a 15-16). Passages: uma por unidade, 12 no total. | Quantidade de unidades e unidades por prova no cadastro do livro. |
| Forma de avaliação | Cada livro tem a sua, e a escola precisa cadastrá-la. | Avaliação pertence ao livro, não à coleção. Pode ser copiada de outro livro. |
| Recuperação | O aluno faz até passar. | Sem limite de tentativas; vale a maior nota. Substitui a regra 7 da seção 35 (uma por avaliação). |
| Sequência | Interchange Intro, 1, 2, 3, Passages 1, 2. Guess What e Global Changer são exceções, para crianças. | "Próximo livro" em cada cadastro; os infantis ficam fora da sequência. |

### Ainda a confirmar

| # | Pergunta | Leitura adotada até a resposta | Necessária até |
| --- | --- | --- | --- |
| R1 | A média final do livro é a média simples das lacunas? | Sim. | Avaliações, Fase 3 |
| R2 | Se a recuperação vai até passar, quando um aluno é reprovado? | **Respondida (28/12/2026):** quando termina o ano em recuperação. | Pronto, Fase 3 |
| R3 | O nível CEFR sugerido para cada livro está certo? Intro A1, 1 A2, 2 B1, 3 B1, Passages 1 B2, 2 C1. | Sugestão minha, editável no cadastro. | Turmas, Fase 3 |
| R4 | Quais volumes de Guess What, Global Changer e Espacio Joven a escola usa, e em que ordem? | **Respondida (28/12/2026):** Guess What I, II, III; Global Changer Starter, I, II; Espacio Joven A1, A2.1, A2.2, B1.1, B1.2. Unidades e critérios: P1. | Pronto, Fase 3 |
| R5 | Aluno menor de idade precisa sempre de um responsável com telefone? | Sim, obrigatório. | Já em uso, Fase 3 |
| R6 | A partir de quanto a turma conta como "quase lotada"? | 80% das vagas. | Já em uso, Fase 3 |
| R7 | Quem entra no meio do livro precisa das notas das unidades anteriores? | **Respondida (28/12/2026):** são opcionais. | Pronto, Fase 3 |
| R8 | E se a turma não terminar o livro até o fim do ano? | **Respondida (28/12/2026):** continua nele no ano seguinte. | Pronto, Fase 3 |
| R9 | O aluno reprovado sai da turma quando ela muda de livro? | **Respondida (28/12/2026):** sai. Se ninguém passar, a turma recomeça o livro junta (nossa interpretação). | Pronto, Fase 3 |

## 2. Contradições e como foram resolvidas

| # | Conflito | Tratamento | Decisão |
| --- | --- | --- | --- |
| C1 | A stack obrigatória (§3) é Angular + Java, mas o repositório já tem uma v1 em Django. | A v1 é só referência de regras. Código novo em pastas próprias; nada da v1 é apagado sem confirmação. | D01 |
| C2 | §14 dispensa "histórico individual detalhado de cada aula", mas pede chamada por data, correção com aprovação, filtro por período e auditoria. | Guarda-se só a situação do aluno em cada chamada, que é o mínimo para isso. As telas mostram totais. | D10 |
| C3 | §14 diz que o professor pode "solicitar **ou realizar** edição"; §35.14 exige aprovação da coordenação. | Vale a regra obrigatória: o primeiro registro é livre e qualquer mudança depois de salva vira solicitação. | D11 |
| C4 | §35.15 deixa secretaria e professor justificarem faltas, mas justificar altera uma chamada salva. | Justificativa é uma operação própria, sem aprovação, que só transforma "ausente" em "justificado". | D11 |
| C5 | §35.26 proíbe fluxo de matrícula; §22 pede declaração de matrícula. | Existe só o vínculo aluno–turma. A declaração atesta o vínculo ativo. | D08 |
| C6 | "Peso" e "pontuação máxima" existem juntos (§15), mas os pontos já somam 100. | Critério vale pontos. Avaliação tem seu próprio máximo e é convertida. Peso só compara avaliações do mesmo critério. | D09 |
| C7 | §15 deixa regras de recuperação configuráveis; §35.6 e §35.7 fixam duas delas. | Fixas: vale a maior nota e a recuperação se repete até passar. Configuráveis: a média e o mínimo de cada critério. | D09 |
| C8 | Os pesos podem mudar (§15) com notas já lançadas. | Critérios têm versão. A turma fica presa à versão do ano; mudar cria nova versão. | D09 |
| C9 | A direção "personaliza as permissões de cada cargo" (§11), mas há exclusividades (§35.13 e §35.21). | Algumas permissões não podem ser delegadas fora dos cargos previstos. Sempre resta ao menos uma direção ativa. | D06 |
| C10 | Auditoria preservada "enquanto o sistema estiver em uso" (§30) contra exclusão de dados da LGPD (§32) e backups de 90 dias (§31). | Exclusão vira anonimização. A auditoria guarda dado pessoal mascarado. Backups antigos vencem em 90 dias. | D13 |
| C11 | A direção acessa a restauração (§31), mas restaurar por cima do banco em uso pode destruir dados. | A direção solicita e confirma no sistema; a restauração ocorre em banco novo, é conferida e só então substitui o atual. | D14 |
| C12 | §36 e §44 proíbem duplicar regras entre frontend e backend, mas a Etapa 1 é um frontend completo sem backend. | A simulação fica numa camada HTTP falsa, isolada, que sai na integração. As telas só mostram o que a "API" devolve. | D04 |
| C13 | O bloqueio só tem desbloqueio manual (§29). Se a única direção for bloqueada, ninguém entra. | Comando de emergência no servidor, auditado, e limite de tentativas por IP para dificultar bloqueio proposital. Desde a D148, a conta também volta sozinha em 15 minutos. | D05, D148 |
| C14 | O aluno tem uma situação só (§8), mas pode parar um idioma e seguir no outro. | Situação por idioma (percurso), além da situação geral do aluno. | D07 |
| C15 | O resultado final é só aprovado ou reprovado (§16). E quem parou no meio do ano? | Só recebe resultado quem está ativo no fechamento. Para os demais fica registrada a interrupção. | D07 |
| C16 | Reabrir notas após o fechamento (§35.13) pode mudar um resultado que já fez o aluno avançar. | Reabrir desfaz a confirmação daquela turma e exige nova revisão. Se o aluno já está em turma nova, o sistema avisa e não o move sozinho. | D12 |
| C17 | A turma tem um único horário (§12), mas turmas reais podem ter horários diferentes por dia. | Uma turma tem uma lista de horários. O formulário aplica o mesmo a todos os dias por padrão. | D08 |
| C18 | Justificativa de falta de professor aceita anexo (§9), que pode ser atestado médico: dado sensível de saúde. | Acesso restrito a direção e coordenação, com cada leitura registrada. | D13 |
| C19 | Vermelho é cor da marca e também a cor usual de erro. | Marca e erro usam tons distintos. Erro sempre tem ícone e texto, e botões principais são azuis. | D15 |
| C20 | A troca de senha a cada 90 dias (§29) é desaconselhada por normas atuais, como a NIST SP 800-63B. | Implementada como pedido e configurável, inclusive para desligar. | D05 |

## 3. Pontos preenchidos pelo bom senso

Podem ser revistos sem custo relevante até a Fase 6.

- Menor de 18 anos exige responsável principal com telefone, como na v1.
- O avanço ocorre no fechamento do livro, e a turma segue junta para o próximo (D30).
- Transferência exige o mesmo livro (e, com ele, idioma, nível e material). As notas acompanham o aluno porque pertencem ao percurso dele, não à turma.
- O substituto enxerga a turma só durante o período da substituição.
- "Thematic Class" existe como critério e como evento de calendário, sem ligação automática entre os dois.
- Excluir comunicado ou evento o retira das telas; o registro continua na auditoria.

## 4. Fora do escopo desta versão

Financeiro, portal de alunos e responsáveis, matrícula e rematrícula, ocorrências disciplinares, observações pedagógicas gerais (incluídas depois, D58)
sobre alunos, documentos pessoais digitalizados, e-mail de comunicados ou notificações, comparação automática entre planejamento e
conteúdo, e CCA Champions (adiado a pedido da escola).
