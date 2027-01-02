# Progresso

**Fase atual:** 8 concluída em 31/12/2026. A próxima é a 9, com a hospedagem. A escola continua testando as telas e mandando comentários.

| Fase | Situação |
| --- | --- |
| 1. Planejamento e arquitetura | Concluída |
| 2. Fundação do frontend | Pronta com dados simulados |
| 3. Frontend acadêmico | Pronta com dados simulados; o que depende de outros módulos está listado abaixo |
| 4. Frontend administrativo | Pronta com dados simulados, aprovada |
| 5. Validação do frontend | Aprovada para começar o servidor; comentários da escola continuam entrando (`docs/VALIDACAO_FRONTEND.md`) |
| 6. Backend | Concluída, com revisão final (D121). Pronto: acesso, todos os cargos e permissões, conta da TV e auditoria (D49, D94); livros e avaliações (D95); professores, funcionários e ausências (D96); alunos, responsáveis, anotações e importação de planilha (D97). Ano letivo, turmas, horários, substituições e conflitos (D98). Frequência, correções, conferência da tarefa e reposições (D99). Calendário, planejamento, andamento do livro e meta de páginas (D100). Notas, recuperação, boletins e fechamento do livro (D101). Comunicados e notificações, com os avisos ligados aos módulos prontos (D102). Configurações, com idiomas e níveis; declarações, certificado e histórico (D104). Os 16 relatórios (D105). Dashboard e busca do topo (D106). Fotos, anexos, autorização de imagem e mural (D107). Pedidos, cópia dos dados e anonimização da LGPD (D108). Backups completos no servidor (D109); a cópia fora da máquina é da Fase 9. Matrículas, contratos e rematrícula (D110). Conversation Club (D111) e Thematic Class (D112). CCA Champions, com os pontos automáticos somados na classificação (D114), painéis da TV (D115) e solicitações (D117). Gerador de documentos, com os PDFs dos livros e das provas (D118). |
| 7. Integração | Concluída. As telas oficiais funcionam com o servidor de verdade no ensaio (D124 a D129). O link da equipe continua na API simulada |
| 8. Testes | Concluída: carga (D130), ataque e revisão de segurança (D131), e todas as baterias na mesma versão. Resultados em `TESTING.md` |
| 9. Infraestrutura | Iniciada em 01/01/2027. Pronto e ensaiado em máquinas descartáveis: instalação, atualização com volta, cópias fora do servidor e recuperação em outra máquina (D146, `docs/SERVIDOR.md`). Falta contratar o servidor e o que está em "Falta" naquele documento |
| 10. Homologação | Não iniciada. Falta tudo o que depende de aparelho, impressora e TV de verdade, e o piloto com cerca de 80 alunos. Manual dos funcionários pronto para a equipe testar (D147) |

## Fase 4

Calendário acadêmico, com dados simulados:
- Mês, semana, dia e lista, com filtros por idioma, turma e tipo.
- Eventos de toda a escola ou de turmas, com anexos. Direção, coordenação e secretaria cadastram; o professor consulta.
- Feriados e recessos suspendem as aulas esperadas. Próximos eventos no dashboard.

Andamento das turmas por páginas, com dados simulados: páginas por aula, total por livro, meta por turma, previsão e cartão no dashboard.

Comunicados e notificações, com dados simulados e telas de leitura refeitas (D83). O envio na hora pelo servidor fica para a Fase 7.

Usuários, permissões e configurações, com dados simulados. O segundo fator fica com Segurança.

Documentos acadêmicos, com dados simulados: declarações, certificado e histórico.

Fotos de perfil e mural, com dados simulados.

Relatórios, com dados simulados: 16 relatórios com filtros, impressão e Excel.

Segurança, auditoria, backups e LGPD, com dados simulados. A proteção de verdade depende do servidor (`docs/SEGURANCA.md`).

Tutorial guiado sobre as telas reais, por cargo, nos três idiomas (D47).

TV da recepção com acesso próprio e pontos do CCA Champions (D70).
Gerador de documentos da escola e cadastro das 46 turmas (D71).

Dúvidas frequentes no menu, com o caminho de cada tarefa e pesquisa (D122).

