#!/bin/sh
# End to end check of the backup image and of restore-check.sh (FR-034 to FR-042), against a local S3 and a MySQL
# with the real schema and made up data. It creates its own Compose project and removes it.
#   sh backend/api/scripts/backup-check.sh
# BACKUP_CHECK_PROJECT, BACKUP_CHECK_WEB_PORT and BACKUP_CHECK_COMPOSE_OVERRIDE (one more -f) are optional.
set -eu
cd "$(dirname "$0")/../../.."

project=${BACKUP_CHECK_PROJECT:-taller-backup-check-$$}
case "$project" in
  taller-rust-go | taller-publico)
    echo "backup-check: no corre sobre el proyecto real «$project»" >&2
    exit 64
    ;;
esac
web_port=${BACKUP_CHECK_WEB_PORT:-18870}
for command in docker curl od perl; do
  command -v "$command" >/dev/null || { echo "backup-check: falta $command" >&2; exit 1; }
done

unset COMPOSE_PROJECT_NAME COMPOSE_FILE COMPOSE_PROFILES COMPOSE_ENV_FILES
for variable in $(env | sed -n 's/^\(BACKUP_S3_[A-Z_]*\|BACKUP_AGE_RECIPIENTS\|BACKUP_HEARTBEAT[A-Z_]*\|BACKUP_TIME\|BACKUP_SPOOL_MAX_MIB\|BACKUP_TEST_[A-Z_]*\|DB_DATABASE\)=.*/\1/p'); do
  unset "$variable"
done

work=$(mktemp -d)
chmod 700 "$work"
tool=$project-tool
victim=$project-victim
tls=$project-tls
tls_port=$((web_port + 1))
restore_prefix=$project-restore
backup_image=$project-backup:test
php_image=$project-php:test
started_at=$(date +%s)
failures=0

secret() { od -An -N24 -tx1 /dev/urandom | tr -d ' \n'; }

compose() {
  compose_of "$project" "$@"
}
compose_of() {
  compose_project=$1
  shift
  docker compose -p "$compose_project" --env-file "$work/env" -f compose.yaml -f docker/compose.public.yaml \
    -f docker/compose.backup-test.yaml ${BACKUP_CHECK_COMPOSE_OVERRIDE:+-f "$BACKUP_CHECK_COMPOSE_OVERRIDE"} "$@"
}

