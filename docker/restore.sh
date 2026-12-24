#!/bin/sh
# Loads a backup into the empty database of the public mode, on the host that serves it. It never opens traffic:
# that is `sh docker/public.sh up`, afterwards. The directory comes from restore-check.sh --export.
#   sh docker/restore.sh <directory> [--binlog-volume <volume> [--until 'YYYY-MM-DD HH:MM:SS']]
# --binlog-volume is a copy of the old mysql-data volume: it replays its binary log after the backup, up to --until
# (UTC). RESTORE_COMPOSE_PROJECT and RESTORE_COMPOSE_FILE exist for backup-check.sh.
# Exit codes: 0 loaded; 3 refused or failed; 64 wrong usage.
set -eu

usage() {
  echo "$1" >&2
  echo "uso: sh docker/restore.sh <directorio> [--binlog-volume <volumen> [--until 'AAAA-MM-DD HH:MM:SS']]" >&2
  exit 64
}

stop() {
  echo "restore: $*" >&2
  exit 3
}

[ $# -ge 1 ] || usage 'falta el directorio con la copia descifrada'
set_directory=$(cd "$1" 2>/dev/null && pwd) || usage "no existe el directorio $1"
shift
binlog_volume='' until_time=''
while [ $# -gt 0 ]; do
  [ $# -ge 2 ] || usage "falta el valor de $1"
  case "$1" in
    --binlog-volume) binlog_volume=$2 ;;
    --until) until_time=$2 ;;
    *) usage "opción desconocida: $1" ;;
  esac
  shift 2
done
case "$until_time" in
  '' | [0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]' '[0-9][0-9]:[0-9][0-9]:[0-9][0-9]) ;;
  *) usage "--until es 'AAAA-MM-DD HH:MM:SS', en UTC" ;;
esac
[ -z "$until_time" ] || [ -n "$binlog_volume" ] || usage '--until necesita --binlog-volume'
for member in manifest.json dump.sql.zst structure.sql; do
  [ -r "$set_directory/$member" ] || usage "en $set_directory falta $member"
done
has_ledger=no
if grep -q '"ledger": { "present": true' "$set_directory/manifest.json"; then
  [ -r "$set_directory/ledger.tsv" ] || usage "en $set_directory falta ledger.tsv, el libro de supresiones"
  has_ledger=yes
fi

cd "$(dirname "$0")/.."
unset COMPOSE_PROFILES
export COMPOSE_PROJECT_NAME="${RESTORE_COMPOSE_PROJECT:-taller-publico}"
export COMPOSE_FILE="${RESTORE_COMPOSE_FILE:-compose.yaml:docker/compose.public.yaml}"
export COMPOSE_PATH_SEPARATOR=:
export COMPOSE_ENV_FILES="${TALLER_ENV_FILE:-.env}"
mysql_image=$(sed -n 's/^x-mysql-image: &mysql-image //p' docker/compose.yaml)

if [ -n "$binlog_volume" ]; then
  # Docker would create a volume that does not exist, empty.
  docker volume inspect "$binlog_volume" >/dev/null 2>&1 || usage "no existe el volumen $binlog_volume"
  [ "$binlog_volume" != "${COMPOSE_PROJECT_NAME}_mysql-data" ] ||
    usage '--binlog-volume es una copia del volumen viejo, no el que se va a cargar'
fi

# Run inside the mysql container, which has the root password, zstd and mysqlbinlog.
in_mysql() {
  docker compose exec -T mysql bash -o pipefail -c "$@"
}
root_mysql='MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot'
run_once() {
  docker compose run --rm --no-deps -T "$@"
}

# Assigned first: a failed command inside the pipeline would read as "nothing is running".
services=$(docker compose ps --status running --services)
running=$(printf '%s\n' "$services" | grep -v -x -e mysql -e '' | tr '\n' ' ' || true)
[ -z "$running" ] || stop "hay servicios corriendo ($running): cortá primero el tráfico con sh docker/public.sh down"
docker compose up -d --wait mysql </dev/null
tables=$(in_mysql "$root_mysql -N -e \"SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'taller'\"" </dev/null)
[ "$tables" = 0 ] ||
  stop "la base ya tiene tablas ($tables): restore.sh sólo carga en una base vacía y no borra nada"

echo '1/4 cargando la copia'
in_mysql "zstd -dc | $root_mysql taller" <"$set_directory/dump.sql.zst" || stop 'falló la carga del volcado'
in_mysql "$root_mysql taller" <"$set_directory/structure.sql" || stop 'falló la carga de las tablas efímeras'

replay_binlog() {
  coordinates=$(sed -n 's/.*"binlog": { "file": "\([A-Za-z0-9._-]*\)", "position": \([0-9]*\) }.*/\1 \2/p' "$set_directory/manifest.json")
  [ -n "$coordinates" ] || stop 'el manifiesto no trae la posición del binlog'
  in_mysql 'rm -rf /tmp/binlog && mkdir /tmp/binlog' </dev/null
  docker run --rm --network none -v "$binlog_volume:/old:ro" --entrypoint sh "$mysql_image" \
    -c 'cd /old && tar -cf - binlog.[0-9]*' | in_mysql 'tar -xf - -C /tmp/binlog' ||
    stop "no se pudo leer el binlog de $binlog_volume"
  in_mysql '
    first=$1 position=$2 until_time=$3
    cd /tmp/binlog
    [ -r "$first" ] || { echo "el volumen ya no tiene $first: el binlog se guarda 7 días" >&2; exit 1; }
    files=$(ls binlog.[0-9]* | awk -v first="$first" "\$0 >= first")
    /usr/libexec/mysqlsh/mysqlbinlog --start-position="$position" ${until_time:+--stop-datetime="$until_time"} $files |
      MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot --binary-mode
    status=$?
    rm -rf /tmp/binlog
    exit $status' replay "${coordinates% *}" "${coordinates#* }" "$until_time" </dev/null ||
    stop 'falló la reproducción del binlog'
}

if [ -n "$binlog_volume" ]; then
  echo '2/4 aplicando el binlog del volumen viejo'
  replay_binlog
else
  echo '2/4 sin binlog: se vuelve al momento de la copia'
fi

echo '3/4 cuentas, migraciones y permisos'
run_once grants-users </dev/null || stop 'falló la creación de las cuentas de MySQL'
run_once migrate </dev/null || stop 'falló la migración'
docker compose --profile ops run --rm --no-deps -T db-grants </dev/null || stop 'fallaron los permisos'

# Before any traffic: otherwise the accounts deleted after the backup would be back.
if [ "$has_ledger" = yes ]; then
  echo '4/4 reaplicando las supresiones'
  # The migrate service: the command also needs ALTER TABLE, which the application account does not have.
  run_once migrate php artisan taller:reapply-deletions - <"$set_directory/ledger.tsv" ||
    stop 'falló taller:reapply-deletions: NO abras el tráfico'
else
  echo '4/4 la copia no trae libro de supresiones'
fi

echo "Listo. El tráfico sigue cerrado: abrilo con sh docker/public.sh up, comprobá el ingreso y borrá $set_directory."
