# CCA Gestão

Sistema de gestão para escola de cursos: alunos, cursos, turmas, matrículas, frequência e relatórios.
Feito em Django, com banco SQLite.

## Rodar no computador

Precisa de Python 3.12 ou mais novo.

```bash
python3 -m venv .venv
source .venv/bin/activate      # no Windows: .venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo     # opcional: dados fictícios e usuários de teste
python manage.py runserver
```

Abra http://localhost:8000. Para começar com o banco vazio, troque `seed_demo` por
`python manage.py createsuperuser`, entre com essa conta e crie a equipe em **Equipe**.

Testes: `python manage.py test`

## Perfis

| Perfil | Acesso |
| --- | --- |
| Gestão | Tudo, incluindo a equipe |
| Secretaria | Tudo, menos a equipe |
| Professor(a) | Só as próprias turmas: chamada e relatórios, sem contatos dos alunos |

## Regras

- Frequência = presenças ÷ (presenças + faltas). Falta justificada não entra na conta.
- O alerta aparece abaixo de 75% (`LIMITE_PADRAO` em `escola/frequencia.py`).
- Menor de 18 anos precisa de responsável com telefone.
- Alunos, turmas e matrículas não são apagados: são inativados ou encerrados, e o histórico fica.

## Hospedar

Variáveis de ambiente:

| Variável | Uso |
| --- | --- |
| `CCA_DEBUG` | `0` em produção |
| `CCA_SECRET_KEY` | Obrigatória: texto longo e aleatório |
| `CCA_HOSTS` | Domínios, separados por vírgula |
| `CCA_DB_PATH` | Caminho do banco, em disco persistente |
| `CCA_PROXY_HTTPS` | `1` se houver um proxy que sempre define `X-Forwarded-Proto` |

```bash
python manage.py migrate
python manage.py collectstatic --noinput
gunicorn config.wsgi
```

O banco guarda dados pessoais, inclusive de menores: use HTTPS e faça cópia de segurança diária.
