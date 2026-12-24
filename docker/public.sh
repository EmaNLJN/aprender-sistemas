#!/bin/sh
# The only documented way to operate the public mode (ADR 0004). It reads the env file without sourcing it, never
# removes volumes and never prints a secret.
set -eu

usage='uso: sh docker/public.sh config|up|deploy|down|status|backup|grants|retry-certificate|probe-destination|artisan <comando>|logs [servicio]|restore-record <completa|pitr> <bytes> <segundos> <ok|fallo>'

required='TALLER_DOMAIN ACME_CONTACT ACME_ACCEPT_TOS BACKUP_AGE_RECIPIENTS BACKUP_S3_ENDPOINT BACKUP_S3_REGION
  BACKUP_S3_BUCKET BACKUP_S3_ACCESS_KEY_ID BACKUP_S3_SECRET_ACCESS_KEY'

secret_names='APP_KEY MYSQL_ROOT_PASSWORD APP_DB_PASSWORD RUNS_DB_PASSWORD MAIL_DB_PASSWORD
  MIGRATE_DB_PASSWORD BACKUP_DB_PASSWORD AUDIT_DB_PASSWORD LOG_HMAC_KEY EXECUTOR_TOKEN MAIL_USERNAME MAIL_PASSWORD
  BACKUP_S3_ACCESS_KEY_ID BACKUP_S3_SECRET_ACCESS_KEY BACKUP_HEARTBEAT_URL BACKUP_HEARTBEAT_FAIL_URL'

refuse() {
  echo "public.sh: $1" >&2
  exit 64
}

refuse_usage() {
  echo "$usage" >&2
  exit 64
}

# Reads one variable as Compose does: the last definition wins, quotes delimit the value and " #" starts a comment.
env_value() {
  [ -f "$env_file" ] || return 0
  tr -d '\r' < "$env_file" |
    sed -n "s/^[[:space:]]*\(export[[:space:]]\{1,\}\)\{0,1\}$1[[:space:]]*=[[:space:]]*//p" |
    tail -n 1 |
    sed -e 's/^"\([^"]*\)".*$/\1/' -e t -e "s/^'\([^']*\)'.*\$/\1/" -e t \
      -e 's/[[:space:]]#.*$//' -e 's/[[:space:]]*$//'
}

# require <name> <extended regex> <message>
require() {
  value=$(env_value "$1")
  [ -n "$value" ] || refuse "falta $1 en $env_file"
  printf '%s\n' "$value" | grep -Eq "$2" || refuse "$3"
}

# optional <name> <extended regex> <message>
optional() {
  [ -z "$(env_value "$1")" ] || require "$@"
}

validate() {
  [ -f "$env_file" ] || refuse "no existe el archivo de variables $env_file"
  require TALLER_DOMAIN '^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$' \
    'TALLER_DOMAIN tiene que ser un nombre en minúsculas, sin esquema ni puerto'
  # The same pattern as docker/nginx/public/validate.sh: the value is written into the Nginx configuration.
  require ACME_CONTACT '^[^][@[:space:];{}"'\''$\]+@[^][@[:space:];{}"'\''$\]+$' 'ACME_CONTACT tiene que ser un email'
  require ACME_ACCEPT_TOS '^yes$' 'falta ACME_ACCEPT_TOS=yes: aceptar los términos de la autoridad es explícito'
  require BACKUP_AGE_RECIPIENTS '^age1[0-9a-z]+(,age1[0-9a-z]+)*$' \
    'BACKUP_AGE_RECIPIENTS lleva claves públicas age1… separadas por comas, sin espacios'
  for name in BACKUP_S3_ENDPOINT BACKUP_S3_REGION BACKUP_S3_BUCKET BACKUP_S3_ACCESS_KEY_ID \
    BACKUP_S3_SECRET_ACCESS_KEY; do
    require "$name" '.' "falta $name en $env_file"
  done
  # Without this, a wrong value only shows as a container that restarts forever.
  optional BACKUP_TIME '^([01][0-9]|2[0-3]):[0-5][0-9]$' 'BACKUP_TIME tiene que ser HH:MM en UTC, por ejemplo 06:00'
  optional BACKUP_SPOOL_MAX_MIB '^[0-9]+$' 'BACKUP_SPOOL_MAX_MIB tiene que ser un número de MiB'
  optional HSTS_MAX_AGE '^[0-9]+$' 'HSTS_MAX_AGE tiene que ser un número de segundos'
  optional ACME_CHALLENGE '^(http-01|tls-alpn-01)$' 'ACME_CHALLENGE tiene que ser http-01 o tls-alpn-01'
  optional ACME_DIRECTORY_URL "^https://[^[:space:];{}\"'\$\\]+\$" 'ACME_DIRECTORY_URL tiene que ser una dirección https://'
}

