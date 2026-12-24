#!/bin/sh
# Encrypted backup of the database (specs/008-c4-exposicion: research.md R15 to R17, contracts/console.md).
# BACKUP_TEST_* and the timing variables without documentation in .env exist for backend/api/scripts/backup-check.sh.
set -eu
umask 077

usage='uso: backup.sh loop | once [--reason nightly|pre-deploy|manual] [--drill] | status | deploy-begin | deploy-end | drill-discard <id> | probe-destination'

SPOOL=${BACKUP_SPOOL_DIR:-/spool}
STATE=${BACKUP_STATE_DIR:-/state}
WORK=$SPOOL/work
PENDING=$SPOOL/pending
DRILL=$SPOOL/drill
LOCKS=$SPOOL/.lock
DEPLOY_MARK=$SPOOL/.deploying
VERIFIED_TABLES=/usr/local/share/backup/verified-tables.txt

DB_HOST=${DB_HOST:-mysql}
DB_USER=${DB_USER:-taller_backup}
DATABASE=${DB_DATABASE:-taller}
EPHEMERAL='sessions cache cache_locks jobs mail_jobs failed_jobs'

PREFIX=${BACKUP_S3_PREFIX:-taller}
SPOOL_MAX_MIB=${BACKUP_SPOOL_MAX_MIB:-2048}
BACKUP_TIME=${BACKUP_TIME:-06:00}
UPLOAD_RETRIES=${BACKUP_UPLOAD_RETRIES:-3}
LOCK_WAIT=${BACKUP_LOCK_WAIT_SECONDS:-900}
LOCK_STALE=${BACKUP_LOCK_STALE_SECONDS:-60}
RETRY_SECONDS=${BACKUP_RETRY_SECONDS:-900}
TICK_SECONDS=${BACKUP_TICK_SECONDS:-30}
POSTPONED=75

OPTIONS_FILE=''
GENERATION=''
BEAT_PID=''
DRILL_ID=${BACKUP_DRILL_ID:-manual}
STAGE=''
FAIL_CODE=1
FAIL_MESSAGE=''
RECORD_FAILURES=yes
REASON=manual

log() { printf 'backup: %s\n' "$*" >&2; }
now_utc() { date -u +%Y-%m-%dT%H:%M:%SZ; }
now_seconds() { date +%s; }
die_config() {
  log "$1"
  exit 64
}

# --- Lock: mkdir is atomic, and the image has no flock. Each holder takes the next generation directory, so
# taking over from a dead holder never renames or deletes a lock that another process may have just created.
# The holder touches "alive"; a lock not touched for LOCK_STALE seconds belongs to a container that died.

latest_generation() {
  highest=''
  for path in "$LOCKS"/*; do
    generation=${path##*/}
    case "$generation" in '' | *[!0-9]*) continue ;; esac
    if [ -z "$highest" ] || [ "$generation" -gt "$highest" ]; then highest=$generation; fi
  done
  echo "$highest"
}

generation_is_free() {
  [ -e "$LOCKS/$1/released" ] && return 0
  touched=$(stat -c %Y "$LOCKS/$1/alive" 2>/dev/null || stat -c %Y "$LOCKS/$1" 2>/dev/null) || return 0
  [ $(($(now_seconds) - touched)) -ge "$LOCK_STALE" ]
}

lock_is_held() {
  latest=$(latest_generation)
  [ -n "$latest" ] && ! generation_is_free "$latest"
}

try_lock() {
  mkdir -p "$LOCKS"
  if lock_is_held; then return 1; fi
  latest=$(latest_generation)
  mine=$((${latest:-0} + 1))
  mkdir "$LOCKS/$mine" 2>/dev/null || return 1
  touch "$LOCKS/$mine/alive"
  if [ "$(latest_generation)" != "$mine" ]; then
    rm -rf "${LOCKS:?}/$mine"
    return 1
  fi
  GENERATION=$mine
  for path in "$LOCKS"/*; do
    old=${path##*/}
    if [ "$old" -lt "$mine" ]; then rm -rf "${LOCKS:?}/$old"; fi
  done
  keep_lock_alive
}

