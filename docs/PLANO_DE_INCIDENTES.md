# Plano de resposta a incidentes

Incidente é qualquer acesso, perda, alteração ou divulgação indevida de dados, ou suspeita disso. Os trechos com **[definir]** precisam estar preenchidos antes da publicação.

## Responsáveis

| Papel | Quem | Contato |
| --- | --- | --- |
| Responsável técnico: investiga e contém | **[definir]** | **[definir]** |
| Direção: decide e comunica | **[definir]** | **[definir]** |
| Encarregado de dados (LGPD) | **[definir]** | **[definir]** |

## Gravidade

| Nível | Exemplo | Começar em |
| --- | --- | --- |
| Crítica | Dados de alunos expostos, conta da direção invadida, banco perdido | Imediatamente |
| Alta | Conta de funcionário invadida, falha explorável | 4 horas |
| Média | Tentativas repetidas sem sucesso, backup falhou | 1 dia útil |
| Baixa | Erro isolado sem dado envolvido | 5 dias úteis |

## Passos

1. **Identificar.** Anotar hora, quem percebeu e o que foi visto. Abrir o registro do incidente. Não apagar nada.
2. **Conter.** Encerrar sessões, bloquear a conta, trocar chaves e senhas afetadas, tirar o sistema do ar se houver dado exposto. Antes de reiniciar ou restaurar, guardar cópia dos registros e do banco.
3. **Investigar.** Pela auditoria e pelos acessos: por onde entrou, desde quando, quais dados e quantas pessoas, em especial menores.
4. **Corrigir.** Fechar a causa, testar e só então voltar. Se restaurar backup, usar um anterior ao incidente, conferir o hash e seguir `backend/README.md`, na parte de backups.
5. **Comunicar.** Havendo risco ou dano relevante aos titulares, avisar a ANPD e as pessoas afetadas (no caso de menores, os responsáveis) em **3 dias úteis** desde o conhecimento, conforme a Resolução CD/ANPD nº 15/2024. A direção decide com o encarregado e orientação jurídica.
6. **Aprender.** Em até 10 dias, escrever causa, linha do tempo e o que muda. Guardar o registro por 5 anos, no mínimo.

## Primeiras ações por caso

| Caso | Primeira ação |
| --- | --- |
| Conta invadida | Encerrar sessões, desativar o acesso, conferir a auditoria da conta |
| Chave ou senha vazada | Trocar já, mesmo sem sinal de uso; depois investigar |
| Celular ou computador perdido | Encerrar as sessões da pessoa e trocar a senha |
| Arquivo malicioso | Isolar o arquivo, ver quem baixou, avisar essas pessoas |
| Dados enviados à pessoa errada | Pedir exclusão por escrito, registrar, avaliar o passo 5 |
| Banco perdido ou sequestrado | Isolar o servidor e restaurar em ambiente novo |

## Ensaio

Antes da primeira publicação e a cada 6 meses: simular uma conta invadida e uma restauração, e registrar data, tempo gasto e falhas.