names_in_env_file() {
  [ -f "$env_file" ] || return 0
  sed -n 's/^[[:space:]]*\(export[[:space:]]\{1,\}\)\{0,1\}\([A-Z][A-Z0-9_]*\)[[:space:]]*=.*/\2/p' "$env_file"
}

names_in_compose_files() {
  cat compose.yaml docker/compose.yaml docker/compose.public.yaml | grep -oE '\$\{[A-Z][A-Z0-9_]*' | cut -c 3- | sort -u
}

# Compose lets a variable of the terminal override the env file: here the env file is the only source.
export_compose_environment() {
  # shellcheck disable=SC2046,SC2086 # lists of names
  unset $required $secret_names $(names_in_env_file) $(names_in_compose_files)
  # Empty, not unset: the env file could define it and start the development services in public.
  export COMPOSE_PROFILES=
  domain=$(env_value TALLER_DOMAIN)
  export COMPOSE_PROJECT_NAME=taller-publico
  export COMPOSE_FILE=compose.yaml:docker/compose.public.yaml
  export COMPOSE_PATH_SEPARATOR=:
  export COMPOSE_ENV_FILES="$env_file"
  export TALLER_APP_URL="https://$domain"
  export TALLER_SESSION_COOKIE=__Host-taller-session
  export TALLER_SESSION_SECURE=true
  export TALLER_DEVICE_COOKIE=__Host-taller-device
  export TALLER_DEVICE_SECURE=true
}

backup_run() {
  docker compose run --rm --no-deps -T --entrypoint backup.sh backup "$@"
}

# The first call validates with the real values. The second prints the model: the terminal wins over the env
# file, so every secret reaches it already masked.
cmd_config() {
  docker compose config --quiet
  (
    for name in $secret_names; do
      export "$name=[oculto]"
    done
    docker compose config
  )
}

# The password stays in the environment of the container: never in a command line.
count_tables='MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -Nse "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = \"taller\""'

# --no-recreate: the dump has to happen before this deploy changes anything, the MySQL container included.
pre_deploy_backup() {
  docker compose up -d --wait --no-recreate mysql
  tables=$(docker compose exec -T mysql sh -c "$count_tables") || tables=''
  case "$tables" in
    '' | *[!0-9]*)
      echo 'public.sh: no se pudo saber si hay una base que respaldar; no se despliega' >&2
      exit 1
      ;;
    0)
      echo 'Sin respaldo previo: la base todavía no tiene tablas, así que no había nada que respaldar.'
      ;;
    *)
      echo 'Respaldo previo al despliegue.'
      backup_run once --reason pre-deploy || {
        status=$?
        echo "public.sh: el respaldo previo falló (código $status); no se migra" >&2
        exit "$status"
      }
      ;;
  esac
}

finish_deploy() {
  status=$?
  backup_run deploy-end ||
    echo 'public.sh: no se pudo quitar la marca de despliegue; vence sola en 30 minutos' >&2
  exit "$status"
}

cmd_deploy() {
  trap finish_deploy EXIT
  trap 'exit 130' HUP INT TERM
  backup_run deploy-begin
  pre_deploy_backup
  sh "$deploy_script"
  docker compose up -d --wait --no-deps backup
}

# UTC fields to Unix time. In awk because GNU, BSD and BusyBox date parse dates in different ways.
epoch() {
  awk -v y="$1" -v m="$2" -v d="$3" -v h="$4" -v mi="$5" -v s="$6" 'BEGIN {
    y += 0; m += 0
    if (m <= 2) { y -= 1; m += 12 }
    days = 365 * y + int(y / 4) - int(y / 100) + int(y / 400) + int((153 * (m - 3) + 2) / 5) + d - 719469
    printf "%.0f\n", days * 86400 + h * 3600 + mi * 60 + s
  }'
}