keep_lock_alive() {
  interval=$((LOCK_STALE / 6))
  [ "$interval" -ge 1 ] || interval=1
  # $$ is still the holder inside the subshell: the beat stops with it, however it ends.
  (
    while kill -0 $$ 2>/dev/null; do
      touch "$LOCKS/$GENERATION/alive" 2>/dev/null || exit 0
      sleep "$interval"
    done
  ) >/dev/null 2>&1 &
  BEAT_PID=$!
}

acquire_lock() {
  deadline=$(($(now_seconds) + LOCK_WAIT))
  until try_lock; do
    [ "$(now_seconds)" -lt "$deadline" ] || return 1
    sleep 1
  done
}

own_lock() {
  [ -n "$GENERATION" ] && [ "$(latest_generation)" = "$GENERATION" ]
}

release_lock() {
  [ -n "$GENERATION" ] || return 0
  [ -z "$BEAT_PID" ] || kill "$BEAT_PID" 2>/dev/null || true
  touch "$LOCKS/$GENERATION/released" 2>/dev/null || true
  GENERATION=''
}

deploy_in_progress() {
  [ -e "$DEPLOY_MARK" ] && [ $(($(now_seconds) - $(stat -c %Y "$DEPLOY_MARK"))) -lt 1800 ]
}

# --- State and notices

json_text() {
  printf '%s' "$1" | tr '\n\t' '  ' | tr -d '\000-\037' | sed 's/\\/\\\\/g; s/"/\\"/g'
}

heartbeat() {
  [ -n "$1" ] || return 0
  # The URL carries the monitor's token: curl reads it from stdin, not from its arguments.
  printf 'url = "%s"\n' "$1" | curl -fsS -m 10 --retry 3 -o /dev/null -K - || log 'no se pudo avisar al monitor'
}

record_failure() {
  mkdir -p "$STATE"
  # A command that stopped the run on its own left its reason here: MySQL never prints the password.
  if [ -z "$FAIL_MESSAGE" ] && [ -n "$OPTIONS_FILE" ]; then
    FAIL_MESSAGE=$(grep -m 1 'ERROR' "$OPTIONS_FILE.errors" 2>/dev/null || true)
  fi
  [ -n "$FAIL_MESSAGE" ] || FAIL_MESSAGE='sin detalle: mirá los registros del servicio de respaldo'
  # On a full disk the text cannot be written: the file is left empty, and status reads that as a failure.
  if printf '{"at":"%s","reason":"%s","stage":"%s","message":"%s"}\n' \
    "$(now_utc)" "$REASON" "$STAGE" "$(json_text "$FAIL_MESSAGE")" >"$STATE/last-failure.json.tmp"; then
    mv "$STATE/last-failure.json.tmp" "$STATE/last-failure.json"
  else
    : >"$STATE/last-failure.json"
  fi
  log "FALLÓ la etapa $STAGE: ${FAIL_MESSAGE:-ver los mensajes anteriores}"
  heartbeat "${BACKUP_HEARTBEAT_FAIL_URL:-}"
}

on_exit() {
  status=$?
  trap - EXIT
  set +e
  if [ "$status" -ne 0 ] && [ -n "$STAGE" ]; then
    status=$FAIL_CODE
    if [ "$RECORD_FAILURES" = yes ]; then record_failure; else log "${FAIL_MESSAGE:-falló la etapa $STAGE}"; fi
  fi
  if own_lock; then rm -rf "${WORK:?}"; fi
  release_lock
  [ -z "$OPTIONS_FILE" ] || rm -f "$OPTIONS_FILE" "$OPTIONS_FILE.errors"
  exit "$status"
}

stage() {
  STAGE=$1
  FAIL_CODE=$2
  FAIL_MESSAGE=''
}

fail_stage() {
  FAIL_MESSAGE=$1
  exit 1
}

# --- MySQL

prepare_database_client() {
  password=${DB_PASSWORD:-}
  case "$password" in
    '' | *[!A-Za-z0-9._~-]*) die_config 'DB_PASSWORD falta o tiene caracteres fuera de [A-Za-z0-9._~-]' ;;
  esac
  OPTIONS_FILE=$(mktemp /tmp/mysql-options.XXXXXX)
  printf '[client]\npassword=%s\n' "$password" >"$OPTIONS_FILE"
}

