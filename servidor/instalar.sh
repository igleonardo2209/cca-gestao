#!/usr/bin/env bash
# Instala ou atualiza o sistema em um Ubuntu 24.04. Pode rodar de novo: só faz o que falta.
# Uso, como root, dentro do pacote aberto: bash servidor/instalar.sh <ambiente> <domínio>
#   ambiente: oficial ou teste
# RECUPERAR=1 pede a chave guardada, para abrir em uma máquina nova as cópias da antiga.
# SEM_CERTIFICADO=1 usa um certificado próprio, que o navegador não aceita. Só para ensaiar.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive LC_ALL=C.UTF-8
parar() { echo "PAROU: $*" >&2; exit 1; }
etapa() { echo; echo "== $*"; }

[ "$(id -u)" = 0 ] || parar 'rode como root.'
amb=${1:-} dominio=${2:-}
case $amb in
  oficial) porta=8081 ;;
  teste) porta=8082 ;;
  *) parar 'o ambiente é "oficial" ou "teste".' ;;
esac
[[ $dominio =~ ^[a-z0-9-]+(\.[a-z0-9-]+)+$ ]] || parar 'diga o domínio, como portalcolaborador.escola.com.br.'
grep -q '^VERSION_ID="24.04"' /etc/os-release || parar 'este instalador é para o Ubuntu 24.04.'
pacote=$(cd "$(dirname "$0")/.." && pwd)
(cd "$pacote" && sha256sum --quiet -c SHA256SUMS) || parar 'o pacote veio com arquivo trocado ou incompleto.'
versao=$(cat "$pacote/VERSAO")
[[ $versao =~ ^[A-Za-z0-9._-]+$ ]] || parar 'versão inválida.'
aqui=$pacote/servidor

etapa 'Programas'
programas=(postgresql-16 openjdk-21-jre-headless nginx clamav-daemon clamav-freshclam certbot
  ufw fail2ban systemd-timesyncd rclone unattended-upgrades python3 curl openssl)
if ! dpkg -s "${programas[@]}" >/dev/null 2>&1; then
  apt-get update -q
  # Nada liga antes de estar configurado e de a proteção de rede subir.
  printf '#!/bin/sh\nexit 101\n' >/usr/sbin/policy-rc.d
  chmod 755 /usr/sbin/policy-rc.d
  trap 'rm -f /usr/sbin/policy-rc.d' EXIT
  apt-get install -qy --no-install-recommends "${programas[@]}" >/dev/null
  rm -f /usr/sbin/policy-rc.d
fi
cat >/etc/apt/apt.conf.d/20auto-upgrades <<'F'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
F
# Correção que exige religar a máquina: às 4h30, depois da cópia das 3h.
cat >/etc/apt/apt.conf.d/52cca <<'F'
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "04:30";
F
timedatectl set-timezone America/Sao_Paulo
# O código das duas etapas só vale com a hora certa.
systemctl enable -q --now systemd-timesyncd

etapa 'Proteção de rede'
ufw default deny incoming >/dev/null
ufw limit 22/tcp >/dev/null
ufw allow 80/tcp >/dev/null
ufw allow 443/tcp >/dev/null
ufw --force enable >/dev/null
cat >/etc/fail2ban/jail.d/cca.conf <<'F'
[sshd]
enabled = true
backend = systemd
bantime = 1h
F
systemctl enable -q fail2ban
systemctl restart fail2ban

# A senha do acesso à máquina só é desligada depois que alguém já entrou com chave: assim ninguém fica
# do lado de fora.
entrou_com_chave() { [ -s /root/.ssh/authorized_keys ] && journalctl -q -u ssh --grep='Accepted publickey for root' -n 1 2>/dev/null | grep -q .; }
so_chave=
if entrou_com_chave; then
  # O nome começa com 01 porque, no ssh, vale o primeiro valor lido.
  printf 'PasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin prohibit-password\n' >/etc/ssh/sshd_config.d/01-cca.conf
  if sshd -t; then
    systemctl reload ssh
    so_chave=1
  else
    rm -f /etc/ssh/sshd_config.d/01-cca.conf
  fi
fi

etapa 'Antivírus'
# O PDF de um livro tem até 100 MB (D119).
python3 - <<'F'
import re
p = '/etc/clamav/clamd.conf'
s = open(p).read()
for k, v in {'TCPSocket': '3310', 'TCPAddr': '127.0.0.1', 'StreamMaxLength': '110M',
             'MaxFileSize': '110M', 'MaxScanSize': '400M'}.items():
    s = re.sub(rf'(?m)^{k} .*\n', '', s).rstrip('\n') + f'\n{k} {v}\n'
