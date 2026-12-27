# Progresso

**Fase atual:** 3 em andamento. Atualizado em 27/12/2026.

| Fase | Situação |
| --- | --- |
| 1. Planejamento e arquitetura | Concluída |
| 2. Fundação do frontend | Pronta com dados simulados |
| 3. Frontend acadêmico | Em andamento: livros, pessoas, turmas e horários prontos com dados simulados |
| 4 a 10 | Não iniciadas |

## Fase 3 em andamento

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

Falta em turmas, porque depende de outros módulos: avisos de substituição e de mudança de horário (notificações), substituição no calendário, notas que acompanham a transferência e tela para o percentual de "quase lotada" (hoje 80%, fixo nos dados simulados).

Falta em pessoas, porque depende de outros módulos: notas e frequência na ficha do aluno; anexos de justificativa; aviso à direção sobre faltas; histórico de permissões.

A acertar no backend: o responsável pelo teste de nivelamento é texto livre na tela e `colaborador` no modelo do banco; o atraso é em minutos na tela e um intervalo no banco; turma de livro sem avaliação é aceita na tela, mas `turma.esquema_id` é obrigatório no banco.


Falta no catálogo: tela para idiomas e níveis (hoje fixos nos dados simulados), títulos das unidades e anexos. Depois: frequência com a "próxima aula", avaliações, ano letivo, planejamento e dashboard.

## Relatório da Fase 2

Pronto com dados simulados: login e bloqueio após 5 erros, sessão, menu e rotas por cargo, tema, idioma, tamanho do texto, troca de senha, materiais (consulta) e critérios de nota (edição completa).

Pendente nos 16 módulos restantes do menu: cada um mostra uma página dizendo em que fase chega. O dashboard ainda é uma página inicial simples.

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

1. Confirmar R1 a R6 da [análise](docs/ANALISE_REQUISITOS.md).
2. Frequência, começando pela "Sua próxima aula" na página inicial do professor (pedido da escola): abrir a aula, marcar presença, registrar o que foi ensinado e deixar a aula marcada como dada.

## Problemas encontrados

- Gráficos, calendário e dashboard juntos passam de 1 MB: serão carregados por rota.
- O Docker não está em execução neste ambiente. Os testes do backend precisarão de um PostgreSQL local.