Horários da escola toda em três visões: semana, dia e professor (D84).
A nota da Thematic Class dá os pontos da apresentação no Champions, e um histórico mostra de onde veio cada ponto, com todas as turmas para todos os cargos (D85). O CCA Champions abre com "Como pontuar" e o histórico de todas as turmas, e "Lançar pontos" tem página própria.

Solicitações entre a equipe, com cartão no dashboard e som (D89). Entre computadores diferentes, só com o servidor (Fase 7).

Matrícula e rematrícula com contrato (D68), reposição de aula (D66) e tarefa de casa com nota no boletim (D58, D60).

O CCA Champions tinha sido adiado (D43) e voltou com os painéis (D70).

Turmas do professor como botões; saudação do dashboard conforme a hora.

Turmas de teste no link da equipe, uma por livro, com notas e faltas (D76).

Entrada sempre no dashboard (D79).

Thematic Class com dias, tema, quatro critérios e nota direto no boletim (D80).

Site de divulgação no ar em `ccaidiomas.com.br`, com e sem `www`, pelo projeto `cca-site` da Cloudflare (D81, D82, `docs/DEMONSTRACAO_ONLINE.md`). A ligação com o sistema, pelo Portal do colaborador, fica para a implantação (Fase 9). O sistema fica no subdomínio `portalcolaborador`, e o caminho do site até o dashboard está testado. Falta: áudios das seis frases, que a escola vai gravar, fotos, registro do domínio e publicação.

Dois perfis de coordenação: com e sem aulas (D75).

Conversation Club, com a presença valendo pontos no CCA Champions (D74).

Documentação para quem for mexer no código: `docs/GUIA_DO_CODIGO.md`.

## Fase 3

Pronto com dados simulados: livros (cadastro, unidades, provas, critérios, prévia do boletim, sequência, ativação).

Pessoas, também com dados simulados:
- Alunos: código CCA, busca, filtros, ficha, dois idiomas independentes, interrupção, desistência, retorno com novo nivelamento, histórico e importação de planilha.
- Responsáveis: cadastro único, compartilhado entre irmãos.
- Professores: idiomas, disponibilidade, faltas, atrasos, férias e afastamentos.
- Funcionários: cargo e setor, com histórico.

Turmas e horários, também com dados simulados:
- Turmas: cadastro, vagas, inclusão, transferência e retirada de alunos, encerramento e histórico.
- Conflitos de professor, aluno, disponibilidade, ausência e lotação impedem a ação. Só a direção autoriza exceção, que fica registrada.
- Substituições por período, com o substituto vendo a turma só nesse período.
- Grade semanal da escola, por idioma, professor, turma ou aluno.
- Ficha do aluno sugere turmas do livro dele com vaga. O professor vê só as próprias turmas e alunos, sem CPF, endereço nem observação administrativa.

Frequência, também com dados simulados:
- "Sua próxima aula" na página inicial do professor, com as aulas dos últimos 7 dias que ficaram sem chamada.
- Tela da aula: chamada e conteúdo ministrado juntos. Salvar a chamada marca a aula como dada.
- Correção do professor com aprovação da coordenação; justificativa de falta sem aprovação; exclusão de aula lançada no dia errado, com registro na turma.
- Painel por turma e por aluno, com período e alerta abaixo de 70%. A ficha do aluno mostra a frequência por idioma.

Falta em frequência, porque depende de outros módulos: avisar a coordenação de pedidos e o professor da decisão (notificações); tela para mudar o percentual de alerta (configurações; hoje 70%, fixo nos dados simulados).

Avaliações e notas, também com dados simulados:
- Lançamento por prova (unidades do livro), com um campo por critério. A avaliação é criada ao lançar; dá para dividir um critério em várias.
- Total, situação e média calculados pela regra de cada livro. Nota que falta não vale zero.
- Recuperação repetida até passar, valendo a maior nota, com opção de desfazer.
- Painel com médias, notas faltando e quem está em recuperação.
- Gabarito em PDF ao lado de cada prova, também na tela de lançar notas; só a secretaria e a direção enviam e removem PDFs (D119).
- Boletim com logo, notas, recuperações, frequência e observações, impresso ou salvo em PDF pelo navegador.
- Mudanças de notas registradas e visíveis para coordenação e direção.