cleanup() {
  status=$?
  trap - EXIT
  set +e
  docker rm -f "$tool" "$victim" "$tls" >/dev/null 2>&1
  for leftover in $(docker ps -aq --filter "name=^$restore_prefix-"); do docker rm -f -v "$leftover" >/dev/null 2>&1; done
  for leftover in $(docker network ls -q --filter "name=^$restore_prefix-"); do docker network rm "$leftover" >/dev/null 2>&1; done
  for owned in "$project" "$project-recovered" "$project-rewound"; do
    compose_of "$owned" down -v --remove-orphans >/dev/null 2>&1
    docker image rm "$owned-migrate" >/dev/null 2>&1
  done
  docker volume rm "$project-old-mysql" "$project-cut-mysql" >/dev/null 2>&1
  docker image rm "$backup_image" "$php_image" >/dev/null 2>&1
  rm -rf "$work"
  echo "backup-check: $(($(date +%s) - started_at)) s"
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT TERM HUP

ok() { echo "ok    $1"; }
fail() {
  echo "FALLA $1"
  [ ! -s "$work/out" ] || sed 's/^/      | /' "$work/out" | tail -n 15
  failures=$((failures + 1))
}
# check <description> <command...>: passes when the command succeeds.
check() {
  description=$1
  shift
  if "$@"; then ok "$description"; else fail "$description"; fi
}
# exits <code> <description> <command...>: leaves the output of the command in $work/out.
exits() {
  expected=$1 description=$2
  shift 2
  actual=0
  "$@" >"$work/out" 2>&1 || actual=$?
  if [ "$actual" = "$expected" ]; then ok "$description"; else fail "$description (salió con $actual, se esperaba $expected)"; fi
}
said() { grep -q -- "$1" "$work/out"; }
not() { ! "$@"; }
equals() { [ "$1" = "$2" ]; }

root_sql() {
  compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot -N -B'
}

# --- The backup container that the cases share

backup_sh() { docker exec "$tool" backup.sh "$@"; }
in_tool() { docker exec -i "$tool" sh -c "$1"; }
once_with() {
  # once_with <VARIABLE=value> <arguments of once...>
  setting=$1
  shift
  docker exec -e "$setting" "$tool" backup.sh once "$@"
}
# The way docker/public.sh calls it: every subcommand in a new container.
in_new_container() { compose run --rm --no-deps -T --entrypoint backup.sh backup "$@"; }

s3() { compose exec -T s3 "$@"; }
objects() { s3 find "/data/$bucket" -type f -name '*.tar.age' 2>/dev/null | sort; }
object_count() { objects | wc -l | tr -d ' '; }
newest_object() { s3 sh -c "find /data/$bucket -type f -name '*.tar.age' | xargs ls -t | head -n 1" | tr -d '\r'; }
beats() { compose logs --no-log-prefix beat 2>/dev/null | grep -c "beat /$1\$" || true; }
pending_count() { in_tool 'find /spool/pending -type f 2>/dev/null | wc -l' | tr -d ' '; }
work_is_empty() { in_tool '[ ! -e /spool/work ] || [ -z "$(ls -A /spool/work)" ]'; }
lock_generation_alive() {
  in_tool 'g=$(ls /spool/.lock 2>/dev/null | sort -n | tail -n 1); [ -n "$g" ] && [ ! -e /spool/.lock/$g/released ]'
}
wait_until() {
  # wait_until <seconds> <command...>
  limit=$(($(date +%s) + $1))
  shift
  until "$@" >/dev/null 2>&1; do
    [ "$(date +%s)" -lt "$limit" ] || return 1
    sleep 1
  done
}

# Brings the object to the tool container and decrypts it into /tmp/open.
open_object() {
  s3 cat "$1" | in_tool 'cat >/tmp/object'
  in_tool 'rm -rf /tmp/open && mkdir /tmp/open'
  docker exec -i "$tool" age -d -i - -o /tmp/open/set.tar /tmp/object <"$work/identity" &&
    in_tool 'cd /tmp/open && tar -xf set.tar && rm set.tar'
}
member() { in_tool "cat /tmp/open/$1"; }
# manifest <JSON path>: the value in the manifest of the opened object, read by MySQL's JSON functions.
manifest() {
  echo "SELECT JSON_UNQUOTE(JSON_EXTRACT(CONVERT(X'$(member manifest.json | od -An -v -tx1 | tr -d ' \n')' USING utf8mb4), '$1'))" |
    root_sql
}

# --- Setup

{
  echo "APP_KEY=base64:$(head -c 32 /dev/urandom | base64)"
  for name in MYSQL_PASSWORD MYSQL_ROOT_PASSWORD LOG_HMAC_KEY EXECUTOR_TOKEN MAIL_DB_PASSWORD APP_DB_PASSWORD \
    RUNS_DB_PASSWORD MIGRATE_DB_PASSWORD BACKUP_DB_PASSWORD AUDIT_DB_PASSWORD BACKUP_S3_ACCESS_KEY_ID \
    BACKUP_S3_SECRET_ACCESS_KEY; do
    echo "$name=$(secret)"
  done
  cat <<ENV
EXECUTOR_DOCKER_GID=999
MAIL_REQUIRED=false
TALLER_DOMAIN=taller.example.test
ACME_CONTACT=ops@example.test
ACME_ACCEPT_TOS=yes
BACKUP_S3_ENDPOINT=http://s3:9000
BACKUP_S3_REGION=test-region
BACKUP_S3_BUCKET=taller-backup-test
BACKUP_HEARTBEAT_URL=http://beat:8001/ok
BACKUP_HEARTBEAT_FAIL_URL=http://beat:8001/fail
BACKUP_TEST_IMAGE=$backup_image
BACKUP_TEST_PHP_IMAGE=$php_image
BACKUP_TEST_WEB_PORT=$web_port
ENV
} >"$work/env"
value_of() { sed -n "s/^$1=//p" "$work/env"; }
bucket=$(value_of BACKUP_S3_BUCKET)

# Placeholder until the image that generates the real key is built.
echo 'BACKUP_AGE_RECIPIENTS=age1placeholder' >>"$work/env"
check 'la configuración de los tres archivos es válida' compose config -q
echo 'construyendo las imágenes…'
compose build backup migrate php >"$work/out" 2>&1 || { fail 'build'; exit 1; }

docker run --rm --network none --entrypoint age-keygen "$backup_image" >"$work/identity" 2>/dev/null
docker run --rm --network none --entrypoint age-keygen "$backup_image" >"$work/other-identity" 2>/dev/null
recipient=$(docker run --rm -i --network none --entrypoint age-keygen "$backup_image" -y <"$work/identity")
sed -i.bak "s/^BACKUP_AGE_RECIPIENTS=.*/BACKUP_AGE_RECIPIENTS=$recipient/" "$work/env"

echo 'levantando mysql, el S3 local, el latido y la API…'
compose up -d --wait mysql s3 beat >"$work/out" 2>&1 || { fail 'up'; exit 1; }
compose up -d --wait php >"$work/out" 2>&1 || { fail 'up php (migraciones)'; exit 1; }

# The accounts and their privileges are the real ones: grants-users and grants applied docker/mysql/db-grants.sql
# on the way to php. The invented data hangs from real exercises.
{
  cat <<'SQL'
USE taller;
INSERT INTO users (id, name, email, password, email_verified_at, created_at, updated_at) VALUES
  (1, 'Ana', 'ana@example.test', 'x', NOW(3), '2026-01-01 10:00:00.000', NOW(3)),
  (2, 'Beto', 'beto@example.test', 'x', NOW(3), '2026-01-02 10:00:00.000', NOW(3)),
  (3, 'Ceci', 'ceci@example.test', 'x', NOW(3), '2026-01-03 10:00:00.000', NOW(3));
INSERT INTO invitations (email, delivery, token_hash, expires_at, created_at, updated_at) VALUES
  ('uno@example.test', 'link', REPEAT('a', 64), NOW(3) + INTERVAL 1 DAY, NOW(3), NOW(3)),
  ('dos@example.test', 'link', REPEAT('b', 64), NOW(3) + INTERVAL 1 DAY, NOW(3), NOW(3));
INSERT INTO exercise_progress (user_id, exercise_id, created_at, updated_at)
  SELECT 1, id, NOW(3), NOW(3) FROM exercises ORDER BY id LIMIT 4;
INSERT INTO account_deletions (user_id, user_created_at, deleted_at) VALUES
  (3, '2026-01-03 10:00:00.000', '2026-02-01 00:00:00.000'),
  (90, '2026-01-04 10:00:00.000', '2026-02-02 00:00:00.000');
INSERT INTO sessions (id, payload, last_activity) VALUES ('seeded-1', 'x', UNIX_TIMESTAMP()), ('seeded-2', 'x', UNIX_TIMESTAMP());
INSERT INTO cache (`key`, value, expiration) VALUES ('seeded', 'x', UNIX_TIMESTAMP() + 600);
SQL
} | root_sql >"$work/out" 2>&1 || { fail 'datos inventados'; exit 1; }

compose run -d --name "$tool" --no-deps --entrypoint sleep backup infinity >"$work/out" 2>&1 || { fail 'contenedor'; exit 1; }

echo '--- (a) una corrida'
exits 0 'once sale con 0' backup_sh once
check 'hay un objeto en el destino' equals "$(object_count)" 1
first=$(newest_object)
check 'el nombre tiene la forma taller/AAAA-MM/taller-AAAAMMDDTHHMMSSZ-<8 hex>.tar.age' \
  sh -c "echo '$first' | grep -Eq '/$bucket/taller/[0-9]{4}-[0-9]{2}/taller-[0-9]{8}T[0-9]{6}Z-[0-9a-f]{8}\.tar\.age\$'"
check 'el latido llegó una vez' equals "$(beats ok)" 1
s3 cat "$first" | in_tool 'cat >/tmp/object'
check 'sin la identidad, age no lo abre' not in_tool 'age -d /tmp/object >/dev/null 2>&1 </dev/null'
exits 1 'con otra clave, age no lo abre' sh -c "docker exec -i $tool age -d -i - /tmp/object <'$work/other-identity'"
check 'con la identidad, se abre' open_object "$first"
check 'el tar trae el volcado, la estructura, el libro y el manifiesto' \
  equals "$(in_tool 'ls /tmp/open | tr "\n" " "')" 'dump.sql.zst ledger.tsv manifest.json structure.sql '
check 'last-success.json nombra el objeto' in_tool "grep -q '\"object\":\"${first#/data/$bucket/}\"' /state/last-success.json"
check 'no queda nada en el spool' sh -c "[ $(pending_count) = 0 ]"
check 'no queda el directorio de trabajo' work_is_empty

echo '--- (b) el manifiesto, el volcado y el libro'
check 'format es 1' equals "$(manifest '$.format')" 1
check 'la posición del binlog está' sh -c "echo '$(manifest '$.binlog.file') $(manifest '$.binlog.position')' | grep -Eq '^binlog\.[0-9]+ [0-9]+\$'"
check 'users: 3 filas antes y después' equals "$(manifest '$.tables.users.rows.before') $(manifest '$.tables.users.rows.after')" '3 3'
check 'exercise_progress: 4 filas' equals "$(manifest '$.tables.exercise_progress.rows.before')" 4
check 'users tiene huella' sh -c "echo '$(manifest '$.tables.users.checksum.before')' | grep -Eq '^[0-9]+\$'"
dumped_tables=$(echo "SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = 'taller' AND TABLE_TYPE = 'BASE TABLE'
  AND TABLE_NAME NOT IN ('sessions', 'cache', 'cache_locks', 'jobs', 'mail_jobs', 'failed_jobs')" | root_sql)
check 'están todas las tablas del volcado' equals "$(manifest "\$.tables" | grep -o '"rows"' | wc -l | tr -d ' ')" "$dumped_tables"
check 'no hay tablas ausentes' equals "$(manifest '$.absentTables')" '[]'
check 'el libro está, con 2 filas' equals "$(manifest '$.ledger.present') $(manifest '$.ledger.rows')" 'true 2'
in_tool 'zstd -dc /tmp/open/dump.sql.zst >/tmp/open/dump.sql'
check 'el volcado trae CHANGE REPLICATION SOURCE TO' in_tool 'grep -q "^-- CHANGE REPLICATION SOURCE TO SOURCE_LOG_FILE" /tmp/open/dump.sql'
check 'ledger.tsv tiene el encabezado y las fechas en UTC' equals "$(member ledger.tsv | head -n 2)" \
  "$(printf 'user_id\tuser_created_at\tdeleted_at\n3\t2026-01-03 10:00:00.000\t2026-02-01 00:00:00.000')"

echo '--- (c) las tablas efímeras'
for table in sessions cache cache_locks jobs mail_jobs failed_jobs; do
  check "$table: estructura sí, datos no" in_tool "grep -q 'CREATE TABLE \`$table\`' /tmp/open/structure.sql &&
    ! grep -q -E '(CREATE TABLE|INSERT INTO) \`$table\`' /tmp/open/dump.sql &&
    ! grep -q 'INSERT INTO \`$table\`' /tmp/open/structure.sql"
done

echo '--- las tablas de usuarios están verificadas o excluidas'
listed=$(sed -n 's/^!\{0,1\}\([a-z_]*\).*/\1/p' docker/backup/verified-tables.txt | grep .)
user_tables="users $(grep -o "UserTable::[a-z]*('[a-z_]*'" backend/api/app/Accounts/UserTables.php | cut -d "'" -f 2 | tr '\n' ' ')"
check 'UserTables.php se leyó' sh -c "[ $(echo "$user_tables" | wc -w) -ge 15 ]"
for table in $user_tables; do
  echo "$listed" | grep -qx "$table" || { : >"$work/out"; fail "$table no está en verified-tables.txt ni excluida"; }
done
schema=$(echo "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = 'taller'" | root_sql)
for table in $listed; do
  echo "$schema" | grep -qx "$table" || { : >"$work/out"; fail "verified-tables.txt nombra $table, que no existe"; }
done
ok 'verified-tables.txt cubre UserTables.php'

echo '--- un volcado cortado o con errores nunca se sella'
fake_dump() {
  printf '#!/bin/sh\n%s\n' "$1" >"$work/mysqldump"
  chmod 755 "$work/mysqldump"
}
for case_name in cortado fallido silencioso; do
  case "$case_name" in
    cortado) fake_dump '/usr/bin/mysqldump "$@" | head -c 2000' ;;
    fallido) fake_dump '/usr/bin/mysqldump "$@"; exit 2' ;;
    silencioso) fake_dump '/usr/bin/mysqldump "$@"; echo "mysqldump: Error: Binlogging on server not active" >&2' ;;
  esac
  before=$(object_count) ok_beats=$(beats ok)
  exits 1 "volcado $case_name: once sale con 1" compose run --rm --no-deps -T -v "$work/mysqldump:/usr/local/bin/mysqldump:ro" backup once
  check "volcado $case_name: nada sube, nada queda pendiente y no hay latido" \
    equals "$(object_count) $(pending_count) $(beats ok)" "$before 0 $ok_beats"
  check "volcado $case_name: queda anotada la etapa dump" in_tool 'grep -q "\"stage\":\"dump\"" /state/last-failure.json'
