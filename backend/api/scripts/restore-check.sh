#!/bin/sh
# Restore test of the backups (FR-042), in a throwaway MySQL that this script creates and removes.
#   (a) full restore, on the machine that has the private key:
#       sh backend/api/scripts/restore-check.sh --identity <key.age> --remote-env <read.env> [--object <name>]
#       --export <directory> also leaves the decrypted set there, to recover the host with docker/restore.sh.
#   (b) point in time drill, on the host, without the key:
#       sh backend/api/scripts/restore-check.sh --pitr --source-project <compose project>
#   The drill only reads the source; to use the real project as the source it also needs --allow-real-project.
#   In the public mode: --resolve <domain>:443:127.0.0.1 asks for the sessions over HTTPS on this host.
# <read.env> has RESTORE_S3_ENDPOINT, _REGION, _BUCKET, _ACCESS_KEY_ID, _SECRET_ACCESS_KEY and, optionally, _PREFIX.
# Exit codes: 0 passed; 1 differences; 2 could not download or decrypt; 3 the restore failed; 64 wrong usage.
set -eu
umask 077
root=$(cd "$(dirname "$0")/../../.." && pwd)

usage() {
  echo "$1" >&2
  echo 'uso: restore-check.sh --identity <archivo> --remote-env <archivo> [--object <nombre>] [--export <directorio>] [--keep]' >&2
  echo '     restore-check.sh --pitr --source-project <proyecto> [--allow-real-project] [--resolve <dom>:<puerto>:<ip>] [--keep]' >&2
  exit 64
}

is_real_project() {
  case "$1" in taller-rust-go | taller-publico) return 0 ;; *) return 1 ;; esac
}

identity='' remote_env='' object='' source_project='' part=completa keep=no allow_real=no resolve='' export_to=''
while [ $# -gt 0 ]; do
  case "$1" in
    --pitr) part=pitr; shift ;;
    --keep) keep=yes; shift ;;
    --allow-real-project) allow_real=yes; shift ;;
    --identity | --remote-env | --object | --source-project | --resolve | --export)
      [ $# -ge 2 ] || usage "falta el valor de $1"
      case "$1" in
        --identity) identity=$2 ;;
        --remote-env) remote_env=$2 ;;
        --object) object=$2 ;;
        --source-project) source_project=$2 ;;
        --resolve) resolve=$2 ;;
        --export) export_to=$2 ;;
      esac
      shift 2
      ;;
    *) usage "opción desconocida: $1" ;;
  esac
done

if is_real_project "${COMPOSE_PROJECT_NAME:-}"; then
  usage "restore-check no corre con COMPOSE_PROJECT_NAME=$COMPOSE_PROJECT_NAME, que es el proyecto real"
fi
if [ "$part" = completa ]; then
  [ "$allow_real" = no ] && [ -z "$resolve" ] || usage '--allow-real-project y --resolve sólo van con --pitr'
  ! is_real_project "$source_project" || usage "la restauración completa nunca corre sobre «$source_project»"
  [ -z "$export_to" ] || [ -z "$(ls -A "$export_to" 2>/dev/null)" ] || usage "$export_to ya tiene archivos"
elif is_real_project "$source_project"; then
  [ "$allow_real" = yes ] ||
    usage "«$source_project» es el proyecto real. El simulacro sólo lo lee: hace un volcado SIN CIFRAR que se borra al terminar y abre 20 sesiones. Si es lo que querés, agregá --allow-real-project"
  [ "$source_project" != taller-publico ] || [ -n "$resolve${RESTORE_SESSION_URL:-}" ] ||
    usage 'en taller-publico pasá --resolve <dominio>:443:127.0.0.1'