db() {
  query_status=0
  mysql --defaults-extra-file="$OPTIONS_FILE" -h "$DB_HOST" -u "$DB_USER" -N -B "$@" 2>"$OPTIONS_FILE.errors" || query_status=$?
  cat "$OPTIONS_FILE.errors" >&2
  return "$query_status"
}

all_tables() {
  db -e "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = '$DATABASE' AND TABLE_TYPE = 'BASE TABLE' ORDER BY TABLE_NAME"
}

is_ephemeral() {
  case " $EPHEMERAL " in *" $1 "*) return 0 ;; *) return 1 ;; esac
}

verified_tables() {
  grep -v -E '^(#|!|$)' "$VERIFIED_TABLES"
}

# Writes "<kind><TAB>table<TAB>value" lines: row counts of every dumped table, checksums of the verified ones.
measure() {
  tables=$(all_tables)
  count_queries=''
  checksum_list=''
  verified=" $(verified_tables | tr '\n' ' ') "
  # Only the backup taken before a deploy may find a schema that does not have all of them yet.
  if [ "$REASON" != pre-deploy ] && [ -n "$tables" ]; then
    for table in $verified; do
      printf '%s\n' "$tables" | grep -qx "$table" || fail_stage "falta la tabla $table (está en verified-tables.txt)"
    done
  fi
  for table in $tables; do
    case "$table" in *[!A-Za-z0-9_]*) fail_stage "nombre de tabla inesperado: $table" ;; esac
    if is_ephemeral "$table"; then continue; fi
    count_queries="$count_queries SELECT '$table', COUNT(*) FROM \`$table\`;"
    case "$verified" in *" $table "*) checksum_list="$checksum_list${checksum_list:+, }\`$table\`" ;; esac
  done
  if [ -z "$count_queries" ]; then
    # Only a first deployment that stopped before migrating has nothing: any other empty database is a problem.
    [ "$REASON" = pre-deploy ] || fail_stage "la base $DATABASE no tiene tablas para respaldar"
    return 0
  fi
  db "$DATABASE" -e "$count_queries" >"$WORK/measure.tmp"
  sed "s/^/rows_$1	/" "$WORK/measure.tmp" >>"$WORK/measures.tsv"
  if [ -n "$checksum_list" ]; then
    db "$DATABASE" -e "CHECKSUM TABLE $checksum_list" >"$WORK/measure.tmp"
    sed "s/^$DATABASE\./checksum_$1	/" "$WORK/measure.tmp" >>"$WORK/measures.tsv"
  fi
}

# --- Dumps. mysqldump can exit 0 after failing, and a pipeline reports only its last command.

mysqldump_taller() {
  mysqldump --defaults-extra-file="$OPTIONS_FILE" -h "$DB_HOST" -u "$DB_USER" \
    --single-transaction --source-data=2 --no-tablespaces --skip-triggers --skip-masking-policies --hex-blob \
    --init-command='SET SESSION lock_wait_timeout=10' "$@"
}

logged_mysqldump() {
  status=0
  mysqldump_taller "$@" 2>"$WORK/dump.err" || status=$?
  echo "$status" >"$WORK/dump.status"
}

check_dump() {
  cat "$WORK/dump.err" >&2
  error=$(grep -m 1 'mysqldump: \(Error\|Got error\)' "$WORK/dump.err" || true)
  status=$(cat "$WORK/dump.status")
  [ -z "$error" ] || fail_stage "$error"
  [ "$status" = 0 ] || fail_stage "mysqldump salió con $status"
  case "$1" in
    *.zst) last_line=$(zstd -dc "$1" | tail -n 1) ;;
    *) last_line=$(tail -n 1 "$1") ;;
  esac
  case "$last_line" in
    '-- Dump completed'*) ;;
    *) fail_stage 'el volcado está cortado: falta la línea final de mysqldump' ;;
  esac
}

ignored_tables() {
  for table in $EPHEMERAL; do printf ' --ignore-table=%s.%s' "$DATABASE" "$table"; done
}

compressed_dump() {
  output=$1
  shift
  # shellcheck disable=SC2046 # one option per word
  logged_mysqldump "$@" | zstd -3 -q >"$output"
  check_dump "$output"
}

