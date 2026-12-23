#!/bin/sh
set -eu
usage='uso: apply-grants.sh [--phase users|tables|all] [--host <nombre>]'
phase=all
host=""
while [ $# -gt 0 ]; do
  case "$1" in
    --phase) [ $# -ge 2 ] || { echo "$usage" >&2; exit 64; }; phase=$2; shift 2 ;;
    --host) [ $# -ge 2 ] || { echo "$usage" >&2; exit 64; }; host=$2; shift 2 ;;
    *) echo "$usage" >&2; exit 64 ;;
  esac
done
case "$phase" in users|tables|all) ;; *) echo "fase inválida: $phase" >&2; exit 64 ;; esac
sql=${DB_GRANTS_SQL:-/db-grants.sql}
# shellcheck disable=SC2043 # one role today; C4 adds its four accounts to this list
for role in MAIL; do
  value=''
  eval "value=\${${role}_DB_PASSWORD:-}"
  case "$value" in
    *[!A-Za-z0-9._~-]*|'') valid=no ;;
    *) if [ "${#value}" -ge 24 ] && [ "${#value}" -le 128 ]; then valid=yes; else valid=no; fi ;;
  esac
  if [ "$valid" = no ]; then
    echo "${role}_DB_PASSWORD falta o no tiene de 24 a 128 caracteres de [A-Za-z0-9._~-] (sh backend/api/scripts/init-env.sh)" >&2
    exit 64
  fi
done
[ -r "$sql" ] || { echo "no se puede leer $sql" >&2; exit 66; }
# The password travels in the environment: an argument of awk or sed would show in ps.
section() {
  MAIL_DB_PASSWORD=$MAIL_DB_PASSWORD awk -v want="$1" '
    /^-- @phase /{ on = (want == "all" || $3 == want); next }
    on { gsub(/@@MAIL_DB_PASSWORD@@/, ENVIRON["MAIL_DB_PASSWORD"]); print }
  ' "$sql"
}
render() {
  echo 'SET SESSION sql_log_bin = 0;'
  echo 'SET SESSION lock_wait_timeout = 5;'
  section "$phase"
}
root=${MYSQL_ROOT_PASSWORD:?falta MYSQL_ROOT_PASSWORD}
case "$root" in
  *[!A-Za-z0-9._~-]*)
    echo "MYSQL_ROOT_PASSWORD tiene caracteres que no van en un archivo de opciones de MySQL" >&2
    exit 64
    ;;
esac
umask 077
options=$(mktemp)
trap 'rm -f "$options"' EXIT
printf '[client]\npassword=%s\n' "$root" > "$options"
render | mysql --defaults-extra-file="$options" -uroot ${host:+-h "$host"} --batch