fi
session_url=${RESTORE_SESSION_URL:-http://localhost:${TALLER_PORT:-8080}/api/session}
if [ -n "$resolve" ]; then
  case "$resolve" in *:*:*) ;; *) usage '--resolve es <dominio>:<puerto>:<ip>' ;; esac
  host=${resolve%%:*}
  port=${resolve#*:}
  port=${port%%:*}
  [ "$port" = 443 ] || host=$host:$port
  session_url=${RESTORE_SESSION_URL:-https://$host/api/session}
  case "$session_url" in https://*) ;; *) usage 'con --resolve las sesiones se piden por https' ;; esac
fi

if [ "$part" = completa ]; then
  [ -n "$identity" ] || usage 'falta --identity (la clave privada de age)'
  [ -r "$identity" ] || usage "no se puede leer $identity"
  [ -n "$remote_env" ] || usage 'falta --remote-env (la credencial de lectura)'
  [ -r "$remote_env" ] || usage "no se puede leer $remote_env"
else
  [ -n "$source_project" ] || usage 'falta --source-project'
fi

run="${RESTORE_PREFIX:-taller-restore}-$(date -u +%Y%m%d%H%M%S)-$$"
db=$run-db
worker=$run-worker
network=$run-net
work=$(mktemp -d)
started=$(date +%s)
bytes=0
result=fallo
source_backup=''

cleanup() {
  status=$?
  trap - EXIT
  set +e
  # A second Ctrl+C must not interrupt the removal of the unencrypted dump.
  trap '' INT TERM HUP
  if [ "$part" = pitr ] && [ -n "$source_backup" ]; then
    discard_drill_dump || echo "restore-check: BORRÁ A MANO /spool/drill en el contenedor de respaldo de $source_project" >&2
  fi
  if [ "$keep" = no ]; then
    docker rm -f -v "$db" "$worker" "$run-php" >/dev/null 2>&1
    docker network rm "$network" >/dev/null 2>&1
  else
    echo "quedan para mirar: $db, $worker y la red $network"
  fi
  rm -rf "$work"
  # A command that failed on its own (docker, for one) is a failed restore.
  case "$status" in 0 | 1 | 2 | 3 | 64) ;; *) status=3 ;; esac
  echo "$(date -u +%Y-%m-%d) $part $bytes $(($(date +%s) - started)) $result"
  exit "$status"
}
trap cleanup EXIT
trap 'exit 3' INT TERM HUP

# Stops the drill if it is still running in the container (docker exec does not forward Ctrl+C) and removes its file.
discard_drill_dump() {
  docker exec "$source_backup" backup.sh drill-discard "$run"
}

stop() {
  code=$1
  shift
  echo "restore-check: $*" >&2
  exit "$code"
}

random_secret() {
  od -An -N24 -tx1 /dev/urandom | tr -d ' \n'
}

mysql_image() {
  sed -n 's/^x-mysql-image: &mysql-image //p' "$root/docker/compose.yaml"
}

build_images() {
  backup_image=${RESTORE_BACKUP_IMAGE:-}
  if [ -z "$backup_image" ]; then
    backup_image=taller-restore-backup:local
    docker build -q -t "$backup_image" "$root/docker/backup" >/dev/null || stop 3 'no se pudo construir la imagen de respaldo'
  fi
}

build_php_image() {
  php_image=${RESTORE_PHP_IMAGE:-}
  if [ -z "$php_image" ]; then
    php_image=taller-restore-php:local
    docker build -q -t "$php_image" --target runtime --build-context repo="$root" "$root/backend/api" >/dev/null ||
      stop 3 'no se pudo construir la imagen de la API'
  fi
}

# --- The throwaway database: its own internal network and its data in memory.

start_database() {
  docker network create --internal "$network" >/dev/null
  MYSQL_ROOT_PASSWORD=$(random_secret)
  export MYSQL_ROOT_PASSWORD
  docker run -d --name "$db" --network "$network" --memory "${RESTORE_DB_MEMORY:-6g}" \
    --tmpfs "/var/lib/mysql:rw,size=${RESTORE_DB_TMPFS:-4g}" \
    -e MYSQL_ROOT_PASSWORD -e MYSQL_ROOT_HOST=localhost -e MYSQL_DATABASE=taller "$(mysql_image)" \
    --character-set-server=utf8mb4 --collation-server=utf8mb4_es_0900_ai_ci >/dev/null
  attempts=0
  # Over TCP: the temporary server of the initialization only listens on the socket.
  until docker exec "$db" mysqladmin ping -h 127.0.0.1 --silent >/dev/null 2>&1; do
    attempts=$((attempts + 1))
    [ "$attempts" -lt 120 ] || stop 3 'la base descartable no arrancó'
    sleep 1
  done
}

