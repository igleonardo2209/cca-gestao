# Progresso

**Fase atual:** 1 concluída, aguardando início da Fase 2. Atualizado em 27/12/2026.

| Fase | Situação |
| --- | --- |
| 1. Planejamento e arquitetura | Concluída |
| 2 a 10 | Não iniciadas |

## Relatório da Fase 1

Concluído:
- Análise das 44 seções: 20 conflitos tratados e 8 perguntas para a escola.
- Arquitetura, estrutura de pastas e 19 decisões registradas (duas ainda como proposta: D01 e D19).
- Modelo inicial com 61 tabelas, criado em PostgreSQL 16, com 18 verificações de regra aprovadas.
- Stack do frontend e do backend compilada em projetos de teste descartáveis.
- Design system com contraste medido.

**Nenhuma tela ou funcionalidade do sistema novo existe ainda.** A v1 em Django segue intacta.

## Problemas encontrados

- Passages, Guess What e Game Changer não somam 100 pontos na especificação (P1).
- Não há material nem critérios definidos para espanhol (P4).
- Gráficos, calendário e dashboard juntos passam do limite de 1 MB na carga inicial: serão carregados por rota.
- O Docker não está em execução neste ambiente. Os testes de integração do backend precisarão de um PostgreSQL local.

## Próximas atividades

1. Respostas às perguntas P1 a P8 (não impedem a Fase 2).
2. Fase 2: projeto Angular, tema, idiomas, login simulado, menu por cargo e componentes.