dump_main() {
  # shellcheck disable=SC2046 # one option per word
  compressed_dump "$WORK/dump.sql.zst" $(ignored_tables) "$DATABASE"
  if [ -n "${BACKUP_TEST_APPEND_SQL:-}" ]; then
    printf '%s\n' "$BACKUP_TEST_APPEND_SQL" | zstd -3 -q >>"$WORK/dump.sql.zst"
  fi
}

dump_structure() {
  existing=''
  tables=$(all_tables)
  for table in $tables; do
    if is_ephemeral "$table"; then existing="$existing $table"; fi
  done
  : >"$WORK/structure.sql"
  [ -n "$existing" ] || return 0
  # shellcheck disable=SC2086 # one table per word
  logged_mysqldump --no-data --set-gtid-purged=OFF "$DATABASE" $existing >"$WORK/structure.sql"
  check_dump "$WORK/structure.sql"
}

copy_ledger() {
  LEDGER_ROWS=''
  # Assigned first: inside a pipeline a failed query would read as "there is no ledger".
  tables=$(all_tables)
  printf '%s\n' "$tables" | grep -qx account_deletions || return 0
  db "$DATABASE" -e 'SELECT user_id, user_created_at, deleted_at FROM account_deletions ORDER BY user_id' >"$WORK/ledger.rows"
  { printf 'user_id\tuser_created_at\tdeleted_at\n' && cat "$WORK/ledger.rows"; } >"$WORK/ledger.tsv"
  LEDGER_ROWS=$(wc -l <"$WORK/ledger.rows" | tr -d ' ')
}

# --- Manifest. Every value is a number, null or a text restricted to characters that JSON does not escape.

binlog_coordinates() {
  zstd -dc "$WORK/dump.sql.zst" 2>/dev/null | head -n 100 |
    sed -n "s/^-- CHANGE REPLICATION SOURCE TO SOURCE_LOG_FILE='\([A-Za-z0-9._-]*\)', SOURCE_LOG_POS=\([0-9]*\);.*/\1 \2/p"
}

# The verified and ephemeral tables that this database does not have (yet), as a JSON list.
absent_tables() {
  tables=$(all_tables)
  separator=''
  printf '['
  for table in $(verified_tables) $EPHEMERAL; do
    if ! printf '%s\n' "$tables" | grep -qx "$table"; then
      printf '%s"%s"' "$separator" "$table"
      separator=', '
    fi
  done
  printf ']'
}

manifest_tables() {
  awk -F '\t' '
    function value(key) { return (key in values) && values[key] ~ /^[0-9]+$/ ? values[key] : "null" }
    {
      if (!($2 in seen)) { seen[$2] = 1; order[++count] = $2 }
      values[$1 SUBSEP $2] = $3
      if ($1 ~ /^checksum_/) verified[$2] = 1
    }
    END {
      for (i = 1; i <= count; i++) {
        t = order[i]
        line = sprintf("    \"%s\": { \"rows\": { \"before\": %s, \"after\": %s }", t, value("rows_before" SUBSEP t), value("rows_after" SUBSEP t))
        if (t in verified)
          line = line sprintf(", \"checksum\": { \"before\": %s, \"after\": %s }", value("checksum_before" SUBSEP t), value("checksum_after" SUBSEP t))
        print line " }" (i < count ? "," : "")
      }
    }' "$WORK/measures.tsv"
}

write_manifest() {
  coordinates=$(binlog_coordinates)
  [ -n "$coordinates" ] || fail_stage 'el volcado no trae la posición del binlog'
  server=$(db -e 'SELECT VERSION()')
  case "$server" in *[!A-Za-z0-9.+_-]*) fail_stage 'versión de servidor inesperada' ;; esac
  if [ -n "$LEDGER_ROWS" ]; then
    ledger="{ \"present\": true, \"rows\": $LEDGER_ROWS }"
  else
    ledger='{ "present": false, "rows": null }'
  fi
  absent=$(absent_tables)
  {
    printf '{\n  "format": 1,\n  "createdAt": "%s",\n  "server": "%s",\n  "database": "%s",\n  "reason": "%s",\n' \
      "$(now_utc)" "$server" "$DATABASE" "$REASON"
    printf '  "binlog": { "file": "%s", "position": %s },\n' "${coordinates% *}" "${coordinates#* }"
    printf '  "measuredAt": { "before": "%s", "after": "%s" },\n  "tables": {\n' "$MEASURED_BEFORE" "$MEASURED_AFTER"
    manifest_tables
    printf '  },\n  "absentTables": %s,\n  "ledger": %s\n}\n' "$absent" "$ledger"
  } >"$WORK/manifest.json"
}