done

echo '--- (d) y (f) el destino caído'
compose stop s3 >/dev/null 2>&1
ok_beats=$(beats ok) fail_beats=$(beats fail)
exits 2 'con el destino caído, once sale con 2' backup_sh once
check 'el cifrado queda en el spool' equals "$(pending_count)" 1
waiting=$(in_tool 'ls /spool/pending')
check 'queda anotada la etapa upload' in_tool 'grep -q "\"stage\":\"upload\"" /state/last-failure.json'
check 'no hubo latido de éxito' equals "$(beats ok)" "$ok_beats"
check 'sí hubo latido de fallo' equals "$(beats fail)" "$((fail_beats + 1))"

echo '--- (e) el spool sin lugar'
in_tool 'dd if=/dev/zero of=/spool/pending/taller-20200101T000000Z-00000000.tar.age bs=1M count=2 2>/dev/null'
exits 4 'con el tope chico sale con 4' once_with BACKUP_SPOOL_MAX_MIB=1
check 'no borra lo que espera' equals "$(pending_count)" 2
in_tool 'rm -f /spool/pending/taller-20200101T000000Z-00000000.tar.age'

compose start s3 >/dev/null 2>&1
before=$(object_count)
exits 0 'con el destino de vuelta, once sale con 0' backup_sh once
check 'sube lo pendiente y la copia nueva' equals "$(object_count)" "$((before + 2))"
check 'lo pendiente está en el destino' sh -c "echo '$(objects | tr '\n' ' ')' | grep -q '$waiting'"
check 'el pendiente sube antes que la copia nueva' sh -c "[ \"\$(grep -n 'subido lo que esperaba' '$work/out' | cut -d: -f1)\" -lt \"\$(grep -n 'respaldo subido' '$work/out' | cut -d: -f1)\" ]"
check 'el spool quedó vacío' equals "$(pending_count)" 0
check 'el fallo anotado se borró' in_tool '[ ! -e /state/last-failure.json ]'
check 'el latido llegó' equals "$(beats ok)" "$((ok_beats + 1))"

echo '--- configuración inválida'
exits 64 'una clave privada como destinatario sale con 64' once_with BACKUP_AGE_RECIPIENTS=AGE-SECRET-KEY-1NOTAKEY
check 'sin repetirla en la salida' not said NOTAKEY

echo '--- el cerrojo'
once_with BACKUP_TEST_PAUSE_SECONDS=8 >"$work/first" 2>&1 &
first_run=$!
check 'la primera corrida tiene el cerrojo' wait_until 30 lock_generation_alive
exits 3 'una segunda corrida a la vez sale con 3' docker exec -e BACKUP_LOCK_WAIT_SECONDS=2 "$tool" backup.sh once
check 'la primera termina bien' wait "$first_run"

compose run -d --name "$victim" --no-deps -e BACKUP_TEST_PAUSE_SECONDS=300 backup once >/dev/null 2>&1
check 'la víctima llegó a volcar' wait_until 40 in_tool '[ -s /spool/work/dump.sql.zst ] && [ -e /spool/work/measures.tsv ]'
sleep 2
docker kill "$victim" >/dev/null
docker rm "$victim" >/dev/null
check 'el contenedor muerto dejó el volcado sin cifrar y el cerrojo' \
  sh -c "docker exec $tool sh -c '[ -e /spool/work/dump.sql.zst ]'"
exits 0 'la corrida siguiente toma el cerrojo abandonado' once_with BACKUP_LOCK_WAIT_SECONDS=60
check 'y no queda el volcado sin cifrar' work_is_empty

echo '--- (g) respaldo y despliegue no se solapan, cada subcomando en un contenedor nuevo'
rm -f "$work/finished"
{ once_with BACKUP_TEST_PAUSE_SECONDS=8 && : >"$work/finished"; } >"$work/first" 2>&1 &
first_run=$!
check 'hay un respaldo en curso' wait_until 30 lock_generation_alive
exits 0 'deploy-begin vuelve con 0' in_new_container deploy-begin
check 'y esperó a que termine el respaldo' sh -c "sleep 1; [ -e '$work/finished' ]"
wait "$first_run" || true
exits 75 'con la marca puesta, el respaldo nocturno se posterga' in_new_container once --reason nightly
exits 0 'el respaldo previo al despliegue corre igual' in_new_container once --reason pre-deploy
exits 0 'deploy-end' in_new_container deploy-end
check 'deploy-end borra la marca' in_tool '[ ! -e /spool/.deploying ]'