sql() {
  docker exec -i "$db" sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot -N -B "$@"' sql "$@"
}

# restore_dump: a .sql.zst arrives on stdin and goes into the database taller.
restore_compressed_dump() {
  docker exec -i "$db" bash -o pipefail -c 'zstd -dc | MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot taller'
}

# --- Part (a)

# Reads one variable as docker/public.sh reads .env: quotes, a " #" comment and Windows line ends are not part of it.
remote_value() {
  tr -d '\r' <"$remote_env" |
    sed -n "s/^[[:space:]]*\(export[[:space:]]\{1,\}\)\{0,1\}RESTORE_S3_$1[[:space:]]*=[[:space:]]*//p" |
    tail -n 1 |
    sed -e 's/^"\([^"]*\)".*$/\1/' -e t -e "s/^'\([^']*\)'.*\$/\1/" -e t \
      -e 's/[[:space:]]#.*$//' -e 's/[[:space:]]*$//'
}

start_worker() {
  RCLONE_CONFIG_SOURCE_ENDPOINT=$(remote_value ENDPOINT)
  RCLONE_CONFIG_SOURCE_REGION=$(remote_value REGION)
  RCLONE_CONFIG_SOURCE_ACCESS_KEY_ID=$(remote_value ACCESS_KEY_ID)
  RCLONE_CONFIG_SOURCE_SECRET_ACCESS_KEY=$(remote_value SECRET_ACCESS_KEY)
  bucket=$(remote_value BUCKET)
  prefix=$(remote_value PREFIX)
  prefix=${prefix:-taller}
  [ -n "$bucket" ] && [ -n "$RCLONE_CONFIG_SOURCE_ENDPOINT" ] && [ -n "$RCLONE_CONFIG_SOURCE_ACCESS_KEY_ID" ] ||
    usage "a $remote_env le faltan variables RESTORE_S3_*"
  export RCLONE_CONFIG_SOURCE_ENDPOINT RCLONE_CONFIG_SOURCE_REGION RCLONE_CONFIG_SOURCE_ACCESS_KEY_ID \
    RCLONE_CONFIG_SOURCE_SECRET_ACCESS_KEY
  docker run -d --name "$worker" --network "${RESTORE_DOCKER_NETWORK:-bridge}" --memory 512m --entrypoint sleep \
    -e RCLONE_CONFIG=/dev/null -e RCLONE_CONFIG_SOURCE_TYPE=s3 -e RCLONE_CONFIG_SOURCE_PROVIDER=Other \
    -e RCLONE_CONFIG_SOURCE_ENDPOINT -e RCLONE_CONFIG_SOURCE_REGION -e RCLONE_CONFIG_SOURCE_ACCESS_KEY_ID \
    -e RCLONE_CONFIG_SOURCE_SECRET_ACCESS_KEY "$backup_image" infinity >/dev/null
}

# Sets $copies to the backups of the destination, oldest first by name.
list_copies() {
  listing=$(docker exec "$worker" rclone lsf -R --files-only "source:$bucket/$prefix") ||
    stop 2 "no pude listar $bucket/$prefix: revisá lectura.env y la conexión"
  copies=$(printf '%s\n' "$listing" | grep -E '/taller-[0-9]{8}T[0-9]{6}Z-[0-9a-f]+\.tar\.age$' | sort) || true
  [ -n "$copies" ] || stop 2 "no hay copias en $bucket/$prefix"
}

