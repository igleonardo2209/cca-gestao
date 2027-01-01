# Segurança

Requisitos obrigatórios definidos pela escola. Valem em todas as fases, não só na 8. Complementa a D05, D13, D14 e D44.

**Situação:** ✔ feito e testado · ◐ parte feita · ○ planejado. O servidor ainda não está no ar:
o link da equipe usa a API simulada no navegador e **não protege dados reais**.

| # | Requisito | Como será atendido | Prova exigida | Fase | Situação |
| --- | --- | --- | --- | --- | --- |
| 1 | Autorização no backend | Toda operação nega por padrão. O serviço confere cargo, permissão e alcance (próprias turmas ou todas). A tela só esconde botões por conforto | Teste automático de cada rota: sem sessão, cada cargo, registro de outra turma. Rota nova sem regra derruba o build | 6 | ✔ |
| 2 | Sessões | Cookie `__Host-`, `HttpOnly`, `Secure`, `SameSite=Lax`; CSRF; novo identificador ao entrar; expira por inatividade e por tempo máximo; encerrada ao trocar senha, cargo ou acesso; lista de sessões com encerramento | Testes de expiração, fixação e encerramento | 4 (telas), 6 | ✔ |
| 3 | Força bruta | Bloqueio após 5 erros, limite por IP e por conta, resposta igual para conta inexistente, 2FA | Teste de rajada e de tempo de resposta | 6 | ✔ |
| 4 | Criptografia | TLS 1.2 ou mais em tudo, HSTS; disco, banco, arquivos e backups cifrados; segredo do 2FA cifrado também na aplicação | Conferência do ambiente antes de publicar | 6, 9 | ○ |
| 5 | Segredos | Só em variáveis do ambiente ou cofre. Busca de segredos a cada envio de código | Varredura do histórico inteiro | todas | ◐ |
| 6 | Arquivos | Extensão, conteúdo real, tamanho, quantidade; foto de perfil regravada; antivírus antes de guardar; cifrados em pasta privada; download sempre como anexo | Arquivo disfarçado, arquivo de teste de antivírus, bomba de compactação | 4, 6 | ◐ |
| 7 | Auditoria | Alterações com antes e depois, e **consultas** a dados sensíveis (ficha, CPF, exportação, relatório). Só aceita inserção | Teste de que alterar e excluir falham | 4 (tela), 6 | ◐ |
| 8 | Privilégio mínimo | Matriz por cargo já definida; a API devolve só os campos que o cargo pode ver; usuário do banco sem direito de mudar estrutura ou auditoria | Teste dos campos devolvidos por cargo | 4, 6 | ◐ |
| 9 | API | Validação de tudo que entra, rate limiting, CORS fechado (mesma origem), CSP, IDOR/BOLA barrado pelo alcance, erro sem detalhe interno | Testes por rota e varredura com OWASP ZAP | 6, 8 | ◐ |
| 10 | Dependências | `npm run seguranca` antes de cada entrega. No servidor, verificação de Maven e das imagens. Alta ou crítica impede publicar | Relatório sem alta nem crítica | todas | ◐ |
| 11 | Monitoramento | Alertas ao responsável técnico: rajada de erros de login, conta bloqueada, muitos acessos negados, exportação fora do comum, falha de backup | Simulação de cada alerta | 6, 9 | ◐ |
| 12 | Backups | Banco **e arquivos**, cifrados, em conta separada, com hash conferido; restauração mensal de ensaio | Registro da restauração | 9 | ◐ |
| 13 | Privacidade | Nenhum CPF, telefone, endereço ou nome em log, URL ou erro. Endereços só com número interno; busca por nome vai no corpo | Teste que falha se aparecer | 4, 6 | ◐ |
| 14 | Testes de segurança | Automáticos a cada mudança; revisão OWASP ASVS nível 2 e varredura antes de publicar | Relatório da revisão | 6 a 8 | ◐ |
| 15 | Incidentes | `docs/PLANO_DE_INCIDENTES.md`, com ensaio antes de publicar | Ata do ensaio | 9 | ◐ |

