# Servidor do CCA Gestão

Java 21, Spring Boot e PostgreSQL 16 ou mais novo. Todos os módulos estão prontos.
O link da equipe ainda usa dados simulados. Para ver as telas oficiais com este servidor, rode `bash integrado/rodar.sh` em `frontend/` (D124).

## Testar

Não precisa instalar banco: os testes baixam e ligam um PostgreSQL próprio. Só os de backup precisam do `pg_dump` 16 ou mais novo (`postgresql-client`).

```bash
mvn test
```

Bibliotecas com vulnerabilidade conhecida:

```bash
python3 scripts/verificar-bibliotecas.py
```

Mudou uma rota ou um campo? Gere de novo o contrato em `docs/api/openapi.json`:

```bash
CONTRATO=gravar mvn test -Dtest=ContratoTest
```

## Rodar

1. Crie o banco com `scripts/criar-banco.sql`, trocando as duas senhas.
2. Defina as variáveis. Nenhuma tem valor padrão, e nenhuma pode ir para o repositório.

| Variável | O que é |
| --- | --- |
| `CCA_BANCO_URL` | `jdbc:postgresql://localhost:5432/cca` |
| `CCA_BANCO_USUARIO`, `CCA_BANCO_SENHA` | `cca_app`: lê e grava, mas não muda a estrutura nem o histórico |
| `CCA_MIGRACAO_USUARIO`, `CCA_MIGRACAO_SENHA` | `cca_dono`: só atualiza a estrutura |
| `CCA_CHAVE` | 32 bytes em base64 (`openssl rand -base64 32`). **Guarde fora do servidor:** sem ela, as duas etapas de todos param de funcionar e os anexos e fotos não abrem mais |
| `CCA_ARQUIVOS` | Pasta dos anexos, das fotos e dos PDFs dos livros, fora do que é publicado. Fica cifrada com a `CCA_CHAVE` e entra no backup junto com o banco |
| `CCA_BACKUPS` | Pasta das cópias de segurança, fora da `CCA_ARQUIVOS`. As cópias só abrem com a `CCA_CHAVE` |
| `CCA_POSTGRES_PROGRAMAS` | Opcional: pasta do `pg_dump`, se ele não estiver no caminho do sistema. Precisa ser da versão do banco ou mais nova |
| `CCA_ANTIVIRUS` | ClamAV, em `maquina:porta` (`localhost:3310`). `desligado` só para desenvolver. Precisa aceitar arquivos de 100 MB. Fora do ar, nenhum anexo entra |
| `CCA_COOKIE_SEGURO` | `false` só para desenvolver sem HTTPS em navegador que recuse cookie seguro em `localhost` |
| `CCA_PROXY` | `native` só quando houver um proxy próprio na frente; senão o endereço de rede poderia ser forjado |

3. Crie o primeiro acesso. A senha provisória aparece uma vez, no terminal:

```bash
LC_ALL=C.UTF-8 java -jar target/gestao-*.jar criar-direcao --nome="Nome da pessoa" --email=pessoa@escola.com
```

4. Ligue:

```bash
java -jar target/gestao-*.jar
```

**Direção trancada do lado de fora?** Este comando desbloqueia, reativa, desliga as duas etapas e dá uma senha provisória:

```bash
java -jar target/gestao-*.jar liberar-direcao --email=pessoa@escola.com
```

No servidor oficial, tudo isto é feito por `servidor/instalar.sh` e pelo comando `cca` (`docs/SERVIDOR.md`).

## Backups

Fazer uma cópia agora:

```bash
java -jar target/gestao-*.jar fazer-backup
```

Provar que a última cópia volta. Restaura no banco `cca_ensaio`, compara e apaga:

```bash
java -jar target/gestao-*.jar ensaiar-backup
```

**Restaurar.** O sistema em uso não é tocado. Crie um banco vazio com dono `cca_dono` e abra a cópia nele e em uma pasta vazia. Sem `--backup=` usa a mais nova da pasta:

```bash
java -jar target/gestao-*.jar abrir-backup --banco=cca_restaurado --pasta=/caminho/novo --backup=cca-AAAAMMDD-HHMMSS-xxxx.bkp
```

Confira com a direção, dê `GRANT CONNECT` no banco novo ao `cca_app`, aponte `CCA_BANCO_URL` e `CCA_ARQUIVOS` para os novos e reinicie. Crie também o banco de ensaio dele (`cca_restaurado_ensaio`). Refaça as anonimizações que o comando listar.

**O servidor se perdeu?** Em uma máquina nova: a mesma `CCA_CHAVE`, a pasta das cópias em `CCA_BACKUPS`, os bancos de `scripts/criar-banco.sql`, e o comando acima.

## Rota nova

Toda rota declara `@Exige("permissao")`, `@Autenticado` ou `@Publico`. Sem isso ela é recusada e um teste falha.
Toda entidade é `Auditavel` ou `@ForaDaAuditoria("motivo")`. Campo sensível leva `@Sigiloso` ou `@Mascarado`.