Ano letivo, também com dados simulados:
- Cadastro de anos, com início e fim. Turma só em ano cadastrado; fora das datas não se espera aula nem se aceita chamada.
- Fechamento por livro: professor finaliza, coordenação revisa, direção confirma. Não anda com nota obrigatória faltando.
- A turma é permanente: confirmado o resultado, passa para o próximo livro com os aprovados e só encerra no último. Sem terminar o livro, continua nele no ano seguinte.
- Quem termina em recuperação é reprovado, fica no mesmo livro e sai da turma.
- Notas, boletins e resultados dos livros anteriores ficam na turma e na ficha do aluno.
- Nome e emoji da turma.
- Reabertura com motivo, pela coordenação ou direção.
- Unidade inicial por aluno: as anteriores à entrada na turma são opcionais.

Planejamento de aulas, também com dados simulados:
- Semana por turma e situação; planejamento de cada aula com conteúdo, objetivos, atividades e material.
- Comentários e pedidos de ajuste da coordenação, com histórico das alterações.
- Avisos de aulas sem planejamento e de ajustes na página inicial; o planejado aparece na chamada.

Dashboard e alertas, também com dados simulados:
- Números, alertas de desempenho e de frequência, lotação, aniversariantes, atividades recentes e atalhos.
- Oito gráficos com filtros de período, idioma, turma e professor. Tocar em um dado abre os registros, quando há registros próprios.
- Cada pessoa escolhe, reordena e redimensiona os cartões, com opção de voltar ao padrão.
- Página de alunos em risco com filtros; os alertas aparecem também na ficha do aluno e na turma.
- Aniversariantes do mês, com filtros e lista para imprimir.

Falta no dashboard: comunicados recentes, com o módulo deles, na Fase 4. Alunos em risco nos relatórios também ficam para a Fase 4.

Falta em planejamento: aviso na central de notificações e anexos de material, na Fase 4.

Falta em notas e ano letivo, porque depende de outros módulos: dados oficiais da escola no boletim (configurações), certificado do livro concluído (documentos), avisos de cada etapa (notificações).

Falta em turmas, porque depende de outros módulos: avisos de substituição e de mudança de horário (notificações), substituição no calendário, notas que acompanham a transferência e tela para o percentual de "quase lotada" (hoje 80%, fixo nos dados simulados).

Falta em pessoas, porque depende de outros módulos: anexos de justificativa; aviso à direção sobre faltas; histórico de permissões.

A acertar no backend: a unidade inicial do aluno vale por livro da turma e ainda não está no modelo do banco; o responsável pelo teste de nivelamento é texto livre na tela e `colaborador` no modelo do banco; o atraso é em minutos na tela e um intervalo no banco.


Falta no catálogo: tela para idiomas e níveis (hoje fixos nos dados simulados), títulos das unidades e anexos.

## Relatório da Fase 2

Pronto com dados simulados: login e bloqueio após 5 erros, sessão, menu e rotas por cargo, tema, idioma, tamanho do texto, troca de senha, materiais (consulta) e critérios de nota (edição completa).

Pendente nos 16 módulos restantes do menu: cada um mostra uma página dizendo em que fase chega.

Limites conhecidos: não há tela para desbloquear conta (Fase 4; na demonstração, use "Restaurar dados"). Permissões por cargo ainda não são editáveis (Fase 4). Nada é gravado fora do navegador.

## Relatório da Fase 1

Concluído:
- Análise das 44 seções: 20 conflitos tratados e 8 perguntas para a escola.
- Arquitetura, estrutura de pastas e 19 decisões registradas (duas ainda como proposta: D01 e D19).
- Modelo inicial com 61 tabelas (60 após a revisão da Fase 2), criado em PostgreSQL 16, com 18 verificações de regra aprovadas.
- Stack do frontend e do backend compilada em projetos de teste descartáveis.
- Design system com contraste medido.

A v1 em Django segue intacta.

## Próximas atividades

1. Confirmar R1, R3, R5 e R6 da [análise](docs/ANALISE_REQUISITOS.md).
2. Fase 4, frontend administrativo, e confirmar com a escola as regras dos alertas (D32).

## Problemas encontrados

- Gráficos, calendário e dashboard juntos passam de 1 MB: serão carregados por rota.
- O Docker não está em execução neste ambiente. Os testes do backend precisarão de um PostgreSQL local.
