# Design system

Visual baseado na imagem enviada pela escola (D52). Azul conduz, vermelho assina, branco dá o espaço. O menu lateral azul-marinho carrega a identidade; a área de trabalho fica clara e calma,
porque quem usa passa o dia em tabelas e formulários.

## Cores

Contraste medido pela fórmula da WCAG 2.2. Mínimos: 4,5 para texto e 3 para contornos de campo.

| Papel | Claro | Contraste | Escuro | Contraste |
| --- | --- | --- | --- | --- |
| Fundo | `#F6F7FC` |  | `#0A1024` |  |
| Superfície (cards, tabelas) | `#FFFFFF` |  | `#121B36` |  |
| Texto | `#0A1030` | 18,6 | `#E6ECFA` | 14,4 |
| Texto secundário | `#4A556F` | 7,4 | `#A6B3CF` | 8,1 |
| Primária (ações, links, foco) | `#0B2687` | 12,8 | `#8FB0FF` | 7,9 |
| Marca vermelha | `#CB0A20` | 5,8 | `#FF8A90` | 7,5 |
| Sucesso | `#17694A` | 6,7 | `#6FD3A6` | 9,3 |
| Aviso | `#8A5200` | 6,4 | `#F2BE62` | 10,0 |
| Erro | `#B5121B` | 6,8 | `#FF8A90` | 7,5 |
| Contorno de campo | `#75829F` | 3,9 | `#7383A8` | 4,5 |

Menu lateral: fundo `#051740`, texto `#F1F4FF` (15,3), item atual em branco sobre `#CB0A20` (5,8).

Quatro tons suaves (`--vermelho`, `--azul`, `--roxo`, `--laranja`, cada um com `-fundo` e `-selo`) para os números do dashboard e os avisos.
O tom só diferencia os cartões; o significado está sempre no texto.

Regras:
- Botão principal é azul. Vermelho nunca indica "confirmar".
- Situação nunca depende só da cor: sempre há texto ou ícone.
- Em gráficos: inglês em azul (`--grafico`), espanhol em vermelho (`--grafico-2`), sempre com nome e valor escritos. O par foi conferido para daltonismo nos dois temas.

## Tipografia

Uma família sem serifa para toda a interface e a serifada pesada da logo só na própria logo. Public Sans, servida pelo próprio sistema, sem depender de terceiros.
Escala: 13, 15 (tabelas), 16 (base), 18, 26 (título no celular) e 32 px, em `rem`. O usuário escolhe 90, 100, 112 ou 125%. Notas e percentuais usam algarismos de largura fixa.

## Espaço e forma

Múltiplos de 4 px. Raio de 8 px em campos e 12 px em cards. Cards usam borda de 1 px e uma sombra quase imperceptível; sombra forte só no que flutua (menus e janelas).
Animações de 150 a 200 ms, desligadas quando o sistema pede menos movimento.

## Navegação

O menu tem 18 módulos, agrupados e filtrados por permissão:

| Grupo | Módulos |
| --- | --- |
| Menu principal | Dashboard |
| Pessoas | Alunos, Professores, Funcionários |
| Acadêmico | Turmas, Horários, Frequência, Avaliações e notas, Planejamento de aulas, Materiais didáticos |
| Escola | Calendário acadêmico, Comunicados, Relatórios, Documentos acadêmicos, Mural, Usuários e permissões, Segurança e auditoria, Configurações |

Nivelamento fica dentro de Alunos. Ano letivo e fechamento ficam em Avaliações e notas, com o cadastro dos anos em Configurações.

| Largura | Menu | Tabelas |
| --- | --- | --- |
| a partir de 1200 px | aberto, recolhível | completas |
| 768 a 1199 px | recolhido em ícones | colunas secundárias ocultas |
| abaixo de 768 px | gaveta | cada linha vira um cartão |

No topo: busca geral (alunos, turmas e comunicados que o cargo pode ver), avisos, tema, idioma e conta. Toda página começa com o módulo, o título com o traço
vermelho e, à direita, a ilustração de Londres, que é decorativa e não sai na impressão.

## Componentes compartilhados

Cabeçalho de página, tabela com filtros e paginação, cartão de indicador, cartão de gráfico, formulário em seções, campo com erro, etiqueta de situação,
confirmação, linha do tempo, seletor de turma, envio de arquivo, aviso temporário e os estados carregando, vazio, erro e sem permissão.

Gráfico sempre oferece a mesma informação em tabela. Erro de formulário diz o que corrigir e leva o foco ao primeiro campo inválido. Alvos de toque têm ao menos 44 px.

## Texto

Português direto, com o verbo da ação no botão ("Salvar chamada", não "OK"). Nenhum texto fixo no código: tudo em `pt-BR`, `en` e `es`,
e um teste falha se faltar chave em algum idioma.