open(p, 'w').write(s)
F
systemctl daemon-reload
systemctl enable -q clamav-freshclam clamav-daemon.socket clamav-daemon
systemctl start clamav-freshclam
tem() { compgen -G "/var/lib/clamav/$1.c[lv]d" >/dev/null || [ -e "/var/lib/clamav/$1.inc" ]; }
echo 'Esperando a lista de vírus (na primeira vez leva alguns minutos)…'
for _ in $(seq 180); do
  tem main && tem daily && break
  sleep 5
done
tem main && tem daily || parar 'a lista de vírus não chegou. Veja: journalctl -u clamav-freshclam'
systemctl stop clamav-daemon
systemctl restart clamav-daemon.socket
systemctl start clamav-daemon
antivirus() {
  python3 - <<'F'
import socket
s = socket.create_connection(('127.0.0.1', 3310), 60)
s.sendall(b'zPING\0')
assert s.recv(16).startswith(b'PONG')
F
}
antivirus 2>/dev/null || parar 'o antivírus não responde, e sem ele nenhum anexo entra.'

etapa 'Banco'
cat >/etc/postgresql/16/main/conf.d/cca.conf <<'F'
listen_addresses = 'localhost'
password_encryption = 'scram-sha-256'
shared_buffers = '1GB'
effective_cache_size = '3GB'
# O valor recusado (CPF, e-mail) não vai para o registro do banco.
log_error_verbosity = terse
log_min_error_statement = panic
F
systemctl enable -q postgresql
systemctl restart postgresql
id cca >/dev/null 2>&1 || useradd --system --home-dir /var/lib/cca --shell /usr/sbin/nologin cca
install -d -m 755 /opt/cca "/opt/cca/$amb" "/opt/cca/$amb/versoes"
install -d -m 711 /var/lib/cca
install -d -m 700 -o cca -g cca "/var/lib/cca/$amb" "/var/lib/cca/$amb/arquivos" "/var/lib/cca/$amb/backups"
install -d -m 700 /etc/cca
env=/etc/cca/$amb.env
banco=cca_$amb
na_base() { runuser -u postgres -- psql -v ON_ERROR_STOP=1 -qtA "$@"; }
existe=$(na_base -c "SELECT 1 FROM pg_database WHERE datname = '$banco'")
nova_chave=
if [ ! -f "$env" ]; then
  # Chave nova com banco antigo deixaria os anexos e as cópias fechados para sempre.
  [ -z "$existe" ] || parar "o banco $banco existe, mas $env sumiu. Recupere a chave guardada fora do servidor."
  umask 077
  if [ -n "${RECUPERAR:-}" ]; then
    read -rsp 'Chave guardada (não aparece enquanto você cola): ' chave
    echo
    [ "$(base64 -d <<<"$chave" 2>/dev/null | wc -c)" = 32 ] || parar 'essa não é a chave: faltou ou sobrou algum caractere.'
  else
    chave=$(openssl rand -base64 32)
    nova_chave=1
  fi
  dono=$(openssl rand -hex 24) app=$(openssl rand -hex 24)
  cat >"$env.novo" <<F
PORT=$porta
CCA_BANCO_URL=jdbc:postgresql://localhost:5432/$banco
CCA_BANCO_USUARIO=${banco}_app
CCA_BANCO_SENHA=$app
CCA_MIGRACAO_USUARIO=${banco}_dono
CCA_MIGRACAO_SENHA=$dono
CCA_CHAVE=$chave
CCA_ARQUIVOS=/var/lib/cca/$amb/arquivos
CCA_BACKUPS=/var/lib/cca/$amb/backups
CCA_ANTIVIRUS=127.0.0.1:3310
CCA_PROXY=native
F
  # As senhas entram pela entrada do programa: na linha de comando qualquer um da máquina veria.
  { printf '\\set dono %s_dono\n\\set app %s_app\n\\set banco %s\n\\set ensaio %s_ensaio\n' "$banco" "$banco" "$banco" "$banco"
    printf '\\set senha_dono %s\n\\set senha_app %s\n' "$dono" "$app"
    cat "$aqui/criar-banco.sql"
  } | na_base
  mv "$env.novo" "$env"
  umask 022
fi

etapa 'Sistema'
casa=/opt/cca/$amb
nova=$casa/versoes/$versao
if [ ! -d "$nova" ]; then
  rm -rf "$nova.parte"
  mkdir "$nova.parte"
  cp -r "$pacote/gestao.jar" "$pacote/telas" "$pacote/VERSAO" "$nova.parte/"
  chmod -R u=rwX,go=rX "$nova.parte"
  mv "$nova.parte" "$nova"
fi
install -m 644 "$aqui/cca@.service" /etc/systemd/system/cca@.service
install -m 644 "$aqui/cca-copia@.service" "$aqui/cca-copia@.timer" /etc/systemd/system/
install -m 755 "$aqui/cca" "$aqui/cca-copia" /usr/local/sbin/
systemctl daemon-reload
anterior=
[ ! -L "$casa/atual" ] || anterior=$(basename "$(readlink "$casa/atual")")
if [ -n "$anterior" ] && [ "$anterior" != "$versao" ]; then
  echo "Cópia de segurança antes de trocar a versão $anterior…"
  cca "$amb" fazer-backup || parar 'a cópia falhou. Nada foi trocado.'
