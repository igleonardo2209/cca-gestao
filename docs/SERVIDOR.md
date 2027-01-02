# Servidor oficial

Como instalar, atualizar e recuperar o sistema oficial. Decisões em D146. Nada daqui foi feito ainda em servidor contratado: tudo foi ensaiado em máquinas descartáveis com o mesmo Ubuntu.

## Contratar

| O quê | Escolha |
| --- | --- |
| Plano | VPS com 2 processadores, 8 GB de memória e 100 GB de disco |
| Sistema | Ubuntu 24.04 LTS, sem painel e sem aplicativo junto |
| Lugar | Brasil |
| Conta | No nome da escola, com verificação em duas etapas |

Senha do servidor, chave do sistema e códigos ficam no gerenciador de senhas da escola. Nunca no repositório, em mensagem ou em conversa.

## Endereço

Na Cloudflare, em DNS, criar um registro `A` com o nome `portalcolaborador` e o endereço do servidor, com a nuvem **cinza** (somente DNS). Com a laranja, a Cloudflare limita o envio dos PDFs e o sistema deixa de ver o endereço de rede de cada pessoa.

## Instalar

O pacote é feito com `bash servidor/empacotar.sh <pasta>`: junta o servidor, as telas oficiais e a lista que prova que nada foi trocado. No servidor, como root, com o pacote aberto:

```bash
bash servidor/instalar.sh oficial portalcolaborador.ccaidiomas.com.br
```

No fim aparece a chave do sistema. **Guardar na hora, fora do servidor.** Sem ela nenhuma cópia abre.

O primeiro acesso:

```bash
cca oficial criar-direcao --nome="Nome da pessoa" --email=pessoa@escola.com
```

O ambiente de teste é igual, com `teste` e outro endereço. Banco, arquivos, chave e senhas são separados.

## O que fica instalado

| Parte | Como fica |
| --- | --- |
| Entrada | nginx com HTTPS, HTTP/2 e as proteções de `frontend/integrado/cabecalhos.json`. Só as portas 80, 443 e 22 abrem |
| Sistema | Serviço `cca@oficial`, em usuário próprio, só grava nas próprias pastas e religa sozinho |
| Banco | PostgreSQL 16, alcançado só de dentro da máquina |
| Antivírus | ClamAV, com a lista atualizada sozinha. Sem ele nenhum anexo entra |
| Atualizações do Ubuntu | Sozinhas. Se precisar religar, às 4h30 |
| Cópias | Às 3h no servidor e às 5h para fora |

| Pasta | O que tem |
| --- | --- |
| `/opt/cca/oficial` | As cinco últimas versões; `atual` aponta para a que está no ar |
| `/var/lib/cca/oficial` | Anexos e cópias, cifrados |
| `/etc/cca/oficial.env` | Senhas e chave. Só o root lê |

## Dia a dia

`cca` sem nada mostra todos os comandos. Os mais usados:

```bash
cca oficial situacao
```

```bash
cca oficial registros
```

## Atualizar

O mesmo `instalar.sh`, do pacote novo. Ele faz uma cópia antes, troca a versão e confere. Se a nova não ligar, a anterior volta sozinha. Para voltar depois:

```bash
cca oficial voltar <versão>
```

Mudança de banco precisa continuar servindo à versão anterior; senão essa volta não funciona.

## Cópias fora do servidor

Precisa de dois arquivos, só do root: `/etc/cca/copia.conf` (a conta, no formato do rclone) e `/etc/cca/copia-oficial.env`:

```
CCA_DESTINO=fora:nome-do-deposito/oficial
CCA_VIGIA=endereço que recebe o aviso de que deu certo (opcional)
```

A cópia sai do servidor já cifrada. Se não houver cópia das últimas 26 horas, o envio falha de propósito. O vigia é um serviço de fora: se o aviso do dia não chega, ele escreve para o responsável técnico, mesmo com o servidor desligado.

## Recuperar

**Um erro grande no sistema no ar:** `cca oficial recuperar`. Abre a última cópia ao lado, pede confirmação e troca. O que estava no ar continua guardado.

**O servidor se perdeu:** em uma máquina nova, com a chave guardada:

```bash
RECUPERAR=1 bash servidor/instalar.sh oficial portalcolaborador.ccaidiomas.com.br
```

Depois repor os dois arquivos das cópias e rodar:

```bash
cca oficial buscar-fora
```

```bash
cca oficial recuperar
```

Por último, apontar o endereço na Cloudflare para a máquina nova e refazer as anonimizações que o comando listar.

## Ensaiar

`servidor/ensaio/conferir.sh` confere um servidor recém-instalado pelo lado de fora: HTTPS, portas, proteções, entrada, antivírus, PDF grande, canal de avisos, cópia e bloqueio de tentativas. Nunca rodar no oficial: ele cria dados.

## Falta

- Contratar, instalar e conferir no servidor de verdade: certificado, lista de vírus completa e IPv6 não puderam ser ensaiados.
- Conta para as cópias de fora e o vigia.
- Disco cifrado: anexos e cópias já são; o banco no disco do servidor, não. Decidir antes de qualquer dado real.
- Entrar no servidor só com chave, sem senha. Cadastre a chave no painel da hospedagem, entre com ela uma vez e rode o instalador de novo: ele desliga a senha. Enquanto isso não acontece, ele termina com um aviso FALTA.
- Entrar com a conta Google (D143).
- Ligar o botão do site (D81) e preencher o plano de incidentes.
