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
  TALLER_SESSION_COOKIE TALLER_SESSION_SECURE TALLER_DEVICE_COOKIE TALLER_DEVICE_SECURE PUBLIC_HTTP_BIND \
  PRIVACY_VERSION

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# The include of compose.yaml fills what --env-file lacks from the .env next to it: a copy without one.
mkdir "$work/repo"
cp -R compose.yaml docker "$work/repo/"
cd "$work/repo"

# Example values only; the real .env is never read.
role_passwords='APP_DB_PASSWORD RUNS_DB_PASSWORD MAIL_DB_PASSWORD MIGRATE_DB_PASSWORD BACKUP_DB_PASSWORD AUDIT_DB_PASSWORD'
# MYSQL_PASSWORD stays in the .env of an older installation: nothing may read it anymore.
secrets="APP_KEY MYSQL_PASSWORD MYSQL_ROOT_PASSWORD LOG_HMAC_KEY EXECUTOR_TOKEN $role_passwords"
public_required='TALLER_DOMAIN ACME_CONTACT ACME_ACCEPT_TOS BACKUP_DB_PASSWORD BACKUP_AGE_RECIPIENTS BACKUP_S3_ENDPOINT BACKUP_S3_REGION BACKUP_S3_BUCKET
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

local_config() {
  docker compose --env-file "${ENV_FILE:-$work/env}" "$@"
}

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

value_of() {
  sed -n "s/^$1=//p" "$work/env"
}

check_local_services() {
  model=$(local_config config --format json)
  expect "$model" '[.services | to_entries[] | select(.value.ports) | .key] == ["taller"]' \
    'en local sólo taller publica puertos'
  expect "$model" '[.services.taller.ports[] | "\(.host_ip):\(.published)->\(.target)"] == ["127.0.0.1:8080->8080"]' \
    'taller publica sólo en 127.0.0.1:8080'
  expect "$model" '.services | keys == ["executor", "grants", "grants-users", "migrate", "mysql", "php", "scheduler",
    "taller", "worker-mail", "worker-runs"]' 'al arranque sólo se suma grants-users'
  expect "$model" '.volumes | keys == ["mysql-data"]' 'el modo local no suma volúmenes'
  expect "$(local_config --profile ops config --format json)" '.services["db-grants"] != null' \
    'db-grants existe con el perfil ops'
}

check_local_order() {
  model=$(local_config --profile audit config --format json)
  expect "$model" '.services.migrate.depends_on["grants-users"].condition == "service_completed_successfully"' \
    'migrate espera a que existan las cuentas'
  for service in php scheduler worker-runs worker-mail audit; do
    expect "$model" ".services[\"$service\"].depends_on.grants.condition == \"service_completed_successfully\"" \
      "$service espera los permisos por tabla"
  done
}

# expect_role <model> <service> <user> <password variable>
expect_role() {
  expect "$1" ".services[\"$2\"].environment | .DB_USERNAME == \"$3\" and .DB_PASSWORD == \"$(value_of "$4")\"" \
    "$2 entra como $3"
}

check_local_roles() {
  model=$(local_config --profile audit --profile ops config --format json)
  expect_role "$model" php taller_app APP_DB_PASSWORD
  expect_role "$model" scheduler taller_app APP_DB_PASSWORD
  expect_role "$model" migrate taller_migrate MIGRATE_DB_PASSWORD
  expect_role "$model" worker-runs taller_runs RUNS_DB_PASSWORD
  expect_role "$model" worker-mail taller_mail MAIL_DB_PASSWORD
  expect_role "$model" audit taller_audit AUDIT_DB_PASSWORD
  expect "$model" '[.services[].environment.DB_USERNAME // empty | select(. == "root" or . == "taller")] == []' \
    'ningún servicio entra como root ni como taller'
  expect "$model" "[.. | strings | select(contains(\"$(value_of MYSQL_PASSWORD)\"))] == []" \
    'nada lee MYSQL_PASSWORD'
  expect "$model" '.services.mysql.environment | has("MYSQL_USER") or has("MYSQL_PASSWORD") | not' \
    'mysql ya no crea el usuario taller'
  for name in $role_passwords; do
    expect "$model" ".services.mysql.environment.$name == \"$(value_of "$name")\"
      and .services.grants.environment.$name == \"$(value_of "$name")\"" "mysql y grants reciben $name"
  done
  expect "$model" '.services.mysql.command | contains(["--binlog-expire-logs-seconds=604800", "--binlog-row-image=MINIMAL"])' \
    'el binlog vence a los 7 días y guarda lo mínimo'
}

# expect_web <model> <APP_URL> <session cookie> <secure> <device cookie>
expect_web() {
  for service in php migrate scheduler worker-runs worker-mail; do
    expect "$1" ".services[\"$service\"].environment | .APP_URL == \"$2\" and .SESSION_COOKIE == \"$3\"
      and .SESSION_SECURE_COOKIE == \"$4\" and .DEVICE_COOKIE_NAME == \"$5\" and .DEVICE_COOKIE_SECURE == \"$4\"" \
      "$service usa $2 y la cookie $3"
  done
}

check_local_web() {
  model=$(local_config config --format json)
  expect_web "$model" http://localhost:8080 taller-session false taller-device
  overridden=$(TALLER_APP_URL=https://x.test TALLER_SESSION_COOKIE=__Host-s TALLER_SESSION_SECURE=true \
    TALLER_DEVICE_COOKIE=__Host-d TALLER_DEVICE_SECURE=true local_config config --format json)
  expect_web "$overridden" https://x.test __Host-s true __Host-d
  for service in php migrate scheduler worker-runs; do
    expect "$model" ".services[\"$service\"].environment.PRIVACY_VERSION == \"2026-12-dev-2\"" \
      "$service conserva PRIVACY_VERSION"
  done
}