# "2026-10-06T03:00:12Z" or "2026-10-06"
epoch_of_iso() {
  # shellcheck disable=SC2046 # one word per field
  set -- $(printf '%s' "$1" | tr 'TZ:-' '    ')
  epoch "$1" "$2" "$3" "${4:-0}" "${5:-0}" "${6:-0}"
}

month_number() {
  number=0
  for month in Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec; do
    number=$((number + 1))
    [ "$month" != "$1" ] || { printf '%02d\n' "$number" && return 0; }
  done
  return 1
}

needs_attention() {
  attention=1
}

cannot_query() {
  echo "$1: no se pudo consultar."
  unreachable=1
}

# Nginx is up without a certificate until the authority issues the first one. After a rejected order the ACME
# module waits up to a day, and only a restart asks again.
explain_no_certificate() {
  if docker compose exec -T taller wget -q -O /dev/null http://127.0.0.1:8081/healthz 2> /dev/null; then
    echo "Certificado: todavía no hay. Comprobá que el DNS de $domain apunte a esta conexión y corré: sh docker/public.sh retry-certificate"
    needs_attention
    certificate_missing=1
  else
    cannot_query 'Certificado'
  fi
}

print_certificate() {
  certificate=$(openssl s_client -connect 127.0.0.1:443 -servername "$domain" < /dev/null 2> /dev/null |
    openssl x509 -noout -enddate -issuer 2> /dev/null) || certificate=''
  not_after=$(printf '%s\n' "$certificate" | sed -n 's/^notAfter=//p')
  # shellcheck disable=SC2086 # "Dec  1 12:00:00 2026 GMT"
  set -- $not_after
  if [ $# -lt 4 ] || ! month=$(month_number "$1"); then
    explain_no_certificate
    return 0
  fi
  day=$(printf '%02d' "$2")
  year=$4
  hour=${3%%:*}
  second=${3##*:}
  minute=${3#*:}
  minute=${minute%:*}
  days=$((($(epoch "$year" "$month" "$day" "$hour" "$minute" "$second") - now) / 86400))
  [ "$days" -ge 15 ] || needs_attention
  issuer=$(printf '%s\n' "$certificate" | sed -n -e 's/^issuer=.*O *= *"\([^"]*\)".*/\1/p' -e t \
    -e 's/^issuer=.*O *= *\([^,]*\).*/\1/p')
  challenge=$(env_value ACME_CHALLENGE)
  echo "Certificado: vence el $year-$month-$day ($days días). Emisor: ${issuer:-desconocido}. Desafío: ${challenge:-http-01}."
}

print_hsts() {
  if ! response=$(curl -sk --max-time 10 --noproxy '*' --resolve "$domain:443:127.0.0.1" -I "https://$domain/healthz"); then
    cannot_query 'HSTS'
    return 0
  fi
  max_age=$(printf '%s\n' "$response" | tr -d '\r' |
    sed -n 's/^[Ss]trict-[Tt]ransport-[Ss]ecurity: *max-age=\([0-9]*\).*/\1/p' | tail -n 1)
  case "$max_age" in
    '')
      echo 'HSTS: la respuesta no trae la cabecera.'
      needs_attention
      return 0
      ;;
    300) step='escalón 1 de 4' ;;
    86400) step='escalón 2 de 4' ;;
    604800) step='escalón 3 de 4' ;;
    31536000) step='escalón 4 de 4' ;;
    *) step='fuera de la rampa' ;;
  esac
  echo "HSTS: max-age=$max_age ($step)."
}

json_string() {
  printf '%s\n' "$2" | sed -n "s/.*\"$1\"[[:space:]]*:[[:space:]]*\"\([^\"]*\)\".*/\1/p"
}

json_number() {
  printf '%s\n' "$2" | sed -n "s/.*\"$1\"[[:space:]]*:[[:space:]]*\([0-9][0-9]*\).*/\1/p"
}

# backup.sh status prints one line per datum: "success <last-success.json>", "failure <last-failure.json>" and
# "restore <last line of restore-checks.log>", each only when it exists.
status_line() {
  printf '%s\n' "$backup_status" | sed -n "s/^$1 //p" | tail -n 1
}