# A copy dated in the future (the clock of the host was ahead) stays "the newest" until it expires.
warn_future_dates() {
  now=$(date -u +%Y%m%d%H%M%S)
  stamp=${1##*/taller-}
  stamp=$(printf '%s\n' "${stamp%%Z-*}" | tr -d 'T')
  if [ "$stamp" -gt "$now" ]; then
    printf 'AVISO: la copia más nueva tiene fecha futura (%s): revisá el reloj del equipo y elegí otra con --object\n' "$1"
  fi
}

# open_copy <object> <name>: leaves the decrypted members in /tmp/<name> of the worker.
open_copy() {
  docker exec "$worker" rclone copyto "source:$bucket/$prefix/$1" "/tmp/$2.tar.age" || return 1
  # The key goes through stdin: it is never an argument nor a file inside the container.
  docker exec -i "$worker" age -d -i - -o "/tmp/$2.tar" "/tmp/$2.tar.age" <"$identity" || return 1
  docker exec "$worker" sh -c 'mkdir "/tmp/$1" && tar -xf "/tmp/$1.tar" -C "/tmp/$1" && rm "/tmp/$1.tar"' open "$2"
}

# Appends the ledger of a later copy to /tmp/ledgers. Only the ledger is extracted, and the copy is removed before
# the next one is downloaded.
add_ledger() {
  docker exec "$worker" rclone copyto "source:$bucket/$prefix/$1" /tmp/later.tar.age || return 1
  docker exec -i "$worker" age -d -i - -o /tmp/later.tar /tmp/later.tar.age <"$identity" || return 1
  docker exec "$worker" sh -c 'members=$(tar -tf /tmp/later.tar) || exit 1
    if printf "%s\n" "$members" | grep -qx ledger.tsv; then tar -xOf /tmp/later.tar ledger.tsv >>/tmp/ledgers || exit 1; fi
    rm /tmp/later.tar /tmp/later.tar.age'
}

# The accounts deleted after a copy are only in the ledger of a later one (ADR 0006 D37, FR-048 of C3b). Every later
# copy counts: the newest may be of a new, empty database, or be dated ahead.
merge_ledgers() {
  docker exec "$worker" sh -c 'cat /tmp/set/ledger.tsv >/tmp/ledgers 2>/dev/null || : >/tmp/ledgers'
  for copy in $(printf '%s\n' "$copies" | awk -v chosen="$object" '$0 > chosen'); do
    add_ledger "$copy" ||
      stop 2 "no pude abrir la copia $copy, posterior a la elegida: sin su libro de supresiones volverían cuentas suprimidas"
  done
  rows=$(docker exec "$worker" cat /tmp/ledgers)
  if [ -n "$rows" ]; then
    {
      printf 'user_id\tuser_created_at\tdeleted_at\n'
      printf '%s\n' "$rows" | grep -v '^user_id' | sort -u || true
    } >"$work/ledger.tsv"
  fi
}

download_and_decrypt() {
  list_copies
  newest=$(printf '%s\n' "$copies" | tail -n 1)
  object=${object:-$newest}
  warn_future_dates "$newest"
  printf 'copia: %s\n' "$object"
  open_copy "$object" set || stop 2 'no se pudo bajar o abrir la copia: la clave no es, o la copia está dañada'
  bytes=$(docker exec "$worker" stat -c %s /tmp/set.tar.age)
  docker exec "$worker" cat /tmp/set/manifest.json >"$work/manifest.json" || stop 2 'la copia no trae el manifiesto'
  merge_ledgers
}

set_member() {
  docker exec "$worker" cat "/tmp/set/$1"
}

# For docker/restore.sh: the decrypted set, only if it was asked for.
export_set() {
  [ -n "$export_to" ] || return 0
  mkdir -p "$export_to"
  chmod 700 "$export_to"
  for member in manifest.json dump.sql.zst structure.sql; do
    set_member "$member" >"$export_to/$member" || stop 3 "no se pudo exportar $member"
  done
  # The merged ledger, not the one of this copy.
  [ ! -e "$work/ledger.tsv" ] || cp "$work/ledger.tsv" "$export_to/ledger.tsv"
  echo "conjunto descifrado en $export_to: son datos personales. Borralo al terminar con rm -rf."
}

restore_set() {
  set_member dump.sql.zst | restore_compressed_dump || stop 3 'falló la restauración del volcado'
  set_member structure.sql | sql taller || stop 3 'falló la restauración de las tablas efímeras'
}

# A copy of an empty database restores without differences: say how many accounts this one has.
count_accounts() {
  accounts=0
  has_users=$(echo "SHOW TABLES LIKE 'users'" | sql taller) || stop 3 'no se pudo leer la base restaurada'
  if [ -n "$has_users" ]; then
    accounts=$(echo 'SELECT COUNT(*) FROM users' | sql taller) || stop 3 'no se pudieron contar las cuentas'
  fi
  if [ "$accounts" = 0 ]; then
    echo 'AVISO: la copia no trae ninguna cuenta: ¿es de una base recién creada? Elegí otra con --object'
  else
    echo "cuentas en la copia: $accounts"
  fi
}

# Reads manifest.json with MySQL's own JSON functions: one line per table, "name rows_before rows_after
# checksum_before checksum_after", with - where the manifest has no value.
manifest_rows() {
  {
    printf "SET @manifest = CONVERT(X'"
    od -An -v -tx1 "$work/manifest.json" | tr -d ' \n'
    printf "' USING utf8mb4);\n"
    cat <<'SQL'
SELECT t.name,
  COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(@manifest, CONCAT('$.tables.', t.name, '.rows.before'))), 'null'), '-'),
  COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(@manifest, CONCAT('$.tables.', t.name, '.rows.after'))), 'null'), '-'),
  COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(@manifest, CONCAT('$.tables.', t.name, '.checksum.before'))), 'null'), '-'),
  COALESCE(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(@manifest, CONCAT('$.tables.', t.name, '.checksum.after'))), 'null'), '-')
