#!/usr/bin/env bash
# Junta o servidor e as telas oficiais em um pacote para o instalar.sh.
# Uso: bash servidor/empacotar.sh <pasta de saída>
set -euo pipefail
saida=$(mkdir -p "${1:?Diga a pasta de saída}" && cd "$1" && pwd)
cd "$(dirname "$0")/.."
[ -z "$(git status --porcelain)" ] || [ -n "${RASCUNHO:-}" ] || { echo 'Há mudança sem salvar no Git.' >&2; exit 1; }
versao=$(git log -1 --format=%cd --date=format:%Y%m%d)-$(git rev-parse --short=7 HEAD)${RASCUNHO:+-$RASCUNHO}
t=$(mktemp -d)
trap 'rm -rf "$t"' EXIT
p=$t/cca-$versao
mkdir "$p"
(cd backend && mvn -q -DskipTests package) &
java=$!
(cd frontend && npx ng build --output-path "$t/telas" >"$t/telas.log" 2>&1) || { cat "$t/telas.log"; exit 1; }
wait $java
cp backend/target/gestao-*.jar "$p/gestao.jar"
cp -r "$t/telas/browser" "$p/telas"
cp -r servidor "$p/servidor"
rm -rf "$p/servidor/ensaio"
cp frontend/integrado/cabecalhos.json "$p/servidor/"
echo "$versao" >"$p/VERSAO"
# shellcheck disable=SC2094 # a lista não entra nela mesma
(cd "$p" && find . -type f ! -name SHA256SUMS -print0 | sort -z | xargs -0 sha256sum >SHA256SUMS)
tar -C "$t" --owner=0 --group=0 -czf "$saida/cca-$versao.tar.gz" "cca-$versao"
(cd "$saida" && sha256sum "cca-$versao.tar.gz" | tee "cca-$versao.tar.gz.sha256")