## Condição para publicar

Antes de **cada** publicação em produção:

1. Testes automáticos de segurança aprovados.
2. Dependências e imagens sem vulnerabilidade crítica ou alta.
3. Busca de segredos sem achado.
4. Última restauração de backup com menos de 31 dias e aprovada.
5. Revisão de segurança da versão, com data e responsável.
6. Achado crítico ou alto: corrigido, ou com risco aceito por escrito.

**Aceitação de risco:** só a direção aceita, e fica registrada aqui com descrição, motivo, medida provisória, responsável e prazo.
Risco vencido volta a impedir a publicação.

| Data | Risco | Gravidade | Medida provisória | Aceito por | Prazo |
| --- | --- | --- | --- | --- | --- |
| — | Nenhum | | | | |

## Site de divulgação

Sem login, cookies, banco ou serviços externos. O que a pessoa escreve no formulário não sai do navegador até ela mesma enviar pelo WhatsApp.
As respostas de "Qual é o seu curso?" ficam só na página, e os áudios das frases, quando existirem, ficam no próprio site (`media-src 'self'`).
O Portal do colaborador é só um link para a tela de entrada do sistema: o site nunca pede nem recebe senha.
O sistema fica no subdomínio `portalcolaborador` (D81), outra origem para o navegador: uma falha no site não lê a tela nem a sessão do sistema. O cookie de sessão não pode ter `Domain`. Como `SameSite` trata os dois como o mesmo site, a proteção CSRF continua obrigatória.
Os cabeçalhos em `site/publico/_headers` só permitem arquivos do próprio site.

## Verificação de 28/12/2026

| Item | Resultado |
| --- | --- |
| Bibliotecas do frontend | 0 vulnerabilidades conhecidas |
| Bibliotecas do servidor (100) | 0 vulnerabilidades conhecidas, na base OSV |
| Bibliotecas da versão antiga em Django | 0 vulnerabilidades conhecidas |
| Segredos em todo o histórico do repositório | Nenhum. Só a senha das contas de demonstração |
| HTML montado sem proteção (`innerHTML`, `eval`) | Nenhum |
| PDF de livro ou de prova sem autorização da editora | **Regra:** não entra no sistema nem no repositório; o envio avisa (D87) |
| Anexo conferido só pela extensão | **Corrigido:** o conteúdo precisa corresponder |
| Nome do aluno no endereço da consulta de relatórios | **Corrigido:** vai no corpo |
| Erro técnico podia levar dados pessoais ao registro do navegador | **Corrigido:** em produção, só tipo e código |

Não é uma avaliação completa: não há servidor para testar.

## PDFs dos livros e das provas

No servidor (D118), ficam cifrados em pasta que nenhum endereço alcança, passam pela conferência do conteúdo e pelo antivírus, e só saem para quem tem a permissão do gerador, sempre para baixar. Enviar, trocar, remover e abrir ficam na auditoria. O sistema não sabe se a escola tem a autorização da editora: isso é de quem envia.
- **Gabaritos (D119):** mesma proteção. Enviar, trocar e remover qualquer PDF exige `materiais:pdf`, só da secretaria e da direção; o servidor recusa os outros cargos e não deixa dar a permissão a eles. A abertura de cada gabarito fica na auditoria.

## Solicitações

O pedido só aparece para quem fez, para o setor que recebe e para a direção (D89). Para os demais, a resposta é 404, sem revelar que existe. Os textos são livres: a equipe não deve escrever neles dados pessoais de alunos além do necessário.

No servidor (D117), as mesmas regras valem para ver, mudar e escrever. Finalizar é só de quem pediu (D135). O texto do pedido e das mensagens não vai para a auditoria nem para o registro do sistema.

## Pontos do Champions