print_last_backup() {
  success=$(status_line success)
  at=$(json_string at "$success")
  if [ -z "$at" ]; then
    echo 'Último respaldo: ninguno.'
    needs_attention
    return 0
  fi
  age=$((now - $(epoch_of_iso "$at")))
  [ "$age" -le $((36 * 3600)) ] || needs_attention
  bytes=$(json_number bytes "$success")
  seconds=$(json_number seconds "$success")
  case "$(json_string reason "$success")" in
    nightly) reason=nocturno ;;
    pre-deploy) reason='previo al despliegue' ;;
    *) reason=manual ;;
  esac
  mib=$(((${bytes:-0} + 524288) / 1048576))
  echo "Último respaldo: hace $((age / 3600)) h ($at, $mib MiB, ${seconds:-0} s, $reason)."
}

print_last_restore() {
  # shellcheck disable=SC2046 # date, part, bytes, seconds and result
  set -- $(status_line restore)
  if [ $# -lt 5 ]; then
    echo 'Última restauración probada: ninguna.'
    needs_attention
    return 0
  fi
  [ $(((now - $(epoch_of_iso "$1")) / 86400)) -le 40 ] || needs_attention
  [ "$5" = ok ] || needs_attention
  echo "Última restauración probada: $1 ($2, $4 s, $5)."
}

print_failures() {
  failure=$(status_line failure)
  if [ -z "$failure" ]; then
    echo 'Fallos: ninguno.'
    return 0
  fi
  needs_attention
  echo "Fallos: $(json_string at "$failure"), etapa $(json_string stage "$failure"): $(json_string message "$failure")."
}

print_heartbeat() {
  if [ -n "$(env_value BACKUP_HEARTBEAT_URL)" ]; then
    echo 'Latido: configurado.'
  else
    echo 'Latido: sin configurar.'
  fi
}

cmd_status() {
  attention=0
  unreachable=0
  certificate_missing=0
  now=$(date -u +%s)
  print_certificate
  [ "$certificate_missing" = 1 ] || print_hsts
  if backup_status=$(docker compose exec -T backup backup.sh status); then
    print_last_backup
    print_last_restore
    print_heartbeat
    print_failures
  else
    cannot_query 'Respaldo'
  fi
  [ "$unreachable" = 0 ] || exit 2
  exit "$attention"
}

validate_restore_record() {
  [ $# -eq 4 ] || refuse_usage
  case "$1" in completa | pitr) ;; *) refuse_usage ;; esac
  case "$2" in '' | *[!0-9]*) refuse_usage ;; esac
  case "$3" in '' | *[!0-9]*) refuse_usage ;; esac
  case "$4" in ok | fallo) ;; *) refuse_usage ;; esac
}

cmd_restore_record() {
  printf '%s %s %s %s %s\n' "$(date -u +%Y-%m-%d)" "$@" |
    docker compose run --rm --no-deps -T --entrypoint sh backup -c 'cat >> /state/restore-checks.log'
}

# Docker only accepts a terminal when there is one, as in a script or a pipe.
cmd_artisan() {
  if [ -t 0 ]; then
    docker compose exec php php artisan "$@"
  else
    docker compose exec -T php php artisan "$@"
  fi
}

[ $# -ge 1 ] || refuse_usage
command=$1
shift
case "$command" in
  config | up | deploy | down | status | backup | grants | retry-certificate | probe-destination)
    [ $# -eq 0 ] || refuse_usage
    ;;
  artisan) [ $# -ge 1 ] || refuse_usage ;;
  logs) [ $# -le 1 ] || refuse_usage ;;
  restore-record) validate_restore_record "$@" ;;
  *) refuse_usage ;;
esac

cd "$(CDPATH='' cd "$(dirname "$0")/.." && pwd)"
env_file=${TALLER_ENV_FILE:-.env}
deploy_script=${TALLER_DEPLOY_SCRIPT:-backend/api/scripts/deploy.sh}

# down and logs raise nothing: Compose itself reports what is missing.
case "$command" in down | logs) ;; *) validate ;; esac
export_compose_environment

case "$command" in
  config) cmd_config ;;
  up) docker compose up -d --wait ;;
  deploy) cmd_deploy ;;
  down) docker compose down ;;
  status) cmd_status ;;
  backup) backup_run once --reason manual ;;
  grants) docker compose --profile ops run --rm db-grants ;;
  retry-certificate) docker compose restart taller ;;
  probe-destination) backup_run probe-destination ;;
  artisan) cmd_artisan "$@" ;;
  logs) docker compose logs --tail 200 "$@" ;;
  restore-record) cmd_restore_record "$@" ;;
esac