in_tool 'rm -f /state/last-success.json'
in_new_container deploy-begin >/dev/null 2>&1
before=$(object_count)
compose up -d --no-deps backup >"$work/out" 2>&1 || fail 'up backup'
sleep 6
check 'con la marca puesta, el bucle posterga' equals "$(object_count)" "$before"
in_new_container deploy-end >/dev/null 2>&1
grew() { [ "$(object_count)" -gt "$1" ]; }
check 'al borrarse la marca, corre' wait_until 60 grew "$before"
check 'y anota el éxito' wait_until 30 in_tool 'grep -q "\"reason\":\"nightly\"" /state/last-success.json'

echo '--- (h) el contenedor del servicio'
container=$(compose ps -q backup)
inspect() { docker inspect -f "$1" "$container"; }
check 'sin puertos' equals "$(inspect '{{len .HostConfig.PortBindings}}')" 0
check 'disco de sólo lectura' equals "$(inspect '{{.HostConfig.ReadonlyRootfs}}')" true
check 'cap_drop ALL' equals "$(inspect '{{.HostConfig.CapDrop}}')" '[ALL]'
check 'usuario no root' equals "$(inspect '{{.Config.User}}')" '999:999'
check 'sin el socket de Docker' not sh -c "docker inspect -f '{{range .Mounts}}{{.Source}} {{end}}' $container | grep -q docker.sock"

echo '--- los reintentos del bucle'
compose stop backup s3 >/dev/null 2>&1
in_tool 'rm -f /state/last-success.json'
fail_beats=$(beats fail)
compose start backup >/dev/null 2>&1
retried() { [ "$(beats fail)" -ge $((fail_beats + 2)) ]; }
check 'con el destino caído, el bucle reintenta' wait_until 60 retried
compose stop backup >/dev/null 2>&1
compose start s3 >/dev/null 2>&1
exits 0 'y lo acumulado sale cuando vuelve el destino' backup_sh once
check 'el spool quedó vacío' equals "$(pending_count)" 0

echo '--- status'
exits 0 'status sale con 0' in_new_container status
check 'una línea success con el JSON' said '^success {"at":".*"object":".*}$'
check 'sin failure ni restore cuando no existen' not grep -q -E '^(failure|restore) ' "$work/out"
in_tool 'printf "{\"at\":\"x\"}\n" >/state/last-failure.json; printf "vieja\n2026-01-01 completa 1 2 ok\n" >/state/restore-checks.log'
exits 0 'status con fallo y restauración' backup_sh status
check 'las líneas failure y restore' equals "$(grep -E '^(failure|restore) ' "$work/out")" \
  "$(printf 'failure {"at":"x"}\nrestore 2026-01-01 completa 1 2 ok')"
in_tool 'rm -f /state/last-failure.json /state/restore-checks.log /state/last-success.json'
exits 0 'sin nada que informar sale con 0' backup_sh status
check 'y no imprime nada' equals "$(cat "$work/out")" ''

echo '--- un fallo que no se pudo escribir, una tabla que falta y un MySQL que no responde'
in_tool ': >/state/last-failure.json'
exits 0 'status con el registro del fallo vacío' backup_sh status
check 'un archivo vacío es un fallo' said '^failure {.*"stage":"record".*vacío'
in_tool 'rm -f /state/last-failure.json'
echo 'RENAME TABLE taller.preferences TO taller.preferences_aside' | root_sql
exits 1 'sin una tabla verificada, el respaldo falla' backup_sh once
check 'y la nombra' said 'falta la tabla preferences'
exits 0 'antes de un despliegue esa tabla puede faltar' backup_sh once --reason pre-deploy
echo 'RENAME TABLE taller.preferences_aside TO taller.preferences' | root_sql
exits 1 'con la contraseña mal, el respaldo falla' once_with DB_PASSWORD=not-the-password-of-anyone
exits 0 'status después del fallo' backup_sh status
check 'dice la causa que dio MySQL' said '"stage":"measure".*ERROR 1045'
check 'sin la contraseña' not said 'not-the-password-of-anyone'
exits 0 'y la corrida siguiente limpia el fallo' backup_sh once

echo '--- (i) probe-destination'
kept=$(object_count)
exits 70 'contra un S3 sin permisos finos sale con 70' in_new_container probe-destination
for line in 'ok    escribir' 'FALLO leer' 'FALLO listar' 'FALLO borrar' 'ok    sobrescribir'; do
  check "informa: $line" said "^$line"
done
exits 70 'con una credencial rechazada sale con 70' docker exec -e BACKUP_S3_SECRET_ACCESS_KEY=wrong-secret-wrong-secret \
  "$tool" backup.sh probe-destination
for line in 'FALLO escribir' 'ok    leer: rechazado' 'ok    listar: rechazado' 'ok    borrar: rechazado'; do
  check "reconoce el rechazo: $line" said "^$line"
done
check 'no tocó las copias' equals "$(object_count)" "$kept"

# --- Restore

{
  for name in ENDPOINT REGION BUCKET ACCESS_KEY_ID SECRET_ACCESS_KEY; do
    echo "RESTORE_S3_$name=$(value_of "BACKUP_S3_$name")"
  done
} >"$work/read.env"

restore_shell=$(command -v dash || echo sh)
restore() {
  env RESTORE_PREFIX="$restore_prefix" RESTORE_DOCKER_NETWORK="${project}_backup-out" RESTORE_BACKUP_IMAGE="$backup_image" \
    RESTORE_PHP_IMAGE="${restore_php_image:-$php_image}" RESTORE_DB_MEMORY=1536m RESTORE_DB_TMPFS=768m \
    RESTORE_SESSION_URL="http://127.0.0.1:$web_port/api/session" ${restore_setting:-} \
    ${restore_wrapper:-} "$restore_shell" backend/api/scripts/restore-check.sh "$@"
}
full_restore() { restore --identity "$work/identity" --remote-env "$work/read.env" "$@"; }
relative() { echo "${1#/data/$bucket/taller/}"; }
new_object() {
  backup_sh once --reason pre-deploy >"$work/out" 2>&1 || { fail 'once'; return; }
  relative "$(newest_object)"
}

echo '--- restauración (a) completa'
backup_sh once >/dev/null 2>&1
exits 0 'restaura la copia más nueva' full_restore
check 'sin diferencias' said 'diferencias: 0$'
check 'reaplica el libro' said '1 cuenta borrada'
check 'y sube el contador de ids, con ALTER TABLE' said 'El próximo id de cuenta será 91'
check 'la línea de resultado' said "^[0-9-]\{10\} completa [1-9][0-9]* [0-9]* ok\$"
grep -E '^(tablas comparadas|[0-9-]{10} )' "$work/out" | sed 's/^/      | /'

granted=$(sed -n 's/^  grants=${RESTORE_TEST_GRANTS:-\(.*\)}$/\1/p' backend/api/scripts/restore-check.sh)
check 'la cuenta de la restauración tiene los permisos de taller_migrate' \
  grep -qF "GRANT $granted ON \`taller\`.* TO 'taller_migrate'@'%';" docker/mysql/db-grants.sql

check 'dice cuántas cuentas trae la copia' said '^cuentas en la copia: 3$'

