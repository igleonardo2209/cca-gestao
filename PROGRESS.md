# Progresso

**Fase atual:** 2 pronta com dados simulados. Atualizado em 27/12/2026.

| Fase | Situação |
| --- | --- |
| 1. Planejamento e arquitetura | Concluída |
| 2. Fundação do frontend | Pronta com dados simulados |
| 3 a 10 | Não iniciadas |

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

1. Confirmar Q1 a Q5 da [análise](docs/ANALISE_REQUISITOS.md).
2. Fase 3, na ordem do plano: catálogo, pessoas, turmas e horários, frequência, avaliações, ano letivo, planejamento, dashboard.

## Problemas encontrados

- Gráficos, calendário e dashboard juntos passam de 1 MB: serão carregados por rota.
- O Docker não está em execução neste ambiente. Os testes do backend precisarão de um PostgreSQL local.
