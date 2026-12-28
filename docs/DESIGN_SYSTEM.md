# Design system

Azul royal conduz, vermelho assina, branco dá o espaço. O menu lateral azul-marinho carrega a identidade; a área de trabalho fica clara e calma,
porque quem usa passa o dia em tabelas e formulários.

## Cores

Contraste medido pela fórmula da WCAG 2.2. Mínimos: 4,5 para texto e 3 para contornos de campo.

| Papel | Claro | Contraste | Escuro | Contraste |
| --- | --- | --- | --- | --- |
| Fundo | `#F5F7FB` | | `#0B1226` | |
| Superfície (cards, tabelas) | `#FFFFFF` | | `#131D38` | |
| Texto | `#14203A` | 15,1 | `#E6ECFA` | 14,1 |
| Texto secundário | `#52607A` | 5,9 | `#A6B3CF` | 7,9 |
| Primária (ações, links, foco) | `#0A35A8` | 10,1 | `#8FB0FF` | 7,8 |
| Marca vermelha | `#D0121F` | 5,5 | `#FF8A90` | 7,4 |
| Sucesso | `#17694A` | 6,7 | `#6FD3A6` | 9,2 |
| Aviso | `#8A5200` | 6,4 | `#F2BE62` | 9,8 |
| Erro | `#B3261E` | 6,5 | `#FF8A90` | 7,4 |
| Contorno de campo | `#7C8AA5` | 3,5 | `#7383A8` | 4,4 |

Menu lateral: fundo `#061A5C`, texto `#DCE5FF` (12,7), marcador do item atual `#FF4D57` (4,9).
O vermelho original da logo (`#FD161D`) sobre o marinho mede 4,05: serve para a logo, não para texto pequeno.

Regras:
- Botão principal é azul. Vermelho nunca indica "confirmar".
- Situação nunca depende só da cor: sempre há texto ou ícone.
- Em gráficos: inglês em azul, espanhol em vermelho da marca, sempre com rótulo. As demais séries serão validadas para daltonismo na Fase 3.

## Tipografia

Uma família sem serifa para toda a interface e a serifada pesada da logo só na própria logo. Public Sans, servida pelo próprio sistema, sem depender de terceiros.
Escala: 13, 14 (tabelas), 16 (base), 20, 26 e 32 px, em `rem`. O usuário escolhe 90, 100, 112 ou 125%. Notas e percentuais usam algarismos de largura fixa.

## Espaço e forma

Múltiplos de 4 px. Raio de 8 px em campos e 12 px em cards. Cards usam borda de 1 px; sombra só no que flutua (menus e janelas).
Animações de 150 a 200 ms, desligadas quando o sistema pede menos movimento.

## Navegação

O menu tem 18 módulos, agrupados e filtrados por permissão:

| Grupo | Módulos |
| --- | --- |
| Início | Dashboard |
| Pessoas | Alunos, Professores, Funcionários |
| Acadêmico | Turmas, Horários, Frequência, Avaliações e notas, Planejamento de aulas, Materiais didáticos |
| Escola | Calendário acadêmico, Comunicados, CCA Champions |
| Documentos | Documentos acadêmicos, Relatórios |
| Administração | Usuários e permissões, Configurações, Segurança e auditoria |

Nivelamento fica dentro de Alunos. Ano letivo e fechamento ficam em Avaliações e notas, com o cadastro dos anos em Configurações.

| Largura | Menu | Tabelas |
| --- | --- | --- |
| a partir de 1200 px | aberto, recolhível | completas |
| 768 a 1199 px | recolhido em ícones | colunas secundárias ocultas |
| abaixo de 768 px | gaveta | cada linha vira um cartão |

## Componentes compartilhados

Cabeçalho de página, tabela com filtros e paginação, cartão de indicador, cartão de gráfico, formulário em seções, campo com erro, etiqueta de situação,
confirmação, linha do tempo, seletor de turma, envio de arquivo, aviso temporário e os estados carregando, vazio, erro e sem permissão.

Gráfico sempre oferece a mesma informação em tabela. Erro de formulário diz o que corrigir e leva o foco ao primeiro campo inválido. Alvos de toque têm ao menos 44 px.

## Texto

Português direto, com o verbo da ação no botão ("Salvar chamada", não "OK"). Nenhum texto fixo no código: tudo em `pt-BR`, `en` e `es`,
e um teste falha se faltar chave em algum idioma.
