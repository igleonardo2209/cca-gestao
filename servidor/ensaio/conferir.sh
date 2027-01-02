#!/usr/bin/env bash
# Confere um servidor de ensaio recém-instalado, pelo endereço público dele. Não use no oficial:
# ele cria o primeiro acesso e manda um PDF de teste.
# Uso: bash servidor/ensaio/conferir.sh <endereço de rede> <domínio> <e-mail> <senha provisória>
set -uo pipefail
ip=$1 dominio=$2 email=$3 senha=$4
base=https://$dominio
t=$(mktemp -d)
trap 'rm -rf "$t"' EXIT
falhas=0
c() {
  curl -sk --noproxy '*' --resolve "$dominio:443:$ip" --resolve "$dominio:80:$ip" -m 100 -b "$t/c" -c "$t/c" \
    -H "X-XSRF-TOKEN: $(awk '$6 == "XSRF-TOKEN" {print $7}' "$t/c" 2>/dev/null)" "$@"
}
json() { c -H 'Content-Type: application/json' "$@"; }
codigo() { c -o "$t/corpo" -w '%{http_code}' "$@"; }
ver() {
  if [ "$2" = "$3" ]; then echo "ok     $1"; else
    echo "FALHOU $1: esperava $3, veio $2"
    falhas=$((falhas + 1))
  fi
}
tem() { if grep -qiE "$3" <<<"$2"; then ver "$1" sim sim; else ver "$1" nao sim; fi; }

ver 'http leva para https' "$(c -o /dev/null -w '%{http_code} %{redirect_url}' "http://$dominio/alunos")" "301 $base/alunos"
ver 'atende em HTTP/2' "$(c -o /dev/null -w '%{http_version}' "$base/")" 2
cabecalhos=$(c -D - -o /dev/null "$base/alunos")
for h in 'strict-transport-security: max-age=31536000' "content-security-policy: default-src 'none'" \
  'x-frame-options: DENY' 'x-content-type-options: nosniff' 'referrer-policy: no-referrer' 'cache-control: no-cache'; do
  tem "tela com $h" "$cabecalhos" "^$h"
