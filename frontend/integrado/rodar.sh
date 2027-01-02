#!/usr/bin/env bash
# Telas oficiais com o servidor de verdade e um banco descartável (Fase 7).
# Uso, dentro de frontend/: bash integrado/rodar.sh [--iphone] [opções do Playwright]
# --iphone: só os cadastros e, depois, o motor do Safari (precisa de webkit2gtk-driver e xvfb)
set -euo pipefail
cd "$(dirname "$0")/.."
temp=$(mktemp -d)
trap 'kill $(jobs -p) 2>/dev/null || true; wait 2>/dev/null || true; rm -rf "$temp"' EXIT

npx ng build --output-path "$temp/telas"
(cd ../backend && mvn -q test-compile dependency:build-classpath \
  -Dmdep.outputFile="$temp/cp" -Dmdep.includeScope=test)
(cd ../backend && PORT=8090 exec java -cp "target/test-classes:target/classes:$(cat "$temp/cp")" \
  br.com.cca.gestao.apoio.ServidorDeEnsaio) >"$temp/servidor.log" 2>&1 &
openssl req -x509 -newkey rsa:2048 -nodes -days 2 -subj /CN=localhost \
  -keyout "$temp/chave" -out "$temp/cert" 2>/dev/null
cat "$temp/chave" "$temp/cert" >"$temp/pem"
node integrado/site.mjs "$temp/telas/browser" 4400 8090 "$temp/pem" &

for _ in $(seq 90); do
  grep -q 'ENSAIO PRONTO' "$temp/servidor.log" && break
  sleep 1
done
grep -q 'ENSAIO PRONTO' "$temp/servidor.log" || { tail -40 "$temp/servidor.log"; exit 1; }

iphone=
if [ "${1:-}" = --iphone ]; then
  iphone=1
  shift
  set -- aula.spec.ts "$@"
fi
r=0
npx playwright test -c integrado/playwright.config.ts --reporter=line --trace off "$@" || r=$?
[ -z "$iphone" ] || [ $r != 0 ] || BASE=https://127.0.0.1:4401 node integrado/iphone.cjs || r=$?
# Os testes causam estes dois de propósito: uma tela com erro e uma conta bloqueada.
de_proposito='ERRO_NA_TELA tipo=TypeError tela=/dashboard |tipo=CONTA_BLOQUEADA'
if grep -E ' ERROR | WARN ' "$temp/servidor.log" | grep -vE "$de_proposito"; then
  echo 'O servidor registrou erro.'
  r=1
fi
exit $r