FROM JSON_TABLE(JSON_KEYS(@manifest, '$.tables'), '$[*]' COLUMNS (name VARCHAR(64) PATH '$')) AS t;
SQL
  } | sql
}

difference() {
  echo "DIFERENCIA $1"
  differences=$((differences + 1))
}

between() {
  low=$2
  high=$3
  if [ "$low" -gt "$high" ]; then
    low=$3
    high=$2
  fi
  [ "$1" -ge "$low" ] && [ "$1" -le "$high" ]
}

# The rule of data-model.md, section 4.
compare_table() {
  table=$1 rows_before=$2 rows_after=$3 sum_before=$4 sum_after=$5
  rows=$(echo "SELECT COUNT(*) FROM \`$table\`" | sql taller) || {
    difference "$table: no está en la base restaurada"
    return 0
  }
  sum=-
  if [ "$sum_before" != - ] || [ "$sum_after" != - ]; then
    sum=$(echo "CHECKSUM TABLE \`$table\`" | sql taller | cut -f 2)
  fi
  if [ "$rows_before" = "$rows_after" ] && [ "$sum_before" = "$sum_after" ]; then
    [ "$rows" = "$rows_before" ] || difference "$table: $rows filas y el origen tenía $rows_before"
    [ "$sum" = "$sum_before" ] || difference "$table: la huella no coincide con la del origen"
    return 0
  fi
  case "$table" in
    attempts | attempt_tests | account_deletions)
      if [ "$rows_before" = - ] || [ "$rows_after" = - ] || between "$rows" "$rows_before" "$rows_after"; then return 0; fi
      difference "$table: $rows filas, fuera de $rows_before a $rows_after"
      ;;
    *) echo "no concluyente $table: cambió mientras corría el volcado" ;;
  esac
}

compare_with_manifest() {
  differences=0
  manifest_rows >"$work/tables" || stop 3 'no se pudo leer manifest.json'
  while IFS='	' read -r table rows_before rows_after sum_before sum_after; do
    case "$table" in *[!A-Za-z0-9_]*) stop 3 'el manifiesto trae un nombre de tabla inesperado' ;; esac
    compare_table "$table" "$rows_before" "$rows_after" "$sum_before" "$sum_after" </dev/null
  done <"$work/tables"
  restored=$(echo "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = 'taller'" | sql)
  for table in $restored; do
    case "$table" in sessions | cache | cache_locks | jobs | mail_jobs | failed_jobs) continue ;; esac
    cut -f 1 "$work/tables" | grep -qx "$table" || difference "$table: está restaurada y el manifiesto no la nombra"
  done
  echo "tablas comparadas: $(wc -l <"$work/tables" | tr -d ' '); diferencias: $differences"
}