Por pedido da escola (D85), todo cargo com `champions:ver` consulta o histórico de pontos de todas as turmas, com o nome dos alunos que pontuaram. É só leitura: a resposta não traz nota, frequência nem contato, e o caminho para o encontro ou a Thematic Class só vai para quem pode abri-los. A conta do painel da TV não tem essa permissão.

A TV da recepção é vista por qualquer visitante (D115). O servidor só atende a conta dela nas rotas da tela e das fotos (`naTv`), além de ver a própria sessão e sair, e confere a autorização de imagem a cada foto de aluno. A idade dos aniversariantes aparece por escolha da escola e pode ser desligada (D116).

## Telas da Fase 4

Prontas com dados simulados: verificação em duas etapas, sessões abertas, acessos, alertas, auditoria, backups e LGPD.

## Base do servidor

Testado com PostgreSQL de verdade (`backend/`) e ligado às telas no ensaio. Ainda não está publicado:

| Requisito | O que já há | O que falta |
| --- | --- | --- |
| 1 e 8. Autorização e privilégio mínimo | Rota sem permissão declarada é recusada; teste de todas as rotas com cada cargo; alcance por turma em alunos, anotações, turmas, aulas, eventos, planejamento, notas, boletins, fechamento e avisos, inclusive para o substituto | — |
| 2. Sessões | Cookie `HttpOnly`, `Secure`, `SameSite`; expira parada e após 12 horas; troca após código e senha nova | — |
| 3. Força bruta | Bloqueio da conta por 15 minutos (D148), limite por aparelho e por rede, resposta igual para conta inexistente, bloqueada ou senha errada | — |
| 4. Criptografia | Senhas com Argon2id; segredo das duas etapas cifrado; códigos de reserva só como resumo | HTTPS já no instalador (D146). O banco no disco do servidor não é cifrado: decidir antes de dado real |
| 5. Segredos | Só por variável de ambiente; sem elas o servidor não liga | Cofre de segredos (Fase 9) |
| 6. Arquivos | Tipo, conteúdo, tamanho, macro, compactação abusiva e antivírus; cifrados em disco; foto regravada; logo da escola sem SVG | Imagens anexadas não são regravadas; ClamAV a instalar no servidor (Fase 9) |
| 7. Auditoria | Toda gravação, com dados sensíveis mascarados; o sistema não consegue alterar nem apagar, como também os documentos emitidos e o histórico das configurações. Prévia e abertura de documento com CPF ficam registradas, como também cada relatório gerado | Baixar em Excel e imprimir acontecem no navegador: fica registrada a geração do relatório |
| 9. API | Entrada conferida, limite de pedidos, sem CORS, proteção contra pedido forjado, erro sem detalhe. Teste que percorre todas as rotas do contrato com turma e aluno de outro professor | Cabeçalhos já no instalador (D146); conferir no servidor de verdade |
| 10. Bibliotecas | `backend/scripts/verificar-bibliotecas.py` e `npm run seguranca`, sozinhos a cada mudança enviada (D148) | Ligar os avisos do GitHub, nas configurações do repositório |
| 11. Alertas | Conta bloqueada, tentativas em massa, recusas repetidas e muitas fichas abertas, com aviso no sino de quem cuida | Aviso fora do sistema |
| 12. Backups | Cópia do banco e dos arquivos, cifrada e relida antes de valer; falha vira alerta. Rotina diária, ensaio mensal que restaura em banco separado e compara, limpeza aos 90 dias (D109) | Envio diário para fora pronto e ensaiado (D146); falta a conta |
| 13. Privacidade | Teste confere que e-mail, nome e senha não saem no registro do sistema. Pedidos dos titulares, cópia dos dados e anonimização, com teste que procura sobras no banco inteiro | Os mesmos cuidados nos módulos que ainda vão entrar; refazer a anonimização depois de restaurar um backup, com a lista que o comando dá |

A anonimização é a única limpeza aceita na auditoria e nos documentos emitidos. Quem faz é uma função do banco, só sobre cadastro já anonimizado; a aplicação não tem permissão de mudar essas tabelas (D108).