# --- Seal and upload

seal() {
  name="taller-$(date -u +%Y%m%dT%H%M%SZ)-$(od -An -N4 -tx1 /dev/urandom | tr -d ' \n').tar.age"
  members='dump.sql.zst structure.sql manifest.json'
  [ -z "$LEDGER_ROWS" ] || members="$members ledger.tsv"
  recipients=''
  for recipient in $(printf '%s' "$BACKUP_AGE_RECIPIENTS" | tr ',' ' '); do
    recipients="$recipients -r $recipient"
  done
  # shellcheck disable=SC2086 # one member or option per word
  {
    status=0
    tar -C "$WORK" -cf - $members || status=$?
    echo "$status" >"$WORK/tar.status"
  } | age $recipients -o "$WORK/$name.part"
  [ "$(cat "$WORK/tar.status")" = 0 ] || fail_stage 'no se pudo armar el archivo a cifrar'
  mkdir -p "$PENDING" "$STATE"
  SEALED=$PENDING/$name
  mv "$WORK/$name.part" "$SEALED"
  SEALED_BYTES=$(stat -c %s "$SEALED")
  echo "$SEALED_BYTES" >"$STATE/last-sealed-bytes"
}

configure_destination() {
  export RCLONE_CONFIG=/dev/null
  export RCLONE_CONFIG_DEST_TYPE=s3 RCLONE_CONFIG_DEST_PROVIDER=Other
  export RCLONE_CONFIG_DEST_ENDPOINT="$BACKUP_S3_ENDPOINT"
  export RCLONE_CONFIG_DEST_REGION="$BACKUP_S3_REGION"
  export RCLONE_CONFIG_DEST_ACCESS_KEY_ID="$BACKUP_S3_ACCESS_KEY_ID"
  export RCLONE_CONFIG_DEST_SECRET_ACCESS_KEY="$BACKUP_S3_SECRET_ACCESS_KEY"
}

destination() {
  rclone "$@" --retries "$UPLOAD_RETRIES" --low-level-retries "$UPLOAD_RETRIES" --contimeout 15s
}

put_object() {
  destination copyto --no-check-dest --s3-no-check-bucket --s3-no-head "$1" "dest:$BACKUP_S3_BUCKET/$2"
}