echo '--- lectura.env como lo escribe la gente, y un listado que falla'
sed 's/=\(.*\)$/="\1"/' "$work/read.env" | awk '{ printf "%s\r\n", $0 }' >"$work/quoted.env"
exits 0 'con comillas y fin de línea de Windows' restore --identity "$work/identity" --remote-env "$work/quoted.env"
sed 's/^RESTORE_S3_SECRET_ACCESS_KEY=.*/RESTORE_S3_SECRET_ACCESS_KEY=wrong-secret/' "$work/read.env" >"$work/wrong.env"
exits 2 'con la credencial mal sale con 2' restore --identity "$work/identity" --remote-env "$work/wrong.env"
check 'y dice que no pudo listar' said 'no pude listar'
{ cat "$work/read.env"; echo 'RESTORE_S3_PREFIX=nothing-here'; } >"$work/elsewhere.env"
exits 2 'con un prefijo sin copias sale con 2' restore --identity "$work/identity" --remote-env "$work/elsewhere.env"
check 'y dice que no hay copias' said 'no hay copias'

echo '--- una copia fechada en el futuro'
future=2099-01/taller-20990101T000000Z-feedface.tar.age
s3 cat "$(newest_object)" >"$work/copy"
s3 sh -c "mkdir -p /data/$bucket/taller/2099-01 && cat >/data/$bucket/taller/$future" <"$work/copy"
exits 0 'se restaura como la más nueva' full_restore
check 'y avisa que su fecha es futura' said '^AVISO.*fecha futura.*20990101'
s3 rm "/data/$bucket/taller/$future"

echo '--- restauración: mutaciones'
good=$(relative "$(newest_object)")
tampered=2099-01/taller-20990101T000000Z-deadbeef.tar.age
s3 cat "/data/$bucket/taller/$good" >"$work/copy"
size=$(wc -c <"$work/copy" | tr -d ' ')
byte=$(od -An -j "$((size / 2))" -N1 -tu1 "$work/copy" | tr -d ' ')
# shellcheck disable=SC2059 # the format is the byte to write
printf "\\$(printf '%03o' $(((byte + 1) % 256)))" | dd of="$work/copy" bs=1 seek="$((size / 2))" conv=notrunc 2>/dev/null
s3 sh -c "mkdir -p /data/$bucket/taller/2099-01 && cat >/data/$bucket/taller/$tampered" <"$work/copy"
exits 2 'un byte cambiado: sale con 2' full_restore --object "$tampered"
s3 rm "/data/$bucket/taller/$tampered"

docker exec -e 'BACKUP_TEST_APPEND_SQL=DELETE FROM `invitations` LIMIT 1;' "$tool" backup.sh once >/dev/null 2>&1
exits 1 'una fila borrada del volcado: sale con 1' full_restore --object "$(relative "$(newest_object)")"
check 'y nombra la tabla' said '^DIFERENCIA invitations'

once_with BACKUP_TEST_PAUSE_SECONDS=10 >"$work/first" 2>&1 &
first_run=$!
wait_until 30 in_tool '[ -s /spool/work/dump.sql.zst ] && [ -e /spool/work/measures.tsv ]' || fail 'la corrida no llegó a la pausa'
sleep 2
echo "UPDATE taller.users SET name = 'Beto B.' WHERE id = 2" | root_sql
wait "$first_run" || fail 'once'
exits 0 '(c) una tabla que cambió durante el volcado no hace fallar' full_restore --object "$(relative "$(newest_object)")"
check 'y sale como no concluyente' said '^no concluyente users'

# RESTORE_TEST_GRANTS with the privileges of taller_app: the ALTER TABLE of the command is denied.
restore_setting='RESTORE_TEST_GRANTS=SELECT,INSERT,UPDATE,DELETE'
exits 3 'con los permisos de taller_app, reapply-deletions falla y la restauración también' full_restore --object "$good"
check 'porque no puede hacer el ALTER TABLE' said '1142 ALTER'
restore_setting=

restore_php_image=$backup_image
exits 3 'si reapply-deletions falla, la restauración falla' full_restore --object "$good"
check 'y la línea dice fallo' said ' completa [0-9]* [0-9]* fallo$'
restore_php_image=

echo 'RENAME TABLE taller.account_deletions TO taller.account_deletions_aside' | root_sql
without_ledger=$(new_object)
echo 'RENAME TABLE taller.account_deletions_aside TO taller.account_deletions' | root_sql
open_object "/data/$bucket/taller/$without_ledger"
check 'sin la tabla, ledger.present es false' equals "$(manifest '$.ledger.present')" false
check 'y no viaja ledger.tsv' in_tool '[ ! -e /tmp/open/ledger.tsv ]'
exits 0 'esa copia se restaura' full_restore --object "$without_ledger"
check 'y dice que no hay libro' said 'la copia no trae libro'

echo '--- una base a medio migrar (primer despliegue cortado)'
{
  echo 'CREATE DATABASE taller_half; CREATE DATABASE taller_empty;'
  echo "GRANT SELECT ON taller_half.* TO 'taller_backup'@'%'; GRANT SELECT ON taller_empty.* TO 'taller_backup'@'%';"
  echo 'CREATE TABLE taller_half.users LIKE taller.users; CREATE TABLE taller_half.cache LIKE taller.cache;'
  echo 'INSERT INTO taller_half.users SELECT * FROM taller.users;'
} | root_sql
exits 0 'pre-deploy vuelca lo que hay' once_with DB_DATABASE=taller_half --reason pre-deploy
half=$(relative "$(newest_object)")
open_object "/data/$bucket/taller/$half"
check 'mide las que existen' equals "$(manifest '$.tables.users.rows.before')" 3
check 'anota como ausentes las que faltan' in_tool 'grep -q "\"absentTables\": \[.*\"account_deletions\".*\"sessions\"" /tmp/open/manifest.json'
check 'users no figura como ausente' not sh -c "docker exec $tool sh -c 'grep absentTables /tmp/open/manifest.json' | grep -q '\"users\"'"
check 'ledger ausente' equals "$(manifest '$.ledger.present')" false
exits 0 'y se restaura sin diferencias' full_restore --object "$half"
exits 0 'pre-deploy con la base todavía vacía' once_with DB_DATABASE=taller_empty --reason pre-deploy
exits 1 'una base vacía fuera del despliegue es un fallo' once_with DB_DATABASE=taller_empty
exits 0 'la copia de una base vacía se restaura' full_restore
check 'y avisa que no trae ninguna cuenta' said '^AVISO: la copia no trae ninguna cuenta'

echo '--- uso de restore-check'
exits 64 'sin --identity sale con 64' restore --remote-env "$work/read.env"
restore_setting=COMPOSE_PROJECT_NAME=taller-publico
exits 64 'se niega con COMPOSE_PROJECT_NAME=taller-publico' full_restore
restore_setting=

echo '--- el proyecto real sólo es origen del simulacro, y pidiéndolo'
exits 64 'sin --allow-real-project se niega con taller-publico' restore --pitr --source-project taller-publico
check 'dice qué opción falta' said '--allow-real-project'
check 'y qué va a hacer el simulacro' said 'SIN CIFRAR que se borra al terminar y abre 20 sesiones'
exits 64 'la parte (a) no acepta la opción' full_restore --allow-real-project
exits 64 'ni un proyecto real como origen' full_restore --source-project taller-publico --allow-real-project
restore_setting=RESTORE_SESSION_URL=
exits 64 'en taller-publico pide --resolve' restore --pitr --source-project taller-publico --allow-real-project
# A docker that finds nothing: the guard is passed without ever looking at a real stack of this machine.
mkdir "$work/fake"
printf '#!/bin/sh\nexit 0\n' >"$work/fake/docker"
chmod 755 "$work/fake/docker"
restore_setting="PATH=$work/fake:$PATH RESTORE_SESSION_URL="
for real in taller-publico taller-rust-go; do
  exits 3 "con --allow-real-project, $real puede ser el origen" \
    restore --pitr --source-project "$real" --allow-real-project --resolve taller.example.test:443:127.0.0.1
  check 'y llega a buscar sus contenedores' said 'no tiene mysql y backup corriendo'