has_ledger() {
  echo "SET @manifest = CONVERT(X'$(od -An -v -tx1 "$work/manifest.json" | tr -d ' \n')' USING utf8mb4);
        SELECT JSON_UNQUOTE(JSON_EXTRACT(@manifest, '\$.ledger.present'))" | sql
}

# Without this, the accounts deleted after the dump would come back: a failure fails the restore.
reapply_deletions() {
  present=$(has_ledger) || stop 3 'no se pudo leer manifest.json'
  if [ "$present" = true ] && ! docker exec "$worker" test -e /tmp/set/ledger.tsv; then
    stop 3 'el manifiesto dice que hay libro y la copia no lo trae'
  fi
  if [ ! -e "$work/ledger.tsv" ]; then
    echo 'supresiones: la copia no trae libro, no hay nada que reaplicar'
    return 0
  fi
  build_php_image
  DB_PASSWORD=$(random_secret)
  APP_KEY="base64:$(head -c 32 /dev/urandom | base64 | tr -d '\n')"
  LOG_HMAC_KEY=$(random_secret)
  export DB_PASSWORD APP_KEY LOG_HMAC_KEY
  # The privileges of taller_migrate (docker/mysql/db-grants.sql), only here: the command also raises the id counter
  # with ALTER TABLE, which taller_app cannot do. RESTORE_TEST_GRANTS exists for backup-check.sh.
  grants=${RESTORE_TEST_GRANTS:-SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES}
  printf "CREATE USER 'restore'@'%%' IDENTIFIED BY '%s'; GRANT %s ON taller.* TO 'restore'@'%%';\n" \
    "$DB_PASSWORD" "$grants" | sql
  docker run --rm -i --name "$run-php" --network "$network" --memory 512m \
    -e APP_KEY -e LOG_HMAC_KEY -e DB_PASSWORD -e APP_ENV=production -e LOG_CHANNEL=stderr -e DB_CONNECTION=mysql \
    -e DB_HOST="$db" -e DB_DATABASE=taller -e DB_USERNAME=restore -e CACHE_STORE=array -e SESSION_DRIVER=array \
    -e QUEUE_CONNECTION=sync -e MAIL_MAILER=array -e MAIL_REQUIRED=false \
    "$php_image" php artisan taller:reapply-deletions - <"$work/ledger.tsv" ||
    stop 3 'falló taller:reapply-deletions: la base restaurada tiene cuentas suprimidas'
}

full_restore() {
  build_images
  start_worker
  download_and_decrypt
  export_set
  start_database
  restore_set
  count_accounts
  compare_with_manifest
  reapply_deletions
  [ "$differences" = 0 ] || exit 1
}

# --- Part (b)

source_container() {
  docker ps -q --filter "label=com.docker.compose.project=$source_project" \
    --filter "label=com.docker.compose.service=$1" --filter "label=com.docker.compose.oneoff=False" | head -n 1
}

source_query() {
  docker exec "$source_backup" sh -c 'MYSQL_PWD="$DB_PASSWORD" exec mysql -h "$DB_HOST" -u "$DB_USER" -N -B "$@"' source "$@"
}

# The certificate is always verified: no -k, and -q so that a .curlrc cannot turn it off.
create_session() {
  if [ -n "$resolve" ]; then
    curl -q -sS -o /dev/null -m 10 -w '%{http_code}' -H 'Accept: application/json' --noproxy '*' --resolve "$resolve" "$session_url"
  else
    curl -q -sS -o /dev/null -m 10 -w '%{http_code}' -H 'Accept: application/json' "$session_url"
  fi
}

