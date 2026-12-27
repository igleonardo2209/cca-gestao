# Análise de requisitos

Leitura crítica da especificação: onde ela se contradiz, onde falta uma regra e como cada ponto foi tratado.
`§` indica a seção da especificação. `D` indica a decisão em [DECISIONS.md](../DECISIONS.md).

## 1. Respostas da escola (27/12/2026)

| # | Tema | Resposta | Como ficou |
| --- | --- | --- | --- |
| P1 | Critérios | Interchange 25/25/20/15/15. Passages: escrita 50, oral 25, Thematic Class 10, Workbook 10, participação 5. | Ativos na demonstração. |
| P1 | Guess What, Game Changer, Espacio Joven | A definir depois, pelo próprio sistema. | Tela de critérios pronta. Sem somar 100, o material não recebe notas. |
| P2 | Recuperação | Total abaixo de 60, **ou** prova escrita abaixo de 16 (Interchange) ou de 20 (Passages). | Mínimo opcional por critério, editável. |
| P3 | Períodos | Não há bimestre nem semestre: a avaliação é por unidades do livro. | Avaliação ligada às unidades; tabela de períodos removida. |
| P4 | Espanhol | Espacio Joven. | Quinto material inicial. |
| P5 | Níveis | CEFR (QECR). | Níveis A1 a C2 por idioma; cada livro aponta para um nível. |
| P6 | Certificado | Um por livro concluído. | O livro é a unidade de progressão e de certificado. |
| P7 | Frequência | Falta justificada conta no percentual; alerta em 70%. | Ver Q3. |
| P8 | Dados oficiais | Logo recebida; o restante virá depois. | Logo com fundo transparente extraída da imagem. |

### Ainda a confirmar

| # | Pergunta | Leitura adotada até a resposta | Necessária até |
| --- | --- | --- | --- |
| Q1 | O mínimo de Passages é 20 de 50 (40%), enquanto o do Interchange é 16 de 25 (64%). Está certo? | Como informado: 20. Pode ser alterado na tela. | Fase 3 |
| Q2 | Cada unidade (ou grupo de unidades) repete os 100 pontos? O mínimo da prova escrita vale em cada prova ou na média delas? | Os 100 pontos são a média do livro, e o mínimo é comparado com a média das provas escritas. | Avaliações, Fase 3 |
| Q3 | "Alerta de 70%" é presença abaixo de 70%? E a falta justificada conta como falta? | Presença = presenças ÷ aulas dadas, justificada conta como falta, alerta abaixo de 70%. | Frequência, Fase 3 |
| Q4 | O que o aluno refaz na recuperação? Se o total passar de 60 mas a prova escrita seguir abaixo do mínimo, ele é reprovado? | Refaz os critérios abaixo do mínimo ou, se só o total for baixo, os que ficaram abaixo de 60% do valor. A reprovação fica em aberto. | Avaliações, Fase 3 |
| Q5 | Qual livro vem depois de qual, e em que nível CEFR está cada um? | Sem próximo livro definido, o fechamento avisa. | Catálogo, Fase 3 |

## 2. Contradições e como foram resolvidas

| # | Conflito | Tratamento | Decisão |
| --- | --- | --- | --- |
| C1 | A stack obrigatória (§3) é Angular + Java, mas o repositório já tem uma v1 em Django. | A v1 é só referência de regras. Código novo em pastas próprias; nada da v1 é apagado sem confirmação. | D01 |
| C2 | §14 dispensa "histórico individual detalhado de cada aula", mas pede chamada por data, correção com aprovação, filtro por período e auditoria. | Guarda-se só a situação do aluno em cada chamada, que é o mínimo para isso. As telas mostram totais. | D10 |
| C3 | §14 diz que o professor pode "solicitar **ou realizar** edição"; §35.14 exige aprovação da coordenação. | Vale a regra obrigatória: o primeiro registro é livre e qualquer mudança depois de salva vira solicitação. | D11 |
| C4 | §35.15 deixa secretaria e professor justificarem faltas, mas justificar altera uma chamada salva. | Justificativa é uma operação própria, sem aprovação, que só transforma "ausente" em "justificado". | D11 |
| C5 | §35.26 proíbe fluxo de matrícula; §22 pede declaração de matrícula. | Existe só o vínculo aluno–turma. A declaração atesta o vínculo ativo. | D08 |
| C6 | "Peso" e "pontuação máxima" existem juntos (§15), mas os pontos já somam 100. | Critério vale pontos. Avaliação tem seu próprio máximo e é convertida. Peso só compara avaliações do mesmo critério. | D09 |
| C7 | §15 deixa regras de recuperação configuráveis; §35.6 e §35.7 fixam duas delas. | Fixas: vale a maior nota e há uma recuperação por avaliação. Configuráveis: a média e o mínimo de cada critério. | D09 |
| C8 | Os pesos podem mudar (§15) com notas já lançadas. | Critérios têm versão. A turma fica presa à versão do ano; mudar cria nova versão. | D09 |
| C9 | A direção "personaliza as permissões de cada cargo" (§11), mas há exclusividades (§35.13 e §35.21). | Algumas permissões não podem ser delegadas fora dos cargos previstos. Sempre resta ao menos uma direção ativa. | D06 |
| C10 | Auditoria preservada "enquanto o sistema estiver em uso" (§30) contra exclusão de dados da LGPD (§32) e backups de 90 dias (§31). | Exclusão vira anonimização. A auditoria guarda dado pessoal mascarado. Backups antigos vencem em 90 dias. | D13 |
| C11 | A direção acessa a restauração (§31), mas restaurar por cima do banco em uso pode destruir dados. | A direção solicita e confirma no sistema; a restauração ocorre em banco novo, é conferida e só então substitui o atual. | D14 |
| C12 | §36 e §44 proíbem duplicar regras entre frontend e backend, mas a Etapa 1 é um frontend completo sem backend. | A simulação fica numa camada HTTP falsa, isolada, que sai na integração. As telas só mostram o que a "API" devolve. | D04 |
| C13 | O bloqueio só tem desbloqueio manual (§29). Se a única direção for bloqueada, ninguém entra. | Comando de emergência no servidor, auditado, e limite de tentativas por IP para dificultar bloqueio proposital. | D05 |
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
- O avanço de nível ocorre no fechamento. A turma do ano seguinte é apenas sugerida, porque depende de vagas e horários.
- Transferência exige o mesmo livro (e, com ele, idioma, nível e material). As notas acompanham o aluno porque pertencem ao percurso dele, não à turma.
- O substituto enxerga a turma só durante o período da substituição.
- "Thematic Class" existe como critério e como evento de calendário, sem ligação automática entre os dois.
- Excluir comunicado ou evento o retira das telas; o registro continua na auditoria.

## 4. Fora do escopo desta versão

Financeiro, portal de alunos e responsáveis, matrícula e rematrícula, ocorrências disciplinares, observações pedagógicas gerais
sobre alunos, documentos pessoais digitalizados, e-mail de comunicados ou notificações, comparação automática entre planejamento e
conteúdo, e regras competitivas do CCA Champions.