done
js=$(c "$base/" | grep -oE 'main-[A-Z0-9]+\.js' | head -1)
tem 'arquivo com nome da versão fica guardado' "$(c -D - -o /dev/null "$base/$js")" 'cache-control: public.*immutable'
tem 'arquivo vai compactado' "$(c -H 'Accept-Encoding: gzip' -D - -o /dev/null "$base/$js")" 'content-encoding: gzip'
ver 'arquivo que não existe' "$(codigo "$base/main-AAAAAAAA.js")" 404
tem 'situação do servidor não aparece fora' "$(c "$base/actuator/health")" '<cca-root'
ver 'TLS 1.1 é recusado' "$(c --tls-max 1.1 -o /dev/null -w '%{http_code}' "$base/")" 000
# Quantos registros a lista tem, venha ela solta ou dentro de um objeto.
quantos() { python3 -c 'import json,sys
d=json.load(sys.stdin)
print(len(d if isinstance(d, list) else next(v for v in d.values() if isinstance(v, list))))'; }
for p in 8081 8082 3310 5432; do
  timeout 2 bash -c "</dev/tcp/$ip/$p" 2>/dev/null && r=aberta || r=fechada
  ver "porta $p" "$r" fechada
done

ver 'endereço que não é nosso não recebe resposta (80)' "$(curl -s --noproxy '*' -m 10 -o /dev/null -w '%{http_code}' -H 'Host: outro.exemplo' "http://$ip/")" 000
ver 'endereço que não é nosso não recebe resposta (443)' "$(curl -sk --noproxy '*' -m 10 -o /dev/null -w '%{http_code}' "https://$ip/")" 000
head -c 20000 /dev/zero | tr '\0' a >"$t/longo"
ver 'entrada grande demais é recusada na porta' "$(json -o /dev/null -w '%{http_code}' --data-binary "@$t/longo" "$base/api/sessao")" 413
head -c 13000000 /dev/zero >"$t/treze"
ver 'envio comum acima do limite é recusado na porta' "$(c -o /dev/null -w '%{http_code}' -F "arquivo=@$t/treze" "$base/api/arquivos")" 413

ver 'sem entrar não lê nada' "$(codigo "$base/api/alunos")" 401
c -o /dev/null "$base/api/sessao"
ver 'pedido forjado' "$(curl -sk --noproxy '*' --resolve "$dominio:443:$ip" -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -d '{}' "$base/api/sessao")" 403
ver 'entrar' "$(json -D "$t/h" -o "$t/corpo" -w '%{http_code}' -d "{\"email\":\"$email\",\"senha\":\"$senha\"}" "$base/api/sessao")" 200
tem 'cookie da sessão protegido' "$(grep -i '^set-cookie' "$t/h" | grep -vi xsrf)" 'secure.*httponly|httponly.*secure'
ver 'trocar a senha provisória' "$(json -X PUT -o "$t/corpo" -w '%{http_code}' -d "{\"atual\":\"$senha\",\"nova\":\"uma-senha-de-ensaio-42\"}" "$base/api/conta/senha")" 204
ver 'sessão aberta' "$(codigo "$base/api/sessao")" 200
ver 'nenhum aluno' "$(c "$base/api/alunos" | quantos)" 0
ver 'nenhuma turma' "$(c "$base/api/turmas" | quantos)" 0
c "$base/api/livros" >"$t/livros"
livro=$(python3 -c 'import json,sys
d=json.load(open(sys.argv[1]))
print((d if isinstance(d, list) else next(v for v in d.values() if isinstance(v, list)))[0]["id"])' "$t/livros")
echo "       livros prontos: $(quantos <"$t/livros")"

# O canal de avisos precisa chegar na hora, sem o nginx segurar.
timeout 5 curl -skN --noproxy '*' --resolve "$dominio:443:$ip" -b "$t/c" -D "$t/h" -o "$t/vivo" "$base/api/notificacoes/ao-vivo"
tem 'canal de avisos abre' "$(cat "$t/h")" 'text/event-stream'
ver 'canal de avisos fala na hora' "$([ -s "$t/vivo" ] && echo sim || echo nao)" sim

python3 - "$t" <<'F'
import os, sys
def pdf(nome, recheio):
    o, pos = b'%PDF-1.4\n', []
    for n, corpo in enumerate([b'<</Type/Catalog/Pages 2 0 R>>', b'<</Type/Pages/Kids[3 0 R]/Count 1>>',
            b'<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]/Contents 4 0 R>>',
            b'<</Length %d>>stream\n' % len(recheio) + recheio + b'\nendstream'], 1):
        pos.append(len(o)); o += b'%d 0 obj' % n + corpo + b'endobj\n'
    x = len(o)
    o += b'xref\n0 5\n0000000000 65535 f \n' + b''.join(b'%010d 00000 n \n' % p for p in pos)
    o += b'trailer<</Size 5/Root 1 0 R>>\nstartxref\n%d\n%%%%EOF' % x
    open(f'{sys.argv[1]}/{nome}', 'wb').write(o)
pdf('grande.pdf', b'%' + os.urandom(49 * 2**20).hex().encode())
# O arquivo de teste dos antivírus, montado em pedaços para este código não ser acusado.
pdf('virus.pdf', b'X5O!P%@AP[4\\PZX54(P^)7CC)7}$' + b'EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*')
pdf('demais.pdf', b'%' + b'a' * (102 * 2**20))
F
ver 'PDF com vírus é recusado' "$(codigo -X PUT -F "arquivo=@$t/virus.pdf;type=application/pdf" "$base/api/livros/$livro/pdf") $(grep -o arquivo_perigoso "$t/corpo")" '400 arquivo_perigoso'

ver 'PDF de 98 MB entra' "$(codigo -X PUT -F "arquivo=@$t/grande.pdf;type=application/pdf" "$base/api/livros/$livro/pdf")" 200
ver 'PDF volta inteiro' "$(c "$base/api/livros/$livro/pdf" | sha256sum)" "$(sha256sum <"$t/grande.pdf")"
ver 'acima do limite é recusado' "$(codigo -X PUT -F "arquivo=@$t/demais.pdf;type=application/pdf" "$base/api/livros/$livro/pdf")" 413
ver 'cópia de segurança pela tela' "$(codigo -X POST "$base/api/backups")" 200

for _ in $(seq 12); do
  r=$(json -H 'X-Forwarded-For: 9.9.9.9' -o /dev/null -w '%{http_code}' -d '{"email":"ninguem@ensaio.local","senha":"errada"}' "$base/api/sessao")
done
ver 'muitas senhas erradas' "$r" 429
echo
[ $falhas = 0 ] && echo 'TUDO CERTO' || echo "$falhas FALHA(S)"
exit $((falhas > 0))
