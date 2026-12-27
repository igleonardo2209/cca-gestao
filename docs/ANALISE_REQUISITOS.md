# Análise de requisitos

Leitura crítica da especificação: onde ela se contradiz, onde falta uma regra e como cada ponto foi tratado.
`§` indica a seção da especificação. `D` indica a decisão em [DECISIONS.md](../DECISIONS.md).

## 1. Perguntas para a escola

São regras acadêmicas ou institucionais que não podem ser inventadas. Nenhuma impede a Fase 2.
A coluna "Enquanto não há resposta" diz como o sistema se comporta, sempre por configuração e nunca por valor fixo.

| # | Pergunta | Por que importa | Enquanto não há resposta | Necessária até |
| --- | --- | --- | --- | --- |
| P1 | Quais critérios completam os 100 pontos? Faltam **25** em Passages (50 + 25), **80** em Guess What (20) e **40** em Game Changer (60). | §15 exige total de 100. | O esquema fica em rascunho e não pode ser usado em turma. Nos dados fictícios, os critérios que faltam aparecem marcados como exemplo. | Fase 3 |
| P2 | Quando uma avaliação é "não atingida" e dá direito a recuperação? Abaixo de 60% do valor dela? | §15 e §35.7 não definem o corte. A média mínima de 60 é da nota final, não de cada avaliação. | Percentual configurável por material, com 60% como sugestão. | Fase 3 |
| P3 | O ano tem períodos (bimestres, semestres)? Se tem, a média anual é a média dos períodos ou os 100 pontos valem para o ano todo? | §16 pede "períodos de avaliação" sem dizer como compõem a média. Muda o cálculo. | Os 100 pontos valem para o ano. O período serve só para organizar e filtrar. | Fase 3 |
| P4 | Qual material e quais critérios são usados em **espanhol**? | Pelo que conheço dos títulos, os quatro materiais citados são de inglês. Sem material não existe turma de espanhol. | Cadastro livre. O exemplo de espanhol nos dados fictícios é marcado como fictício. | Fase 3 |
| P5 | Qual é a sequência de níveis em cada idioma, inclusive entre materiais (por exemplo, o que vem depois do último Interchange)? | §16 pede avanço automático "conforme a estrutura configurada". | Cada nível aponta para o próximo. Sem próximo definido, o fechamento avisa em vez de adivinhar. | Fase 3 |
| P6 | O que conta como "conclusão de curso" para o certificado: cada nível, cada material ou o último nível? | §22. | Marcação "conclui curso" no nível. O certificado só sai para quem foi aprovado em nível marcado. | Fase 4 |
| P7 | Falta justificada entra no cálculo do percentual? O alerta de frequência é em 75%? | §14 pede percentual configurável, mas não dá valor nem fórmula. | Mesma regra da v1 em Django: presenças ÷ (presenças + faltas), justificada fora da conta, alerta abaixo de 75%. | Fase 3 |
| P8 | Logo em SVG ou PNG transparente, CNPJ, razão social e responsável legal. | §5, §22 e §27. Só foi recebida uma imagem com a logo sobre fundo azul. | Área pronta para receber o arquivo; a imagem recebida é usada nas telas. | Fase 4 |

## 2. Contradições e como foram resolvidas

| # | Conflito | Tratamento | Decisão |
| --- | --- | --- | --- |
| C1 | A stack obrigatória (§3) é Angular + Java, mas o repositório já tem uma v1 em Django. | A v1 é só referência de regras. Código novo em pastas próprias; nada da v1 é apagado sem confirmação. | D01 |
| C2 | §14 dispensa "histórico individual detalhado de cada aula", mas pede chamada por data, correção com aprovação, filtro por período e auditoria. | Guarda-se só a situação do aluno em cada chamada, que é o mínimo para isso. As telas mostram totais. | D10 |
| C3 | §14 diz que o professor pode "solicitar **ou realizar** edição"; §35.14 exige aprovação da coordenação. | Vale a regra obrigatória: o primeiro registro é livre e qualquer mudança depois de salva vira solicitação. | D11 |
| C4 | §35.15 deixa secretaria e professor justificarem faltas, mas justificar altera uma chamada salva. | Justificativa é uma operação própria, sem aprovação, que só transforma "ausente" em "justificado". | D11 |
| C5 | §35.26 proíbe fluxo de matrícula; §22 pede declaração de matrícula. | Existe só o vínculo aluno–turma. A declaração atesta o vínculo ativo. | D08 |
| C6 | "Peso" e "pontuação máxima" existem juntos (§15), mas os pontos já somam 100. | Critério vale pontos. Avaliação tem seu próprio máximo e é convertida. Peso só compara avaliações do mesmo critério. | D09 |
| C7 | §15 deixa regras de recuperação configuráveis; §35.6 e §35.7 fixam duas delas. | Fixas: vale a maior nota e há uma recuperação por avaliação. Configuráveis: quais critérios permitem e o corte. | D09 |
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
- Transferência exige mesmo idioma, nível e material. As notas acompanham o aluno porque pertencem ao percurso dele, não à turma.
- O substituto enxerga a turma só durante o período da substituição.
- "Thematic Class" existe como critério e como evento de calendário, sem ligação automática entre os dois.
- Excluir comunicado ou evento o retira das telas; o registro continua na auditoria.

## 4. Fora do escopo desta versão

Financeiro, portal de alunos e responsáveis, matrícula e rematrícula, ocorrências disciplinares, observações pedagógicas gerais
sobre alunos, documentos pessoais digitalizados, e-mail de comunicados ou notificações, comparação automática entre planejamento e
conteúdo, e regras competitivas do CCA Champions.