done
restore_setting=COMPOSE_PROJECT_NAME=taller-publico
exits 64 'COMPOSE_PROJECT_NAME real sigue rechazado' restore --pitr --source-project "$project" --allow-real-project
restore_setting=

echo '--- restauración (b), el simulacro'
in_tool 'rm -f /state/last-success.json'
compose up -d --no-deps backup >"$work/out" 2>&1 || fail 'up backup'
wait_until 60 in_tool '[ -e /state/last-success.json ]' || fail 'el bucle no corrió'
kept=$(object_count) ok_beats=$(beats ok)
exits 0 'el simulacro recupera las sesiones' restore --pitr --source-project "$project"
check 'la línea de resultado' said "^[0-9-]\{10\} pitr [1-9][0-9]* [0-9]* ok\$"
grep -E '^(sesiones|[0-9-]{10} )' "$work/out" | sed 's/^/      | /'
no_plaintext() { in_tool '[ -z "$(ls -A /spool/drill 2>/dev/null)" ]' && work_is_empty; }
# shellcheck disable=SC2120 # exits passes it the arguments
drill() { restore --pitr --source-project "$project" "$@"; }
check '(e) no queda el volcado sin cifrar' no_plaintext
check 'el simulacro no sube nada ni manda latido' equals "$(object_count) $(beats ok)" "$kept $ok_beats"
restore_setting=RESTORE_TEST_SKIP_BINLOG=1
exits 1 'sin aplicar el binlog, el simulacro falla' restore --pitr --source-project "$project"
restore_setting=
check '(e) tampoco queda después de un fallo' no_plaintext

echo '--- el simulacro por HTTPS: el nombre se resuelve a mano y el certificado se verifica'
docker run -d --name "$tls" --memory 128m -p "127.0.0.1:$tls_port:8443" --entrypoint sh "$backup_image" -c '
  cd /tmp && openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=taller.example.test \
    -addext subjectAltName=DNS:taller.example.test -keyout key.pem -out cert.pem 2>/dev/null &&
  exec openssl s_server -quiet -www -accept 8443 -cert cert.pem -key key.pem' >/dev/null
wait_until 30 docker exec "$tls" sh -c '[ -s /tmp/cert.pem ]' || fail 'el servidor TLS de prueba no arrancó'
docker exec "$tls" cat /tmp/cert.pem >"$work/cert.pem"
sleep 2
mkdir "$work/insecure"
echo insecure >"$work/insecure/.curlrc"
by_name="taller.example.test:$tls_port:127.0.0.1"
restore_setting="RESTORE_SESSION_URL= CURL_HOME=$work/insecure"
exits 3 'un certificado que no verifica corta el simulacro, aunque .curlrc diga insecure' drill --resolve "$by_name"
check 'y dice que es el certificado' said 'certificate'
restore_setting="RESTORE_SESSION_URL= CURL_CA_BUNDLE=$work/cert.pem"
exits 1 'con su autoridad, llega al nombre (que no crea sesiones)' drill --resolve "$by_name"
check 'y lo nota' said '^DIFERENCIA sessions'
restore_setting="RESTORE_SESSION_URL=http://127.0.0.1:$web_port/nothing"
exits 3 'una respuesta que no es 200 corta el simulacro' drill
check 'y dice cuál fue' said 'respondió 404'
restore_setting=
check 'sin volcado sin cifrar' no_plaintext

echo '--- el simulacro a la vez que un despliegue o un respaldo'
in_tool 'rm -f /state/last-failure.json'
in_new_container deploy-begin >/dev/null 2>&1
fail_beats=$(beats fail)
exits 3 'durante un despliegue no vuelca' drill
check 'y lo dice' said 'despliegue en curso'
check 'sin anotar un fallo del respaldo' in_tool '[ ! -e /state/last-failure.json ]'
check 'ni avisar al monitor' equals "$(beats fail)" "$fail_beats"
in_new_container deploy-end >/dev/null 2>&1
once_with BACKUP_TEST_PAUSE_SECONDS=8 >"$work/first" 2>&1 &
first_run=$!
wait_until 30 lock_generation_alive || fail 'el respaldo no tomó el cerrojo'
exits 0 'con un respaldo en curso, espera y pasa' drill
check 'y el respaldo termina bien' wait "$first_run"

echo '--- Ctrl+C en pleno volcado del simulacro'
# Ctrl+C signals the whole process group; a background job of a script ignores it unless it is reset.
cat >"$work/own-group" <<'PERL'
#!/usr/bin/env perl
$SIG{INT} = 'DEFAULT';
setpgrp(0, 0);
open my $file, '>', $ENV{PIDFILE} or die; print $file $$; close $file;
exec @ARGV;
PERL
chmod 755 "$work/own-group"
restore_wrapper=$work/own-group
restore_setting="PIDFILE=$work/pid RESTORE_TEST_DRILL_PAUSE=25"
drill >"$work/out" 2>&1 &
interrupted=$!
restore_wrapper=''
restore_setting=''
check 'el volcado sin cifrar existe' wait_until 60 in_tool '[ -s /spool/work/dump.sql.zst ]'
sleep 2
kill -s INT -- "-$(cat "$work/pid")" 2>/dev/null || fail 'el simulacro ya había terminado'
actual=0
wait "$interrupted" || actual=$?
check 'el simulacro interrumpido sale con 3' equals "$actual" 3
check 'no deja el volcado sin cifrar' no_plaintext
sleep 30
check 'ni aparece después' no_plaintext
exits 0 'y el cerrojo quedó libre' once_with BACKUP_LOCK_WAIT_SECONDS=5
check 'no quedan contenedores ni redes de restauración' equals \
  "$(docker ps -aq --filter "name=^$restore_prefix-")$(docker network ls -q --filter "name=^$restore_prefix-")" ''

