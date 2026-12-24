#!/bin/sh
# Effective Compose model of the local and public modes. It only reads `docker compose config`:
# it builds nothing and starts nothing.
set -eu
cd "$(dirname "$0")/../../.."

command -v jq >/dev/null 2>&1 || {
  echo "compose-check: instalá jq para correr este check" >&2
  exit 1
}

unset COMPOSE_PROJECT_NAME COMPOSE_FILE COMPOSE_PROFILES COMPOSE_ENV_FILES TALLER_PORT TALLER_APP_URL \
  TALLER_SESSION_COOKIE TALLER_SESSION_SECURE TALLER_DEVICE_COOKIE TALLER_DEVICE_SECURE PUBLIC_HTTP_BIND

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# Example values only; the real .env is never read.
secrets='APP_KEY MYSQL_PASSWORD MYSQL_ROOT_PASSWORD LOG_HMAC_KEY EXECUTOR_TOKEN MAIL_DB_PASSWORD BACKUP_DB_PASSWORD'
backup_required='BACKUP_DB_PASSWORD BACKUP_AGE_RECIPIENTS BACKUP_S3_ENDPOINT BACKUP_S3_REGION BACKUP_S3_BUCKET
  BACKUP_S3_ACCESS_KEY_ID BACKUP_S3_SECRET_ACCESS_KEY'
{
  for name in $secrets; do
    echo "$name=example-$name-0123456789012345"
  done
  echo 'EXECUTOR_DOCKER_GID=999'
  cat <<'ENV'
TALLER_DOMAIN=taller.example.test
ACME_CONTACT=ops@example.test
ACME_ACCEPT_TOS=yes
BACKUP_AGE_RECIPIENTS=age1example
BACKUP_S3_ENDPOINT=https://s3.example.invalid
BACKUP_S3_REGION=test-region
BACKUP_S3_BUCKET=test-bucket
BACKUP_S3_ACCESS_KEY_ID=example-key-id
BACKUP_S3_SECRET_ACCESS_KEY=example-secret-key
ENV
} > "$work/env"

public_config() {
  docker compose --env-file "${ENV_FILE:-$work/env}" -f compose.yaml -f docker/compose.public.yaml config "$@"
}

failures=0

fail() {
  echo "FALLA: $1" >&2
  failures=$((failures + 1))
}

# expect <model> <jq filter that must be true> <description>
expect() {
  if printf '%s' "$1" | jq -e "$2" >/dev/null; then
    echo "ok: $3"
  else
    fail "$3"
  fi
}

check_public_backup() {
  model=$(public_config --format json)
  expect "$model" '.name == "taller-publico"' 'el proyecto público es taller-publico'
  expect "$model" '.services.backup | (.ports // []) == [] and .user == "999:999" and .command == ["loop"]' \
    'backup no publica puertos, no es root y corre su bucle'
  expect "$model" '.services.backup | .read_only == true and .cap_drop == ["ALL"]
    and .security_opt == ["no-new-privileges:true"] and .restart == "unless-stopped"' \
    'backup está endurecido y se reinicia'
  expect "$model" '.services.backup.networks | keys == ["app", "backup-out"]' 'backup usa app y backup-out'
  expect "$model" '.networks.app.internal == true and (.networks["backup-out"].internal // false) == false' \
    'sólo backup-out sale a Internet'
  expect "$model" '[.services | to_entries[] | select(.value.networks // {} | has("backup-out")) | .key] == ["backup"]' \
    'nadie más usa backup-out'
  expect "$model" '[.services.backup.volumes[] | .source + ":" + .target] == ["backup-spool:/spool", "backup-state:/state"]' \
    'backup monta sólo su spool y su estado, sin el socket de Docker'
  expect "$model" '.services.backup.depends_on.mysql.condition == "service_healthy"' 'backup espera a mysql sano'
  expect "$model" '.services.backup.environment | .DB_USER == "taller_backup" and .DB_HOST == "mysql"' \
    'backup entra como taller_backup'
  expect "$model" '.services.backup.environment.BACKUP_TIME == "06:00"' 'el respaldo nocturno es a las 06:00 UTC'

  for name in $backup_required; do
    grep -v "^$name=" "$work/env" > "$work/without"
    if output=$(ENV_FILE="$work/without" public_config 2>&1); then
      fail "sin $name, config tiene que fallar"
    else
      case "$output" in
        *"falta $name"*) echo "ok: sin $name, config falla y lo nombra" ;;
        *) fail "sin $name, el mensaje no dice que falta" ;;
      esac
    fi
  done
}

check_public_backup

if [ "$failures" -gt 0 ]; then
  echo "compose-check: $failures fallas" >&2
  exit 1
fi
echo 'compose-check: todo en orden'
