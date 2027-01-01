#!/usr/bin/env bash
# Procura falhas conhecidas no código, sem executar nada dele. Uso: bash seguranca/analisar.sh
# Precisa do semgrep (pip install semgrep==1.190.0). As regras são as públicas, sempre da mesma versão.
set -euo pipefail
cd "$(dirname "$0")/.."
regras=${REGRAS:-$(mktemp -d)}
if [ ! -d "$regras/java" ]; then
  git -C "$regras" init -q
  git -C "$regras" fetch -q --depth 1 https://github.com/semgrep/semgrep-rules 58d30412abfcfc47500ad2c6ffd5915741b18916
  git -C "$regras" checkout -q FETCH_HEAD
fi
# Fora, depois de conferidas uma a uma (D148):
fora=(
  html-in-template-string        # as folhas do gerador: todo texto passa por esc(), e folhas.spec.ts injeta código em todas
  i18next-key-format             # nome de texto, não é segurança
  useless-ternary                # idem
  unsafe-dynamic-method          # a chave vem de lista fixa do próprio código
  gcm-detection                  # só lembra de não repetir o número; Cifra.java sorteia um a cada vez
  unencrypted-socket             # o antivírus responde na mesma máquina
  request-host-used              # o servidor só atende o domínio dele (nginx-padrao.conf)
  unrestricted-request-mapping   # a página de erro atende qualquer método, e não lê nada
  command-injection-process-builder # o programa e as opções são fixos, e sem passar por um terminal
  unquoted-variable-expansion-in-command # opção que some quando vazia, de propósito
)
# O nome completo de uma regra é o caminho dela, com pontos.
regras=$(cd "$regras" && pwd)
excluir=()
for r in "${fora[@]}"; do
  arquivo=$(cd "$regras" && grep -rlE "^ *- id: $r\$" --include='*.yaml' java typescript javascript bash generic | head -1)
  [ -n "$arquivo" ] || { echo "regra desconhecida: $r"; exit 1; }
  excluir+=(--exclude-rule "$(dirname "${regras#/}/$arquivo" | tr / .).$r")
done
semgrep scan --metrics=off --disable-version-check --error -j 2 --exclude '*.spec.ts' --exclude ensaio "${excluir[@]}" \
  --config "$regras/java/lang/security" --config "$regras/java/spring/security" --config "$regras/typescript" \
  --config "$regras/javascript/browser/security" --config "$regras/javascript/lang/security" \
  --config "$regras/bash" --config "$regras/generic/nginx" \
  backend/src/main frontend/src/app servidor