object_of() {
  name=${1##*/}
  stamp=${name#taller-}
  echo "$PREFIX/$(echo "$stamp" | cut -c1-4)-$(echo "$stamp" | cut -c5-6)/$name"
}

# The local copy is removed only after the destination accepted it.
upload() {
  put_object "$1" "$(object_of "$1")" || return 1
  rm -f "$1"
}

upload_pending() {
  for waiting in "$PENDING"/*.tar.age; do
    [ -e "$waiting" ] || continue
    if upload "$waiting"; then
      log "subido lo que esperaba: ${waiting##*/}"
    else
      log "sigue sin salir: ${waiting##*/}"
    fi
  done
}

check_spool_space() {
  waiting=$(find "$PENDING" -type f -printf '%s\n' 2>/dev/null | awk '{ total += $1 } END { print total + 0 }')
  last=$(cat "$STATE/last-sealed-bytes" 2>/dev/null || echo 0)
  if [ $((waiting + 2 * last)) -gt $((SPOOL_MAX_MIB * 1048576)) ]; then
    fail_stage "no hay lugar en el spool: esperan $waiting bytes y el tope es de $SPOOL_MAX_MIB MiB; no se borra nada"
  fi
}

record_success() {
  manifest_sha=$1
  object=$2
  printf '{"at":"%s","reason":"%s","object":"%s","bytes":%s,"seconds":%s,"manifestSha256":"%s"}\n' \
    "$(now_utc)" "$REASON" "$(json_text "$object")" "$SEALED_BYTES" "$(($(now_seconds) - STARTED))" "$manifest_sha" \
    >"$STATE/last-success.json.tmp"
  mv "$STATE/last-success.json.tmp" "$STATE/last-success.json"
  rm -f "$STATE/last-failure.json"
  log "respaldo subido: $object ($SEALED_BYTES bytes)"
  heartbeat "${BACKUP_HEARTBEAT_URL:-}"
}

# --- Configuration

require_destination() {
  for variable in BACKUP_S3_ENDPOINT BACKUP_S3_REGION BACKUP_S3_BUCKET BACKUP_S3_ACCESS_KEY_ID BACKUP_S3_SECRET_ACCESS_KEY; do
    present=''
    eval "present=\${$variable:-}"
    [ -n "$present" ] || die_config "falta $variable"
  done
}

require_recipients() {
  [ -n "${BACKUP_AGE_RECIPIENTS:-}" ] || die_config 'falta BACKUP_AGE_RECIPIENTS'
  for recipient in $(printf '%s' "$BACKUP_AGE_RECIPIENTS" | tr ',' ' '); do
    case "$recipient" in
      age1*[!a-z0-9]*) die_config 'BACKUP_AGE_RECIPIENTS tiene una clave mal escrita' ;;
      age1*) ;;
      # Not echoed: it may be a private key pasted by mistake.
      *) die_config 'BACKUP_AGE_RECIPIENTS sólo admite claves públicas (age1...)' ;;
    esac
  done
}

require_numbers() {
  case "$SPOOL_MAX_MIB" in '' | *[!0-9]*) die_config 'BACKUP_SPOOL_MAX_MIB tiene que ser un número' ;; esac
  case "$BACKUP_TIME" in
    [01][0-9]:[0-5][0-9] | 2[0-3]:[0-5][0-9]) ;;
    *) die_config 'BACKUP_TIME tiene que ser HH:MM en UTC' ;;
  esac
}

# --- Subcommands

start_run() {
  trap on_exit EXIT
  trap 'exit 143' TERM INT HUP
  stage lock 3
  acquire_lock || fail_stage 'hay otro respaldo en curso y no terminó'
  rm -rf "${WORK:?}"
  mkdir -p "$WORK" "$PENDING" "$STATE"
  find "$DRILL" -type f -mmin +60 -delete 2>/dev/null || true
  find "$SPOOL" -maxdepth 1 -name '.discard-*' -mmin +60 -delete 2>/dev/null || true
}

# The unencrypted dump of restore-check.sh --pitr. Every file and process of a drill carries its id, so that
# drill-discard can end it from outside, whatever it was doing. It is not a backup: its failures are not recorded.
drill_discarded() {
  [ -e "$SPOOL/.discard-$DRILL_ID" ]
}

drill() {
  RECORD_FAILURES=no
  prepare_database_client
  start_run
  stage dump 1
  if deploy_in_progress; then
    log 'hay un despliegue en curso: repetí el simulacro cuando termine'
    STAGE=''
    exit "$POSTPONED"
  fi
  ! drill_discarded || fail_stage 'el simulacro se canceló'
  compressed_dump "$WORK/dump.sql.zst" "$DATABASE"
  sleep "${BACKUP_TEST_PAUSE_SECONDS:-0}"
  mkdir -p "$DRILL"
  mv "$WORK/dump.sql.zst" "$DRILL/$DRILL_ID.sql.zst"
  if drill_discarded; then
    rm -f "$DRILL/$DRILL_ID.sql.zst"
    fail_stage 'el simulacro se canceló'
  fi
  STAGE=''
  log "volcado del simulacro, SIN CIFRAR, en $DRILL/$DRILL_ID.sql.zst"
}

drill_processes() {
  for path in /proc/[0-9]*; do
    if tr '\0' '\n' 2>/dev/null <"$path/environ" | grep -qx "BACKUP_DRILL_ID=$1"; then
      echo "${path#/proc/}"
    fi
  done
}