echo '--- recuperar el taller de verdad: exportar en la máquina que tiene la clave'
# A password that only this run knows, so that the recovered taller can be signed in to.
password=$(secret)
hash=$(compose exec -T php php -r 'echo password_hash($argv[1], PASSWORD_BCRYPT, ["cost" => 12]);' "$password")
echo "UPDATE taller.users SET password = '$hash' WHERE id IN (1, 3)" | root_sql
# Account 3 is in the ledger of deletions and still in this database: the recovery has to delete it again.
exercise=$(echo 'SELECT exercise_id FROM taller.exercise_progress WHERE user_id = 1 ORDER BY exercise_id LIMIT 1' | root_sql)
# A session and a cache entry older than the copy, which the application keeps touching afterwards.
echo "INSERT INTO taller.sessions (id, payload, last_activity) VALUES ('before-the-copy', 'x', UNIX_TIMESTAMP());
  INSERT INTO taller.cache (\`key\`, value, expiration) VALUES ('before-the-copy', 'x', UNIX_TIMESTAMP() + 600);
  INSERT INTO taller.sessions (id, user_id, payload, last_activity) VALUES ('of-account-2', 2, 'x', UNIX_TIMESTAMP())" | root_sql
in_tool 'rm -f /state/last-success.json'
exits 0 'hay una copia de antes del desastre' backup_sh once
old_copy=$(relative "$(newest_object)")
# After that copy: account 2 is deleted, and a newer copy has it in its ledger.
echo "INSERT INTO taller.account_deletions SELECT id, created_at, NOW(3) FROM taller.users WHERE id = 2;
  DELETE FROM taller.users WHERE id = 2" | root_sql
sleep 1
exits 0 'y otra copia, posterior a una supresión' backup_sh once
sleep 1
# As if someone had started a new host before recovering: the newest copy has no ledger.
exits 0 'y la más nueva, de una base vacía' once_with DB_DATABASE=taller_empty --reason pre-deploy
between=${old_copy%-*}-ffffffff.tar.age
s3 sh -c "echo damaged >/data/$bucket/taller/$between"
exits 2 'una copia intermedia que no se abre también corta' full_restore --object "$old_copy"
check 'y la nombra' said "$between"
s3 rm "/data/$bucket/taller/$between"
newer=2099-01/taller-20990101T000000Z-0badcafe.tar.age
s3 sh -c "mkdir -p /data/$bucket/taller/2099-01 && echo damaged >/data/$bucket/taller/$newer"
exits 2 'si la copia más nueva no se puede abrir, restaurar una vieja falla' full_restore --object "$old_copy"
check 'y dice por qué' said 'posterior a la elegida.*supresiones'
s3 rm "/data/$bucket/taller/$newer"
set_directory=$work/set
exits 0 '--export de la copia vieja deja el conjunto descifrado' full_restore --object "$old_copy" --export "$set_directory" --keep
kept_worker=$(docker ps -q --filter "name=^$restore_prefix-.*-worker$")
check 'las copias posteriores no quedan en el disco del contenedor que las bajó' \
  equals "$(docker exec "$kept_worker" sh -c 'ls /tmp | grep -c later || true')" 0
for leftover in $(docker ps -aq --filter "name=^$restore_prefix-"); do docker rm -f -v "$leftover" >/dev/null; done
for leftover in $(docker network ls -q --filter "name=^$restore_prefix-"); do docker network rm "$leftover" >/dev/null; done
check 'con el libro de la copia más nueva' grep -q "^2$(printf '\t')" "$set_directory/ledger.tsv"
check 'y reaplica las dos supresiones' said '2 cuentas borradas'
check 'con sus cuatro archivos' equals "$(ls "$set_directory" | tr '\n' ' ')" 'dump.sql.zst ledger.tsv manifest.json structure.sql '
check 'que sólo lee quien lo exportó' equals "$(ls -ld "$set_directory" "$set_directory"/* | cut -c5-10 | sort -u)" '------'
check 'y avisa que son datos personales' said 'datos personales'
exits 64 '--export no escribe en un directorio con cosas' full_restore --export "$set_directory"

# After the copy: one change worth keeping and, later, the mistake that loses the progress.
sleep 2
echo "INSERT INTO taller.invitations (email, delivery, token_hash, expires_at, created_at, updated_at)
  VALUES ('despues@example.test', 'link', REPEAT('c', 64), NOW(3) + INTERVAL 1 DAY, NOW(3), NOW(3))" | root_sql
echo "UPDATE taller.sessions SET payload = 'y' WHERE id = 'before-the-copy';
  DELETE FROM taller.cache WHERE \`key\` = 'before-the-copy';
  UPDATE taller.invitations SET updated_at = NOW(3) WHERE email = 'uno@example.test'" | root_sql
sleep 2
before_mistake=$(echo 'SELECT DATE_FORMAT(UTC_TIMESTAMP(), "%Y-%m-%d %H:%i:%s")' | root_sql)
sleep 2
echo 'DELETE FROM taller.exercise_progress' | root_sql
compose stop >/dev/null 2>&1

recover() {
  # recover <project> <arguments of restore.sh...>
  recovered_project=$1
  shift
  env RESTORE_COMPOSE_PROJECT="$recovered_project" TALLER_ENV_FILE="$work/env" \
    RESTORE_COMPOSE_FILE="compose.yaml:docker/compose.public.yaml:docker/compose.backup-test.yaml${BACKUP_CHECK_COMPOSE_OVERRIDE:+:$BACKUP_CHECK_COMPOSE_OVERRIDE}" \
    sh docker/restore.sh "$@"
}
query_of() {
  compose_of "$1" exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot -N -B taller -e "$1"' query "$2"
}
# sign_in <email>: the status of POST /api/auth/login with the cookie and the CSRF token of a new visit.
sign_in() {
  base=http://127.0.0.1:$web_port
  rm -f "$work/jar"
  curl -q -s -o /dev/null -c "$work/jar" "$base/api/session"
  xsrf=$(awk '$6 == "XSRF-TOKEN" { print $7 }' "$work/jar" | sed -e 's/%3D/=/g' -e 's/%2F/\//g' -e 's/%2B/+/g')
  printf '{"email":"%s","password":"%s"}' "$1" "$password" |
    curl -q -s -o /dev/null -w '%{http_code}' -b "$work/jar" -c "$work/jar" -H 'Content-Type: application/json' \
      -H 'Accept: application/json' -H "X-XSRF-TOKEN: $xsrf" --data-binary @- "$base/api/auth/login"
}
has_progress_on() {
  curl -q -s -b "$work/jar" -H 'Accept: application/json' "http://127.0.0.1:$web_port/api/progress" | grep -q "$1"
}

echo '--- cargar en un host con el volumen vacío'
recovered=$project-recovered
mkdir "$work/incomplete"
cp "$set_directory/manifest.json" "$work/incomplete/"
exits 64 'un conjunto incompleto se rechaza' recover "$recovered" "$work/incomplete"
check 'sin levantar nada' equals "$(compose_of "$recovered" ps -aq)" ''
exits 0 'restore.sh carga la copia' recover "$recovered" "$set_directory"
check 'reaplica las supresiones' said '2 cuentas borradas'
check 'y deja el tráfico cerrado' equals "$(compose_of "$recovered" ps --status running --services)" mysql
exits 3 'se niega a escribir sobre una base con tablas' recover "$recovered" "$set_directory"
check 'y lo dice' said 'ya tiene tablas'
exits 0 'abrir el tráfico' compose_of "$recovered" up -d --wait php
exits 3 'con el tráfico abierto se niega' recover "$recovered" "$set_directory"
check 'y dice qué está corriendo' said 'php'
sleep 2
check 'una cuenta de la copia ingresa' equals "$(sign_in ana@example.test)" 200
check 'con su progreso' has_progress_on "$exercise"
check 'la cuenta suprimida no ingresa' not equals "$(sign_in ceci@example.test)" 200
check 'ni existe' equals "$(query_of "$recovered" 'SELECT COUNT(*) FROM users WHERE id = 3')" 0
check 'la suprimida después de la copia tampoco vuelve' equals "$(query_of "$recovered" 'SELECT COUNT(*) FROM users WHERE id = 2')" 0
check 'lo posterior a la copia se perdió' equals \
  "$(query_of "$recovered" "SELECT COUNT(*) FROM invitations WHERE email = 'despues@example.test'")" 0
echo '--- el simulacro en el taller recuperado, cuyo servidor conoce dos historias de GTID'
compose_of "$recovered" up -d --no-deps backup >"$work/out" 2>&1 || fail 'up backup recuperado'
exits 0 'el simulacro pasa' restore --pitr --source-project "$recovered"
compose_of "$recovered" down >/dev/null 2>&1

echo '--- hasta un momento dado, con el volumen dañado a mano (mismos comandos que la guía)'
rewound=$project-rewound
docker volume create "$project-old-mysql" >/dev/null
docker run --rm --network none -v "${project}_mysql-data:/from:ro" -v "$project-old-mysql:/to" --entrypoint cp \
  "$(sed -n 's/^x-mysql-image: &mysql-image //p' docker/compose.yaml)" -a /from/. /to/
exits 64 'un volumen de binlog que no existe se rechaza' recover "$rewound" "$set_directory" --binlog-volume "$project-nothing"
check 'y no lo crea' not docker volume inspect "$project-nothing"
exits 0 'restore.sh recupera hasta antes del error' \
  recover "$rewound" "$set_directory" --binlog-volume "$project-old-mysql" --until "$before_mistake"
check 'el cambio posterior a la copia está' equals \
  "$(query_of "$rewound" "SELECT COUNT(*) FROM invitations WHERE email = 'despues@example.test'")" 1
check 'y el progreso, sin el borrado' equals "$(query_of "$rewound" 'SELECT COUNT(*) FROM exercise_progress')" 4
check 'y dice hasta dónde aplicó' said 'binlog aplicado hasta 20[0-9-]* [0-9:]* UTC'
check 'las cuentas suprimidas tampoco vuelven' equals "$(query_of "$rewound" 'SELECT COUNT(*) FROM users WHERE id IN (2, 3)')" 0
# The command that reapplies the deletions may use the cache: nobody keeps a session and nothing is left to send.
check 'sin sesiones, correos ni trabajos, como sin binlog' equals "$(query_of "$rewound" "SELECT
  (SELECT COUNT(*) FROM sessions) + (SELECT COUNT(*) FROM jobs) + (SELECT COUNT(*) FROM mail_jobs) +
  (SELECT COUNT(*) FROM failed_jobs) + (SELECT COUNT(*) FROM cache WHERE \`key\` = 'before-the-copy')")" 0
query_of "$rewound" "SELECT CONCAT('      | cache después de reaplicar: ', COUNT(*)) FROM cache"

echo '--- el binlog no puede terminar bien sin haber aplicado nada'
compose_of "$rewound" down -v >/dev/null 2>&1
exits 64 'un --until anterior a la copia se rechaza' \
  recover "$rewound" "$set_directory" --binlog-volume "$project-old-mysql" --until '2020-01-01 00:00:00'
check 'y manda a elegir una copia anterior' said 'elegí una copia anterior'
check 'sin levantar nada' equals "$(compose_of "$rewound" ps -aq)" ''
coordinates=$(sed -n 's/.*"binlog": { "file": "\([A-Za-z0-9._-]*\)", "position": \([0-9]*\) }.*/\1 \2/p' "$set_directory/manifest.json")
# cut_volume <bytes of the file of the copy to keep>: the old volume without what came after.
cut_volume() {
  docker volume rm "$project-cut-mysql" >/dev/null 2>&1 || true
  docker volume create "$project-cut-mysql" >/dev/null
  docker run --rm --network none -v "$project-old-mysql:/from:ro" -v "$project-cut-mysql:/to" --user root --entrypoint sh \
    "$backup_image" -c 'cp -a /from/. /to/ && truncate -s "$2" "/to/$1" &&
      for file in /to/binlog.[0-9]*; do [ "${file#/to/}" \> "$1" ] && rm "$file"; done; true' cut "${coordinates% *}" "$1"
}
cut_volume $((${coordinates#* } - 100))
exits 3 'un binlog más corto que la copia se rechaza' recover "$rewound" "$set_directory" --binlog-volume "$project-cut-mysql"
check 'y lo dice' said 'llega sólo hasta el byte'
compose_of "$rewound" down -v >/dev/null 2>&1
cut_volume "${coordinates#* }"
exits 3 'un binlog sin nada posterior a la copia no pasa por recuperación' \
  recover "$rewound" "$set_directory" --binlog-volume "$project-cut-mysql"
check 'y lo dice' said 'no trae ningún cambio posterior'

echo '--- el filtro del binlog falla cerrado'
filter() {
  awk -v skip='sessions' -v last="$work/last" -f docker/binlog-filter.awk
}
block() { printf '#261224 10:00:00 server id 1  Table_map: `taller`.`%s` mapped to number 1\nBINLOG \047\nabc\n%s\n' "$1" "$2"; }
closing="'/*!*/;"
check 'un bloque de una tabla efímera se descarta' equals "$(block sessions "$closing" | filter | grep -c abc)" 0
block sessions "'/*!changed*/;" >"$work/open"
exits 1 'si el cierre cambia, sale con error' filter <"$work/open"
{ block sessions "'/*!changed*/;"; block users "$closing"; } >"$work/nested"
exits 1 'un BINLOG dentro de otro sale con error' filter <"$work/nested"
{ block sessions 'x' | head -n 1; block users 'x' | head -n 1; printf 'BINLOG \047\nabc\n%s\n' "$closing"; } >"$work/mixed"
check 'un bloque mixto se aplica tolerando la fila que falta, y vuelve a estricto' \
  equals "$(filter <"$work/mixed" | grep -o 'RBR_EXEC_MODE=[A-Z]*\|abc' | tr '\n' ' ')" 'RBR_EXEC_MODE=IDEMPOTENT abc RBR_EXEC_MODE=STRICT '

echo '--- un error del binlog en una tabla que importa no se calla'
compose_of "$rewound" down -v >/dev/null 2>&1
cp -R "$set_directory" "$work/short"
echo "DELETE FROM invitations WHERE email = 'uno@example.test';" |
  docker run --rm -i --network none --entrypoint zstd "$backup_image" -q >>"$work/short/dump.sql.zst"
exits 3 'sin una fila que el binlog actualiza, se corta' recover "$rewound" "$work/short" --binlog-volume "$project-old-mysql"
check 'y nombra la tabla' said "Can't find record in 'invitations'"

echo '--- binlog con la cola cortada'
compose_of "$rewound" down -v >/dev/null 2>&1
docker volume create "$project-cut-mysql" >/dev/null
docker run --rm --network none -v "$project-old-mysql:/from:ro" -v "$project-cut-mysql:/to" --user root --entrypoint sh \
  "$backup_image" -c 'cp -a /from/. /to/ && last=$(ls /to/binlog.[0-9]* | tail -n 1) && truncate -s -10 "$last"'
exits 3 'se aplica lo completo y sale con 3' recover "$rewound" "$set_directory" --binlog-volume "$project-cut-mysql"
check 'dice hasta cuándo aplicó' said 'se aplicó todo lo completo, hasta 20[0-9-]* [0-9:]* UTC'
suggested=$(sed -n "s/.*repetí con --until '\([0-9: -]*\)'.*/\1/p" "$work/out" | head -n 1)
check 'y sugiere un --until' sh -c "[ -n '$suggested' ]"
compose_of "$rewound" down -v >/dev/null 2>&1
exits 0 'con ese --until termina bien' recover "$rewound" "$set_directory" --binlog-volume "$project-cut-mysql" --until "$suggested"

if [ "$failures" -gt 0 ]; then
  echo "backup-check: $failures fallas" >&2
  exit 1
fi
echo 'backup-check: todo en orden'
