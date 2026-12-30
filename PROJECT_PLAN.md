# Plano do projeto

Sistema de gestão escolar do CCA — English School. Escopo completo, entregue em dez fases.
Análise em [docs/ANALISE_REQUISITOS.md](docs/ANALISE_REQUISITOS.md); acompanhamento em [PROGRESS.md](PROGRESS.md).

## Quando algo está concluído

Uma funcionalidade só é concluída quando: faz o que a especificação pede; respeita os quatro cargos; trata carregando, vazio e erro; valida os formulários;
funciona em celular, tablet e computador, por teclado e nos três idiomas; e tem testes aprovados.
Nas Fases 2 a 5 o estado máximo é **"pronta com dados simulados"**. Só vira **"concluída"** depois da integração, na Fase 7.

## Fases

| Fase | Depende de | Entrega | Critério de saída |
| --- | --- | --- | --- |
| 1. Planejamento e arquitetura | — | Análise, arquitetura, modelo de dados, design system, plano | Stack e modelo testados; dúvidas da escola listadas |
| 2. Fundação do frontend | 1 | Projeto Angular, tema claro e escuro, três idiomas, login simulado, menu por cargo, componentes, API simulada | Navegação nos quatro cargos; testes de acessibilidade e responsividade |
| 3. Frontend acadêmico | 2 | Módulos A a M | Fluxos acadêmicos completos com dados simulados |
| 4. Frontend administrativo | 3 | Módulos N a W | Todos os 18 itens do menu funcionando |
| 5. Validação do frontend | 4 | Correções, relatório e contrato OpenAPI revisado | Nenhum botão sem ação; aprovação da escola |
| 6. Backend e banco | 5 | API, migrations, regras, segurança, auditoria, listas por página e índices | Testes de regras e de autorização em todas as rotas aprovados |
| 7. Integração | 6 | Fim da simulação, notificações, anexos, PDF e XLSX reais | Mock removido; fluxos completos com dados persistidos |
| 8. Testes completos | 7 | Segurança, permissões, acadêmico, backup, dispositivos, carga | Nenhuma falha crítica ou alta aberta (`docs/SEGURANCA.md`); **teste de carga aprovado** (D77) |
| 9. Infraestrutura | 8 | Ambientes, domínio escolhido pela escola (D81), site de divulgação (D82) e sua ligação com o sistema pelo Portal do colaborador, HTTPS, backups, monitoramento, reversão | Restauração, reversão e plano de incidentes ensaiados |
| 10. Homologação e entrega | 9 | Simulação da rotina da escola, manuais | **Aprovação da direção** antes de publicar |

Na Fase 3, os módulos são feitos nesta ordem, em entregas separadas:
catálogo → pessoas → turmas e horários → frequência → avaliações → ano letivo → planejamento → dashboard e alertas.

## Módulos e funcionalidades

| | Módulo (seção) | Funcionalidades | Depende de |
| --- | --- | --- | --- |
| A | Materiais, idiomas e níveis (19, 28) | Livros com unidades, provas e critérios próprios, com versão; sequência; desativação; idiomas e níveis | — |
| B | Alunos (8) | Código CCA, ficha, responsáveis, linha do tempo, busca global, retorno, importação XLSX em 7 passos | A |
| C | Nivelamento (18) | Registro, obrigatoriedade no retorno, sugestão de turmas | A, B, E |
| D | Professores (9) | Cadastro, disponibilidade, faltas e atrasos, substituições | A |
| E | Turmas (12) | Cadastro, capacidade, exceção da direção, transferência | A, B, D |
| F | Horários (13) | Grade por turma, professor e escola; conflitos; exceções | D, E |
| G | Funcionários (10) | Cadastro, cargos, histórico | — |
| H | Frequência (14) | "Sua próxima aula" na página inicial do professor, com chamada e conteúdo ministrado; Chamada, justificativas, solicitação e aprovação, indicadores | E |
| I | Avaliações e notas (15) | Critérios, lançamento, recuperação, médias, pendências, boletim | A, E |
| J | Ano letivo (16) | Anos, fechamento em 3 etapas, progressão, reabertura | H, I |
| K | Alunos em risco (17) | Cinco alertas, nas quatro telas previstas | H, I |
| L | Planejamento (20) | Planejamento, comentários, ajustes, conteúdo ministrado, pendências | E |
| M | Dashboard (7) | Indicadores, 8 gráficos com filtros, personalização, aniversariantes | B a L |
| N | Calendário (21) | Quatro visões, filtros, eventos gerais e de turma, anexos | E |
| O | Documentos (22) | Quatro documentos em PDF, numeração, assinatura manual | I, J, S |
| P | Comunicados (23) | Publicação, prioridade, anexos, confirmação de leitura | — |
| Q | Notificações (24) | Central, contador, preferências, tempo real | todos |
| R | Relatórios (25) | 5 famílias, 9 filtros, PDF, XLSX e impressão | B a L |
| S | Dados institucionais e configurações (27, 28) | Todos os parâmetros da seção 28 | — |
| U | Usuários e permissões (11) | Matriz por cargo, limites não delegáveis | G |
| V | Segurança e auditoria (29, 30, 31) | Acessos, desbloqueio, 2FA, consulta da auditoria, backups | U |
| W | LGPD (32) | Solicitações, exportação, anonimização, consentimento, retenção | B, V |

Transversais: segurança (`docs/SEGURANCA.md`), tema, idiomas e acessibilidade (5), arquivos (33), erros (38), testes (37), documentação (40).

## Futuro distante

Fora das dez fases e sem data. Só depois da versão oficial em uso, e cada item precisa de nova aprovação da escola (D78).

1. Sistema instalável no celular pelo navegador.
2. Portal do aluno e do responsável.
3. App na App Store e no Google Play, se ainda fizer sentido.

## Riscos

| Risco | Resposta |
| --- | --- |
| Regras acadêmicas a confirmar (R1 a R5) | Tudo configurável; respostas pedidas antes da etapa que depende delas |
| Simulação virar código definitivo | Camada isolada, com trava no build de produção |
| Volume da Fase 3 | Entregas por módulo, cada uma testada |
| Dados de menores de idade | Dados fictícios até a produção; menor privilégio; leitura sensível registrada |
| Lentidão com o crescimento da escola | Contas no banco, listas por página e teste de carga com 1.000 alunos antes de publicar (D77) |
| Diferença entre cálculo simulado e real | Mesma tabela de casos de teste nos dois lados |