drill_discard() {
  case "$1" in '' | *[!A-Za-z0-9._-]*) die_config "$usage" ;; esac
  mkdir -p "$SPOOL"
  : >"$SPOOL/.discard-$1"
  attempts=0
  processes=$(drill_processes "$1")
  while [ -n "$processes" ]; do
    [ "$attempts" -lt 30 ] || { log 'el volcado del simulacro no terminó'; exit 1; }
    # shellcheck disable=SC2086 # one process id per word
    kill $processes 2>/dev/null || true
    attempts=$((attempts + 1))
    sleep 1
    processes=$(drill_processes "$1")
  done
  rm -f "$DRILL/$1.sql.zst"
}

once() {
  require_destination
  require_recipients
  require_numbers
  configure_destination
  prepare_database_client
  start_run
  # Checked under the lock: deploy-begin leaves the mark and then waits for the lock, so they cannot cross.
  if [ "$REASON" = nightly ] && deploy_in_progress; then
    log 'hay un despliegue en curso: el respaldo nocturno se posterga'
    STAGE=''
    exit "$POSTPONED"
  fi
  STARTED=$(now_seconds)
  upload_pending
  stage space 4
  check_spool_space
  stage measure 1
  : >"$WORK/measures.tsv"
  MEASURED_BEFORE=$(now_utc)
  measure before
  stage dump 1
  dump_main
  sleep "${BACKUP_TEST_PAUSE_SECONDS:-0}"
  dump_structure
  stage ledger 1
  copy_ledger
  stage measure 1
  measure after
  MEASURED_AFTER=$(now_utc)
  stage manifest 1
  write_manifest
  manifest_sha=$(sha256sum "$WORK/manifest.json" | cut -d ' ' -f 1)
  stage encrypt 1
  seal
  stage upload 2
  own_lock || fail_stage 'otro proceso tomó el cerrojo: la copia queda en el spool'
  object=$(object_of "$SEALED")
  upload "$SEALED" || fail_stage "el destino no aceptó la copia; queda en $PENDING"
  stage record 1
  record_success "$manifest_sha" "$object"
  STAGE=''
}

# A container that died mid-run leaves the compressed but unencrypted dump behind.
discard_leftovers() {
  (
    trap on_exit EXIT
    acquire_lock || exit 0
    rm -rf "${WORK:?}" "${DRILL:?}"
  )
}

next_daily_run() {
  at=$(date -u -d "$(date -u +%Y-%m-%d) $BACKUP_TIME" +%s)
  [ "$at" -gt "$(now_seconds)" ] || at=$((at + 86400))
  echo "$at"
}

recent_success() {
  [ -e "$STATE/last-success.json" ] &&
    [ $(($(now_seconds) - $(stat -c %Y "$STATE/last-success.json"))) -lt 93600 ]
}

loop() {
  require_destination
  require_recipients
  require_numbers
  child=''
  trap '[ -z "$child" ] || kill "$child" 2>/dev/null; exit 0' TERM INT HUP
  discard_leftovers
  if recent_success; then next=$(next_daily_run); else next=$(now_seconds); fi
  failures=0
  while :; do
    if [ "$(now_seconds)" -ge "$next" ] && ! deploy_in_progress; then
      "$0" once --reason nightly &
      child=$!
      result=0
      wait "$child" || result=$?
      child=''
      if [ "$result" -eq "$POSTPONED" ]; then
        :
      elif [ "$result" -ne 0 ] && [ "$failures" -lt 4 ]; then
        failures=$((failures + 1))
        next=$(($(now_seconds) + RETRY_SECONDS))
        log "reintento $failures de 4 en $RETRY_SECONDS segundos"
      else
        failures=0
        next=$(next_daily_run)
      fi
    fi
    sleep "$TICK_SECONDS" &
    child=$!
    wait "$child" || true
    child=''
  done
}

deploy_begin() {
  touch "$DEPLOY_MARK"
  deadline=$(($(now_seconds) + LOCK_WAIT))
  while lock_is_held; do
    if [ "$(now_seconds)" -ge "$deadline" ]; then
      rm -f "$DEPLOY_MARK"
      log 'el respaldo en curso no terminó: no se despliega'
      exit 3
    fi
    sleep 1
  done
}