create_sessions() {
  count=0
  while [ "$count" -lt 20 ]; do
    code=$(create_session) || stop 3 "no responde $session_url"
    [ "$code" = 200 ] || stop 3 "$session_url respondió $code y no 200"
    count=$((count + 1))
  done
}

count_sessions() {
  echo 'SELECT COUNT(*) FROM sessions' | sql taller
}

# Copies the binlog files from the one of the dump to the current one, and replays them up to "now".
replay_binlog() {
  docker exec "$db" mkdir -p /tmp/binlog
  files=$(docker exec "$source_mysql" cat /var/lib/mysql/binlog.index | sed 's|.*/||' |
    awk -v first="$dump_file" -v last="$end_file" '$0 == first { on = 1 } on { print } $0 == last { on = 0 }')
  [ -n "$files" ] || stop 3 "el binlog ya no tiene $dump_file"
  list=''
  for file in $files; do
    docker cp "$source_mysql:/var/lib/mysql/$file" - | docker cp - "$db:/tmp/binlog/" || stop 3 "no se pudo copiar $file"
    list="$list /tmp/binlog/$file"
  done
  # shellcheck disable=SC2086 # one file per word
  docker exec "$db" bash -o pipefail -c '
    start=$1 stop=$2
    shift 2
    /usr/libexec/mysqlsh/mysqlbinlog --start-position="$start" --stop-position="$stop" "$@" |
      MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot --binary-mode' replay "$dump_position" "$end_position" $list ||
    stop 3 'falló la reproducción del binlog'
}

drill() {
  source_mysql=$(source_container mysql)
  source_backup=$(source_container backup)
  [ -n "$source_mysql" ] && [ -n "$source_backup" ] ||
    stop 3 "el proyecto $source_project no tiene mysql y backup corriendo"
  dump=/spool/drill/$run.sql.zst
  docker exec -e BACKUP_DRILL_ID="$run" -e BACKUP_TEST_PAUSE_SECONDS="${RESTORE_TEST_DRILL_PAUSE:-0}" \
    "$source_backup" backup.sh once --drill || stop 3 'no se pudo hacer el volcado del simulacro'
  header=$(docker exec "$source_backup" sh -c 'zstd -dc "$1" 2>/dev/null | head -n 100' header "$dump" |
    sed -n "s/^-- CHANGE REPLICATION SOURCE TO SOURCE_LOG_FILE='\([A-Za-z0-9._-]*\)', SOURCE_LOG_POS=\([0-9]*\);.*/\1 \2/p")
  [ -n "$header" ] || stop 3 'el volcado no trae la posición del binlog'
  dump_file=${header% *}
  dump_position=${header#* }
  bytes=$(docker exec "$source_backup" stat -c %s "$dump")
  start_database
  # Straight from one container to the other: the unencrypted dump never touches the disk of the host.
  docker exec "$source_backup" cat "$dump" | restore_compressed_dump || stop 3 'falló la restauración del volcado'
  discard_drill_dump || stop 3 'no se pudo borrar el volcado sin cifrar'
  dumped=$(count_sessions)
  create_sessions
  status_line=$(source_query -e 'SHOW BINARY LOG STATUS')
  # printf, not echo: the GTID set comes with a literal \n that the echo of dash would turn into a line break.
  end_file=$(printf '%s\n' "$status_line" | cut -f 1)
  end_position=$(printf '%s\n' "$status_line" | cut -f 2)
  [ "${RESTORE_TEST_SKIP_BINLOG:-}" = 1 ] || replay_binlog
  recovered=$(count_sessions)
  at_source=$(source_query "$(docker exec "$source_backup" sh -c 'echo "${DB_DATABASE:-taller}"')" -e 'SELECT COUNT(*) FROM sessions')
  echo "sesiones: $dumped en el volcado, $recovered recuperadas, $at_source en el origen"
  [ "$recovered" -ge $((dumped + 20)) ] && [ "$recovered" -le "$at_source" ] || {
    echo 'DIFERENCIA sessions: el binlog no recuperó las 20 sesiones del simulacro'
    exit 1
  }
}

if [ "$part" = completa ]; then
  full_restore
else
  drill
fi
result=ok