check_profiles() {
  for profile in dev test stats-bench audit ops sandbox-images; do
    if local_config --profile "$profile" config --quiet; then
      echo "ok: el perfil $profile resuelve"
    else
      fail "el perfil $profile no resuelve"
    fi
  done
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
  expect "$model" '.services.backup.depends_on.grants.condition == "service_completed_successfully"' \
    'backup espera a que la base esté migrada'
  expect "$model" '.services.backup.environment | .DB_USER == "taller_backup" and .DB_HOST == "mysql"' \
    'backup entra como taller_backup'
  expect "$model" '.services.backup.environment.BACKUP_TIME == "06:00"' 'el respaldo nocturno es a las 06:00 UTC'

}

check_public_ports() {
  model=$(public_config --format json)
  expect "$model" '[.services | to_entries[] | select(.value.ports) | .key] == ["taller"]' \
    'en público sólo taller publica puertos'
  expect "$model" '[.services.taller.ports[] | "\(.host_ip):\(.published)->\(.target)"] == ["0.0.0.0:80->8080", "0.0.0.0:443->8443"]' \
    'taller publica 80 y 443 en IPv4 explícito y ya no 127.0.0.1:8080'
  model=$(PUBLIC_HTTP_BIND=127.0.0.1 public_config --format json)
  expect "$model" '[.services.taller.ports[] | .host_ip + ":" + .published] == ["127.0.0.1:80", "0.0.0.0:443"]' \
    'con PUBLIC_HTTP_BIND el 80 queda en el loopback'
}

check_public_taller() {
  model=$(public_config --format json)
  expect "$model" '.services.taller | (.dns // []) == []' 'taller resuelve nombres para hablar con la autoridad'
  expect "$model" '.services.taller.entrypoint == ["/bin/sh", "/usr/local/bin/taller-public-entrypoint"]' \
    'taller arranca con el entrypoint público'
  expect "$model" '.services.taller.healthcheck.test[-1] == "http://127.0.0.1:8081/healthz"' \
    'la salud de taller se mira en el 8081'
  expect "$model" '[.services.taller.volumes[] | .source + ":" + .target] == ["acme-state:/var/lib/taller/acme"]' \
    'el estado ACME vive en su volumen'
  expect "$model" '.services.taller.tmpfs | map(split(":")[0]) == ["/tmp", "/tmp/client_temp", "/etc/nginx/taller.d"]' \
    'la configuración renderizada va a un tmpfs'
  expect "$model" '.services.taller | .read_only == true and .cap_drop == ["ALL"]' 'taller sigue endurecido'
  expect "$model" '.services.taller.environment | .TALLER_DOMAIN == "taller.example.test" and .HSTS_MAX_AGE == "300"
    and .ACME_CHALLENGE == "http-01" and .TLS_SOURCE == "acme"
    and .ACME_DIRECTORY_URL == "https://acme-v02.api.letsencrypt.org/directory"' \
    'taller recibe el dominio y los valores por omisión'
  expect "$model" '.services.executor.environment.EXECUTOR_INSTANCE == "publico"' \
    'el ejecutor público no barre los sandboxes del modo local'
  volumes=$(public_config --volumes | sort | tr '\n' ' ')
  for volume in acme-state backup-spool backup-state mysql-data; do
    case " $volumes" in
      *" $volume "*) echo "ok: existe el volumen $volume" ;;
      *) fail "falta el volumen $volume" ;;
    esac
  done
}

check_public_logging() {
  model=$(public_config --format json)
  for service in $(public_config --services); do
    expect "$model" ".services[\"$service\"].logging.options[\"max-size\"] == \"20m\"
      and .services[\"$service\"].logging.options[\"max-file\"] == \"10\"" "$service rota sus registros"
  done
}

check_public_required() {
  for name in $public_required; do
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

# The real docker compose behind public.sh: what it prints must carry no secret of the env file.
check_public_script() {
  if ! shown=$(TALLER_ENV_FILE="$work/env" sh docker/public.sh config 2>&1); then
    fail 'public.sh config falla con un entorno completo'
    return 0
  fi
  leaked=''
  for name in $secrets BACKUP_S3_ACCESS_KEY_ID BACKUP_S3_SECRET_ACCESS_KEY; do
    value=$(sed -n "s/^$name=//p" "$work/env")
    case "$shown" in *"$value"*) leaked="$leaked $name" ;; esac
  done
  if [ -n "$leaked" ]; then
    fail "public.sh config imprime:$leaked"
  else
    echo 'ok: public.sh config no imprime secretos'
  fi
  case "$shown" in
    *'TALLER_DOMAIN: taller.example.test'*) echo 'ok: public.sh config muestra el modo público' ;;
    *) fail 'public.sh config no muestra el dominio público' ;;
  esac
  case "$shown" in
    *'SESSION_COOKIE: __Host-taller-session'*) echo 'ok: public.sh config usa las cookies públicas' ;;
    *) fail 'public.sh config no usa las cookies públicas' ;;
  esac
  case "$shown" in
    *'APP_URL: https://taller.example.test'*) echo 'ok: public.sh config usa el APP_URL público' ;;
    *) fail 'public.sh config no usa el APP_URL público' ;;
  esac
}

check_local_services
check_local_order
check_local_roles
check_local_web
check_profiles
check_public_backup
check_public_ports
check_public_taller
check_public_logging
check_public_required
check_public_script

if [ "$failures" -gt 0 ]; then
  echo "compose-check: $failures fallas" >&2
  exit 1
fi
echo 'compose-check: todo en orden'