# One line per datum that exists, for docker/public.sh status: nothing to report prints nothing.
status() {
  if [ -s "$STATE/last-success.json" ]; then printf 'success %s\n' "$(cat "$STATE/last-success.json")"; fi
  if [ -s "$STATE/last-failure.json" ]; then
    printf 'failure %s\n' "$(cat "$STATE/last-failure.json")"
  elif [ -e "$STATE/last-failure.json" ]; then
    printf 'failure {"at":"%s","reason":"","stage":"record","message":"el registro del fallo quedó vacío: ¿se llenó el disco?"}\n' \
      "$(date -u -r "$STATE/last-failure.json" +%Y-%m-%dT%H:%M:%SZ)"
  fi
  if [ -s "$STATE/restore-checks.log" ]; then printf 'restore %s\n' "$(tail -n 1 "$STATE/restore-checks.log")"; fi
}

# A direct request for one object: without --no-traverse rclone lists first, and a credential that cannot
# list would look as if it could neither read nor delete.
on_probe_object() {
  operation=$1
  rclone "$operation" "dest:$BACKUP_S3_BUCKET" --files-from-raw "$PROBE_LIST" --no-traverse --s3-no-head-object \
    --retries 1 --low-level-retries 1 --contimeout 15s
}

expect_accepted() {
  if "$@" >/dev/null 2>"$PROBE_ERRORS"; then
    echo "ok    $CAPABILITY: el destino lo acepta"
  else
    echo "FALLO $CAPABILITY: tendría que funcionar"
    cat "$PROBE_ERRORS" >&2
    PROBE_FAILED=1
  fi
}

expect_rejected() {
  if "$@" >/dev/null 2>"$PROBE_ERRORS"; then
    echo "FALLO $CAPABILITY: la credencial del host puede, y no debería"
    PROBE_FAILED=1
  elif grep -q -E 'StatusCode: 40[13]' "$PROBE_ERRORS"; then
    echo "ok    $CAPABILITY: rechazado"
  else
    echo "FALLO $CAPABILITY: no se pudo comprobar"
    cat "$PROBE_ERRORS" >&2
    PROBE_FAILED=1
  fi
}

probe_destination() {
  require_destination
  configure_destination
  work=$(mktemp -d /tmp/probe.XXXXXX)
  trap 'rm -rf "$work"' EXIT
  object="$PREFIX/probe/$(od -An -N8 -tx1 /dev/urandom | tr -d ' \n')"
  echo "$object" >"$work/list"
  echo probe >"$work/object"
  PROBE_LIST=$work/list
  PROBE_ERRORS=$work/errors
  PROBE_FAILED=0
  UPLOAD_RETRIES=1
  CAPABILITY=escribir
  expect_accepted put_object "$work/object" "$object"
  CAPABILITY=leer
  expect_rejected on_probe_object cat
  CAPABILITY=listar
  expect_rejected destination lsf "dest:$BACKUP_S3_BUCKET/$PREFIX/probe"
  CAPABILITY=borrar
  expect_rejected on_probe_object delete
  CAPABILITY=sobrescribir
  expect_accepted put_object "$work/object" "$object"
  echo "Con la credencial de lectura, comprobá que $object tiene dos versiones."
  [ "$PROBE_FAILED" = 0 ] || exit 70
}

command=${1:-}
[ $# -eq 0 ] || shift
case "$command" in
  once)
    is_drill=no
    while [ $# -gt 0 ]; do
      case "$1" in
        --drill) is_drill=yes; shift ;;
        --reason)
          [ $# -ge 2 ] || die_config "$usage"
          case "$2" in nightly | pre-deploy | manual) REASON=$2 ;; *) die_config "$usage" ;; esac
          shift 2
          ;;
        *) die_config "$usage" ;;
      esac
    done
    if [ "$is_drill" = yes ]; then drill; else once; fi
    ;;
  loop) loop ;;
  status) status ;;
  deploy-begin) deploy_begin ;;
  deploy-end) rm -f "$DEPLOY_MARK" ;;
  drill-discard) drill_discard "${1:-}" ;;
  probe-destination) probe_destination ;;
  *) die_config "$usage" ;;
esac
