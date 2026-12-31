#!/usr/bin/env bash
# Telas oficiais com o servidor de verdade e um banco descartável (Fase 7).
# Uso, dentro de frontend/: bash integrado/rodar.sh [opções do Playwright]
set -euo pipefail
cd "$(dirname "$0")/.."
temp=$(mktemp -d)
trap 'kill $(jobs -p) 2>/dev/null || true; wait 2>/dev/null || true; rm -rf "$temp"' EXIT

npx ng build --output-path "$temp/telas"
(cd ../backend && mvn -q test-compile dependency:build-classpath \
  -Dmdep.outputFile="$temp/cp" -Dmdep.includeScope=test)
(cd ../backend && PORT=8090 exec java -cp "target/test-classes:target/classes:$(cat "$temp/cp")" \
  br.com.cca.gestao.apoio.ServidorDeEnsaio) >"$temp/servidor.log" 2>&1 &
node integrado/site.mjs "$temp/telas/browser" 4400 8090 &

for _ in $(seq 90); do
  grep -q 'ENSAIO PRONTO' "$temp/servidor.log" && break
  sleep 1
done
grep -q 'ENSAIO PRONTO' "$temp/servidor.log" || { tail -40 "$temp/servidor.log"; exit 1; }

r=0
npx playwright test -c integrado/playwright.config.ts --reporter=line --trace off "$@" || r=$?
if grep -E ' ERROR | WARN ' "$temp/servidor.log"; then
  echo 'O servidor registrou erro.'
  r=1
fi
exit $r