fi
systemctl enable -q "cca@$amb"
systemctl enable -q --now "cca-copia@$amb.timer"
if ! cca "$amb" voltar "$versao"; then
  cca "$amb" registros 40 >&2
  [ -n "$anterior" ] && [ "$anterior" != "$versao" ] || parar 'o sistema não ligou.'
  cca "$amb" voltar "$anterior" || parar "a versão $versao não ligou, e a $anterior também não."
  parar "a versão $versao não ligou. A $anterior voltou e está no ar."
fi
# Guarda as cinco últimas, e nunca apaga a que está em uso.
# shellcheck disable=SC2010 # os nomes das versões são nossos, sem espaço
{ ls -1t "$casa/versoes" | grep -vFx -e "$versao" || true; } | tail -n +5 | while read -r v; do rm -rf "${casa:?}/versoes/$v"; done

etapa 'Endereço'
python3 - "$aqui/cabecalhos.json" >/etc/nginx/cca-cabecalhos.conf <<'F'
import json, sys
for k, v in json.load(open(sys.argv[1])).items():
    print(f'add_header {k} "{v}" always;')
print('add_header Strict-Transport-Security "max-age=31536000" always;')
F
mkdir -p /var/www/cca
rm -f /etc/nginx/sites-enabled/default
site=/etc/nginx/sites-available/cca-$amb
certificado=/etc/letsencrypt/live/$dominio
if [ -n "${SEM_CERTIFICADO:-}" ]; then
  certificado=/etc/cca/certificado-$amb
  [ -f "$certificado/privkey.pem" ] || {
    install -d -m 700 "$certificado"
    openssl req -x509 -newkey rsa:2048 -nodes -days 30 -subj "/CN=$dominio" -addext "subjectAltName=DNS:$dominio" \
      -keyout "$certificado/privkey.pem" -out "$certificado/fullchain.pem" 2>/dev/null
  }
fi
# Há servidor sem IPv6, e nele o nginx não liga com estas linhas.
sem_ipv6() { if [ -e /proc/net/if_inet6 ]; then cat; else grep -v 'listen \[::\]'; fi; }
escrever() {
  sed -e "s#@DOMINIO@#$dominio#g" -e "s#@AMBIENTE@#$amb#g" -e "s#@PORTA@#$porta#g" \
    -e "s#@CERTIFICADO@#$certificado#g" "$aqui/nginx.conf" | sem_ipv6 >"$site"
  ln -sfn "$site" "/etc/nginx/sites-enabled/cca-$amb"
}
if [ ! -f "$certificado/fullchain.pem" ]; then
  # Primeiro só a porta 80, para provar que o domínio é nosso.
  printf 'server {\n  listen 80;\n  listen [::]:80;\n  server_name %s;\n  root /var/www/cca;\n}\n' "$dominio" | sem_ipv6 >"$site"
  ln -sfn "$site" "/etc/nginx/sites-enabled/cca-$amb"
  nginx -t -q && systemctl reload-or-restart nginx
  certbot certonly --webroot -w /var/www/cca -d "$dominio" --non-interactive --agree-tos \
    --register-unsafely-without-email --deploy-hook 'systemctl reload nginx' ||
    parar "sem certificado. Confira se $dominio já aponta para este servidor e rode de novo."
fi
escrever
sem_ipv6 <"$aqui/nginx-padrao.conf" >/etc/nginx/sites-available/cca-padrao
ln -sfn /etc/nginx/sites-available/cca-padrao /etc/nginx/sites-enabled/cca-padrao
nginx -t -q
systemctl enable -q nginx
systemctl reload-or-restart nginx
curl -fsS -m 10 ${SEM_CERTIFICADO:+-k} --resolve "$dominio:443:127.0.0.1" "https://$dominio/" | grep -q '<cca-root' ||
  parar 'as telas não abriram pelo endereço.'

echo
echo "PRONTO: versão $versao no ar em https://$dominio"
[ -n "$so_chave" ] || {
  echo
  echo 'FALTA: esta máquina ainda aceita senha no ssh. Entre com uma chave e rode o instalador de novo:'
  echo 'ele desliga a senha sozinho.'
}
if [ -n "$nova_chave" ]; then
  echo
  echo 'IMPORTANTE: guarde a chave abaixo fora deste servidor, no gerenciador de senhas da escola.'
  echo 'Sem ela, nenhuma cópia de segurança abre. Não mande por mensagem nem cole em conversa.'
  sed -n 's/^CCA_CHAVE=/  /p' "$env"
fi