## Integração, 31/12/2026

- O código contra pedidos forjados mudava a cada pedido e recusava envios legítimos feitos ao mesmo tempo. Agora muda na entrada, junto com a sessão (D126).
- O registro das falhas das telas não leva mensagem, nome, número de cadastro nem endereço completo, e tem formato fechado: o que foge dele é recusado. Um teste confere.
- O nome de usuário recebe a mesma resposta do e-mail quando está errado, bloqueado ou não existe (D127).
- As falhas internas ficam em uma página que só o administrador abre, sem mensagem de erro nem dado pessoal (D129).
- **Acesso total:** direção e administrador (D128). Convém dar a poucas pessoas e ligar a verificação em duas etapas em cada um desses acessos.

## Revisão da Fase 8, 31/12/2026

Feita no ambiente de testes, com dados fictícios. O roteiro foi o OWASP ASVS, nível 2.

| Conferência | Resultado |
| --- | --- |
| Segredos em todo o histórico do repositório (gitleaks, 261 versões) | Nenhum |
| Bibliotecas das telas (570) e do servidor (109) | 0 vulnerabilidades conhecidas |
| OWASP ZAP, 215 endereços do contrato, conta da direção e de professor, cerca de 150 mil pedidos com a sessão ativa | Nenhum alerta médio ou alto. Um baixo, corrigido: parâmetro sem nome virava erro interno |
| 109 envios de verdade das telas, adulterados campo a campo: 19.156 pedidos | Dois erros internos, corrigidos. Na repetição, nenhum erro, demora ou detalhe interno na resposta |
| Código escondido em nome, turma, livro e outros campos das folhas impressas | Nada vira código. O teste antigo procurava um tipo só; agora procura qualquer um |
| Proteções do navegador ligadas no ensaio | Nenhuma tela depende do que elas barram. Código estranho posto de propósito não rodou |
| Senha errada em série durante a varredura | Conta bloqueada e entrada limitada, como deve |

Achados críticos ou altos em aberto: **nenhum**.

**O que esta revisão não cobre**, porque depende da hospedagem: HTTPS e HSTS, disco cifrado, cópia dos backups em outra conta, antivírus instalado, cabeçalhos mandados pelo servidor de verdade, imagem do sistema operacional e aviso fora do sistema. Ficam para a Fase 9, antes de qualquer dado real. Também não substitui um teste de invasão feito por outra pessoa.

## Auditoria, 01/01/2027 (D148)

Feita no ambiente de testes, com dados fictícios. Nove pontos: um alto, sete médios e um baixo. Sete corrigidos e dois resolvidos em parte.

| Conferência | Resultado |
| --- | --- |
| Cada cargo em cada rota, sem entrar, e envios válidos sobre a turma de outro professor | Tudo que não é permitido foi recusado, sem nada gravado |
| 108 envios das telas adulterados campo a campo: 19.110 tentativas | Nenhum erro interno, demora ou detalhe exposto |
| OWASP ZAP, conta da direção e de professor, cerca de 154 mil pedidos | Nenhum alerta |
| Segredos no histórico, 109 bibliotecas do servidor e as das telas | Nenhum segredo e nenhuma vulnerabilidade conhecida |
| Análise do código (Semgrep) | 174 apontamentos revistos, nenhum explorável. Os descartados estão em `seguranca/analisar.sh`, com o motivo |
| Instalação do zero em máquina descartável | Conferência por fora sem falha; ssh por senha desligado depois de entrar com a chave |

**Em aberto, para decidir antes de dados reais:** disco do banco cifrado; separar a senha de manutenção do banco, que a cópia diária usa; histórico de versões na conta das cópias de fora; alertas do GitHub.

**Limites:** o OWASP Dependency-Check não roda no ambiente de desenvolvimento (usada a base OSV), e queda por excesso de acessos não foi testada. Não substitui uma avaliação independente.
