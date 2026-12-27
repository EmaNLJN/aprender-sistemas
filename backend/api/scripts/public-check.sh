#!/bin/sh
# The public mode, seen from outside (specs/008-c4-exposicion, contracts/http.md and FR-043). Needs Docker.
#
#   public-check.sh                    builds and starts a test stack of its own, with a test certificate
#   public-check.sh --classroom        only the measurement of a whole classroom behind one IP (R26)
#   public-check.sh --real <dominio>   what can be asked of a deployed domain without an account
set -eu

root=$(cd "$(dirname "$0")/../../.." && pwd)
self="$root/backend/api/scripts/public-check.sh"
cd "$root"

usage='uso: sh backend/api/scripts/public-check.sh [--classroom | --real <dominio>]'

mode=stack
domain=taller.test
case "${1:-}" in
  '') ;;
  --classroom) mode=classroom ;;
  --real)
    [ $# -eq 2 ] || { echo "$usage" >&2; exit 64; }
    mode=real
    domain=$2
    ;;
  *) echo "$usage" >&2; exit 64 ;;
esac

csp="default-src 'self'; script-src 'self'; style-src 'self' 'nonce-NONCE'; style-src-attr 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"
ciphers='ECDHE-ECDSA-AES128-GCM-SHA256 ECDHE-RSA-AES128-GCM-SHA256 ECDHE-ECDSA-AES256-GCM-SHA384 ECDHE-RSA-AES256-GCM-SHA384 ECDHE-ECDSA-CHACHA20-POLY1305 ECDHE-RSA-CHACHA20-POLY1305'

work=$(mktemp -d)
failures=0
client=''
holders=''
stack_started=0

compose() {
  docker compose "$@"
}

cleanup() {
  status=$?
  for holder in $holders; do kill "$holder" 2>/dev/null || true; done
  [ -z "$client" ] || docker rm -f "$client" >/dev/null 2>&1 || true
  if [ "$stack_started" = 1 ]; then
    if [ "$status" -ne 0 ]; then
      compose logs --no-color --tail 60 taller php >&2 || true
    fi
    compose down -v --remove-orphans --rmi local >/dev/null 2>&1 || true
  fi
  rm -rf "$work"
}
trap cleanup EXIT
trap 'exit 130' HUP INT TERM

say() { echo "== $*"; }

ok() { echo "ok    $1"; }

fail() {
  echo "FALLO $1"
  failures=$((failures + 1))
}

# check <actual> <expected> <what it measures>
check() {
  if [ "$1" = "$2" ]; then
    ok "$3: $2"
  else
    fail "$3: esperaba «$2» y llegó «$1»"
  fi
}

# check_at_least <actual> <minimum> <what it measures>
check_at_least() {
  if [ "$1" -ge "$2" ]; then
    ok "$3: $1"
  else
    fail "$3: esperaba al menos $2 y hubo $1"
  fi
}

abort() {
  echo "public-check: $1" >&2
  exit 1
}

finish() {
  [ "$failures" -eq 0 ] || abort "$failures fallas"
  echo 'public-check: todo en orden'
}

# fetch <curl arguments>: leaves the status in $status, the headers in $work/head and the body in $work/body.
fetch() {
  : >"$work/head"
  : >"$work/body"
  status=$(curl -s --max-time 30 -D "$work/head" -o "$work/body" -w '%{http_code}' "$@") || true
}

# header_values <name> [file]: one line per occurrence.
header_values() {
  tr -d '\r' <"${2:-$work/head}" |
    awk -v name="$1" 'index(tolower($0), tolower(name) ":") == 1 { sub(/^[^:]*:[[:space:]]*/, ""); print }'
}

# Every header once and with its exact value. $1 is the class; $2, the expected HSTS value or nothing.
check_headers() {
  wrong=''
  [ "$(header_values Content-Security-Policy | sed -E 's/nonce-[0-9a-f]{32}/nonce-NONCE/')" = "$csp" ] ||
    wrong="$wrong Content-Security-Policy"
  [ "$(header_values X-Content-Type-Options)" = nosniff ] || wrong="$wrong X-Content-Type-Options"
  [ "$(header_values Referrer-Policy)" = no-referrer ] || wrong="$wrong Referrer-Policy"
  [ "$(header_values Permissions-Policy)" = 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), display-capture=()' ] ||
    wrong="$wrong Permissions-Policy"
  [ "$(header_values Cross-Origin-Opener-Policy)" = same-origin ] || wrong="$wrong Cross-Origin-Opener-Policy"
  [ "$(header_values Strict-Transport-Security)" = "$2" ] || wrong="$wrong Strict-Transport-Security"
  if [ -z "$wrong" ]; then
    ok "$1: cabeceras, una vez cada una y con su valor"
  else
    fail "$1: cabeceras mal:$wrong"
  fi
}

# check_class <name> <expected status> <curl arguments>
check_class() {
  class=$1
  expected=$2
  shift 2
  fetch "$@"
  check "$status" "$expected" "$class: estado"
  check_headers "$class" "$hsts"
}

body_has() {
  grep -c "$1" "$work/body" || true
}

# The classes of contracts/http.md that need neither an account nor a change in the server.
check_public_surface() {
  say "Las clases de respuesta de https://$domain"
  fetch "https://$domain/api/session"
  if [ "$mode" = real ]; then
    hsts=$(header_values Strict-Transport-Security)
    case "$hsts" in
      max-age=300 | max-age=86400 | max-age=604800 | max-age=31536000) ok "HSTS en la rampa: $hsts" ;;
      *) fail "HSTS fuera de la rampa: «$hsts»" ;;
    esac
  else
    hsts='max-age=300'
  fi

  check_class 'clase 1, el HTML' 200 "https://$domain/"
  check "$(header_values Cache-Control)" no-cache 'clase 1: Cache-Control'
  check "$(header_values ETag)$(header_values Last-Modified)" '' 'clase 1: sin ETag ni Last-Modified'
  nonce=$(header_values Content-Security-Policy | sed -n "s/.*'nonce-\([0-9a-f]*\)'.*/\1/p")
  check_at_least "$(body_has "nonce=\"$nonce\"")" 1 'clase 1: líneas del cuerpo con el nonce de su CSP'
  asset=$(sed -n 's/.*src="[.]*\(\/*assets\/[^"]*\.js\)".*/\1/p' "$work/body" | head -n 1)
  asset=/${asset#/}

  check_class 'clase 2, un archivo con huella' 200 "https://$domain$asset"
  check "$(header_values Cache-Control)" 'public, max-age=31536000, immutable' 'clase 2: Cache-Control'
  check_class 'clase 3, un 404 de Nginx' 404 "https://$domain/no-existe"
  check_class 'clase 3, la página de la imagen base' 404 "https://$domain/50x.html"
  check_class 'clase 4, /api/ con éxito' 200 -H 'Accept: application/json' "https://$domain/api/up"
  check_class 'clase 5, el 404 de Laravel' 404 -H 'Accept: application/json' "https://$domain/api/no-existe"
  check "$(body_has '"code"')" 1 'clase 5: el cuerpo trae code'
  check_class 'clase 6, el 419 de Laravel' 419 -H 'Accept: application/json' -H 'Content-Type: application/json' \
    -d '{}' "https://$domain/api/auth/login"
  check_at_least "$(header_values Set-Cookie | grep -c .)" 1 'clase 6: cookies de la sesión que Laravel abre'
  check_class 'clase 7, la salud' 200 "https://$domain/healthz"
  check "$(cat "$work/body")" ok 'clase 7: cuerpo'

  hsts=''
  check_class 'clase 8, la redirección del 80' 301 "http://$domain/ruta?x=1"
  check "$(header_values Location)" "https://$domain/ruta?x=1" 'clase 8: Location'
  if [ "$mode" = real ]; then
    fetch -I "https://$domain/healthz"
    hsts=$(header_values Strict-Transport-Security)
  else
    hsts='max-age=300'
  fi
}

# How many certificates a handshake hands over.
certificates() {
  openssl s_client -connect "$tls_address" "$@" </dev/null 2>/dev/null | grep -c 'BEGIN CERTIFICATE' || true
}

check_single_name() {
  say 'El nombre único'
  code=$(curl -s --max-time 10 -o /dev/null -w '%{http_code}' -H 'Host: otro.test' "http://$domain/") && closed=0 || closed=$?
  check "$code, curl $closed" '000, curl 52' 'por el 80 con otro Host la conexión se cierra sin respuesta'
  check "$(certificates -servername "$domain")" 1 'con su nombre (SNI) entrega el certificado'
  check "$(certificates -noservername)" 0 'sin SNI no entrega certificado'
  check "$(certificates -servername otro.test)" 0 'con otro SNI no entrega certificado'
  hsts_of_421=$hsts
  fetch -H 'Host: otro.test' "https://$domain/"
  check "$status" 421 'otro Host por una conexión TLS válida'
  check_headers 'el 421' "$hsts_of_421"
}

check_csrf() {
  say 'El cierre de sesión por CSRF (clase 12)'
  for site in cross-site same-site; do
    check_class "clase 12, $site" 419 -X POST -H "Sec-Fetch-Site: $site" "https://$domain/api/auth/logout"
    check "$(body_has '"code":"csrf_token_mismatch"')" 1 "$site: lo responde con csrf_token_mismatch"
    check "$(header_values Set-Cookie)" '' "$site: sin Set-Cookie"
  done
  fetch -X POST -H 'Sec-Fetch-Site: same-origin' -H 'Accept: application/json' "https://$domain/api/auth/logout"
  check "$status $(body_has '"code":"unauthenticated"')" '401 1' 'same-origin sigue hasta PHP'
}

# A cookie line of a Set-Cookie header, in lowercase and ending in ";".
cookie_line() {
  header_values Set-Cookie | grep "^$1" | tail -n 1 | tr 'A-Z' 'a-z' | sed 's/$/;/'
}

# check_cookie <name prefix> <attribute present...>; an attribute written as !name must be absent.
check_cookie() {
  name=$1
  shift
  line=$(cookie_line "$name")
  if [ -z "$line" ]; then
    fail "no llegó la cookie $name"
    return 0
  fi
  wrong=''
  for attribute; do
    case "$attribute" in
      '!'*) case "$line" in *"; ${attribute#!}"*) wrong="$wrong $attribute" ;; esac ;;
      *) case "$line" in *"; $attribute;"*) ;; *) wrong="$wrong $attribute" ;; esac ;;
    esac
  done
  if [ -z "$wrong" ]; then
    ok "cookie $name: $*"
  else
    fail "cookie $name: mal$wrong"
  fi
}

run_real() {
  tls_address=${PUBLIC_CHECK_TLS_CONNECT:-$domain:443}
  check_public_surface
  check_single_name
  check_csrf
  say 'Las cookies de GET /api/session'
  fetch "https://$domain/api/session"
  check_cookie __Host-taller-session secure httponly samesite=lax path=/ '!domain='
  check_cookie XSRF-TOKEN= secure samesite=lax '!httponly'
  finish
}

# --- The test stack ---------------------------------------------------------------------------------

random_hex() { openssl rand -hex 24; }

write_environment() {
  socket=${DOCKER_SOCKET:-/var/run/docker.sock}
  {
    echo "APP_KEY=base64:$(openssl rand -base64 32)"
    for name in MYSQL_ROOT_PASSWORD LOG_HMAC_KEY EXECUTOR_TOKEN MAIL_DB_PASSWORD APP_DB_PASSWORD RUNS_DB_PASSWORD \
      MIGRATE_DB_PASSWORD BACKUP_DB_PASSWORD AUDIT_DB_PASSWORD; do
      echo "$name=$(random_hex)"
    done
    # shellcheck disable=SC2012 # one known path
    echo "EXECUTOR_DOCKER_GID=$(ls -lnL "$socket" | awk '{ print $4 }')"
    cat <<ENV
TALLER_DOMAIN=$domain
ACME_CONTACT=ops@$domain
ACME_ACCEPT_TOS=yes
HSTS_MAX_AGE=300
MAIL_REQUIRED=false
BACKUP_AGE_RECIPIENTS=age1example
BACKUP_S3_ENDPOINT=https://s3.example.invalid
BACKUP_S3_REGION=test-region
BACKUP_S3_BUCKET=test-bucket
BACKUP_S3_ACCESS_KEY_ID=example-key-id
BACKUP_S3_SECRET_ACCESS_KEY=example-secret-key
ENV
  } >"$work/env"
}

write_certificate() {
  mkdir "$work/tls"
  openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 2 -subj "/CN=$domain" \
    -addext "subjectAltName=DNS:$domain" -keyout "$work/tls/tls.key" -out "$work/tls/tls.crt" 2>/dev/null
  # Nginx runs as uid 101 and the key is a throwaway one.
  chmod 755 "$work" "$work/tls"
  chmod 644 "$work/tls/tls.key" "$work/tls/tls.crt"
}

# Sends curl, check-account.sh and the --real mode to the test stack under its public name.
write_curlrc() {
  mkdir "$work/curl"
  cat >"$work/curl/.curlrc" <<CURLRC
insecure
noproxy = "*"
connect-to = "$domain:443:127.0.0.1:18443"
connect-to = "$domain:80:127.0.0.1:18080"
CURLRC
  export CURL_HOME="$work/curl"
  tls_address=127.0.0.1:18443
}

# What docker/public.sh exports, for a project of its own and with the test file.
export_public_environment() {
  export COMPOSE_PROJECT_NAME="$project"
  export COMPOSE_PATH_SEPARATOR=:
  export COMPOSE_ENV_FILES="$work/env"
  export TALLER_ENV_FILE="$work/env"
  export PUBLIC_TEST_TLS_DIR="$work/tls"
  use_public_mode ''
}

# use_public_mode <extra compose file or nothing>
use_public_mode() {
  export COMPOSE_FILE="compose.yaml:docker/compose.public.yaml:docker/compose.public-test.yaml${override:+:$override}${1:+:$1}"
  export TALLER_APP_URL="https://$domain"
  export TALLER_SESSION_COOKIE=__Host-taller-session
  export TALLER_SESSION_SECURE=true
  export TALLER_DEVICE_COOKIE=__Host-taller-device
  export TALLER_DEVICE_SECURE=true
}

# use_local_mode <extra compose file>
use_local_mode() {
  export COMPOSE_FILE="compose.yaml${override:+:$override}:$1"
  export TALLER_PORT=18080
  unset TALLER_APP_URL TALLER_SESSION_COOKIE TALLER_SESSION_SECURE TALLER_DEVICE_COOKIE TALLER_DEVICE_SECURE
}

start_stack() {
  command -v node >/dev/null || abort 'instalá Node'
  command -v openssl >/dev/null || abort 'instalá openssl'
  project=${PUBLIC_CHECK_PROJECT:-taller-publico-test-$$}
  override=${PUBLIC_CHECK_COMPOSE_OVERRIDE:-}
  [ "$project" != taller-publico ] || abort 'el proyecto de prueba no puede ser taller-publico'
  unset TALLER_DOMAIN ACME_CONTACT ACME_ACCEPT_TOS ACME_DIRECTORY_URL ACME_CHALLENGE ACME_PROFILE ACME_TRUSTED_CA \
    HSTS_MAX_AGE TLS_SOURCE PUBLIC_HTTP_BIND COMPOSE_PROFILES TALLER_PORT MAIL_REQUIRED BACKUP_AGE_RECIPIENTS \
    APP_KEY MYSQL_ROOT_PASSWORD LOG_HMAC_KEY EXECUTOR_TOKEN EXECUTOR_DOCKER_GID MAIL_DB_PASSWORD APP_DB_PASSWORD \
    RUNS_DB_PASSWORD MIGRATE_DB_PASSWORD BACKUP_DB_PASSWORD AUDIT_DB_PASSWORD
  write_environment
  write_certificate
  write_curlrc
  export_public_environment
  say "Construyendo y levantando el stack de prueba ($project)"
  stack_started=1
  compose up -d --build --wait taller php scheduler >"$work/up.log" 2>&1 || {
    tail -n 40 "$work/up.log" >&2
    abort 'el stack de prueba no arrancó'
  }
}

open_account() {
  # shellcheck source=backend/api/scripts/check-account.sh
  . "$root/backend/api/scripts/check-account.sh"
  check_account_open "https://$domain" student || abort 'no se pudo abrir la cuenta de prueba'
  cp "$CHECK_ACCOUNT_JAR" "$work/jar"
}

# Time for the zones of limit_req to empty: 60 at 5 per second for the session, 1200 at 50 for the API.
drain() { sleep 25; }

portion_urls() {
  node --input-type=module -e \
    "import { PORTION_RESOURCES } from './frontend/src/shared/api/content/portion-resources.ts'; console.log(Object.values(PORTION_RESOURCES).join('\n'));"
}

# 40 starts at once from one IP over HTTP/2: the session and the 19 portions each (R26).
check_classroom_counts() {
  say 'El aula por HTTP/2: 40 clientes desde una IP, cada uno con la sesión y las 19 porciones'
  for path in /api/session $(portion_urls); do
    printf 'url = "https://%s%s"\noutput = "/dev/null"\n' "$domain" "$path"
  done >"$work/classroom.curl"
  drain
  i=0
  pids=''
  while [ "$i" -lt 40 ]; do
    curl -s --max-time 60 --http2 --parallel --parallel-max 20 -b "$work/jar" -w '%{http_code}\n' \
      -K "$work/classroom.curl" >"$work/counts.$i" &
    pids="$pids $!"
    i=$((i + 1))
  done
  # shellcheck disable=SC2086 # a list of process ids
  wait $pids || true
  cat "$work"/counts.* >"$work/counts"
  echo "      estados: $(sort "$work/counts" | uniq -c | awk '{ printf "%s×%s ", $2, $1 }')"
  check "$(grep -c '^200$' "$work/counts" || true)" 800 'pedidos del aula con 200'
  check "$(grep -cE '^(429|503)$' "$work/counts" || true)" 0 'pedidos del aula con 429 o 503'
  rm -f "$work"/counts.*

  curl -s --max-time 60 --parallel --parallel-max 300 -o /dev/null -w '%{http_code}\n' \
    "https://$domain/api/up?n=[1-2000]" >"$work/flood" || true
  check_at_least "$(grep -c '^429$' "$work/flood" || true)" 1 'de 2000 pedidos de golpe, los rechazados con 429'
}

check_body_too_large() {
  say 'El cuerpo demasiado grande (clase 9) y el límite (clase 10)'
  head -c 204800 /dev/zero >"$work/large"
  check_class 'clase 9, el 413 de /api/runs' 413 -H 'Expect:' -H 'Content-Type: application/json' \
    --data-binary "@$work/large" "https://$domain/api/runs"

  drain
  curl -s --max-time 30 --parallel --parallel-max 150 -o /dev/null "https://$domain/api/session?n=[1-150]" &
  burst=$!
  status=200
  tries=0
  while [ "$status" != 429 ] && [ "$tries" -lt 200 ]; do
    fetch "https://$domain/api/session"
    tries=$((tries + 1))
  done
  wait "$burst" || true
  check "$status" 429 'clase 10, una ráfaga a /api/session'
  check_headers 'clase 10' "$hsts"
  check "$(header_values Retry-After) $(body_has '"code":"too_many_requests"')" '1 1' \
    'clase 10: Retry-After y el cuerpo en JSON'
}

check_cookies() {
  say 'Las cookies'
  fetch -c "$work/login.jar" "https://$domain/api/session"
  xsrf=$(awk '$6 == "XSRF-TOKEN" { print $7 }' "$work/login.jar" | sed -e 's/%3D/=/g')
  fetch -b "$work/login.jar" -c "$work/login.jar" -H "X-XSRF-TOKEN: $xsrf" -H 'Content-Type: application/json' \
    -H 'Accept: application/json' \
    -d "{\"email\":\"$CHECK_ACCOUNT_EMAIL\",\"password\":\"$CHECK_ACCOUNT_PASSWORD\",\"remember\":true}" \
    "https://$domain/api/auth/login"
  check "$status" 200 'el ingreso'
  check_cookie __Host-taller-session secure httponly samesite=lax path=/ '!domain='
  check_cookie __Host-taller-device secure httponly samesite=lax path=/ '!domain='
  check_cookie remember_web_ secure httponly samesite=lax
  check_cookie XSRF-TOKEN= secure samesite=lax '!httponly'
}

# A second client with an IP of its own: a container of the web image on the published network.
start_client() {
  container=$(compose ps -q taller)
  address=$(docker inspect -f "{{(index .NetworkSettings.Networks \"${project}_edge\").IPAddress}}" "$container")
  client=$project-client
  docker run -d --name "$client" --network "${project}_edge" --memory 256m --add-host "$domain:$address" \
    --entrypoint sleep "$(docker inspect -f '{{.Config.Image}}' "$container")" 900 >/dev/null
  client_address=$(docker inspect -f "{{(index .NetworkSettings.Networks \"${project}_edge\").IPAddress}}" "$client")
}

in_client() {
  docker exec "$client" "$@"
}

# Prints the status of every request of a burst of the client: client_burst <curl arguments>
client_burst() {
  in_client curl -sk --max-time 30 --parallel --parallel-max 100 -o /dev/null -w '%{http_code}\n' "$@" || true
}

# The status of one sign-in with a wrong password from the client, or from here with from=host.
wrong_password() {
  email=$1
  from=$2
  shift 2
  set -- -sk --max-time 30 -o /dev/null -w '%{http_code}' -H 'Sec-Fetch-Site: same-origin' \
    -H 'Accept: application/json' -H 'Content-Type: application/json' \
    -d "{\"email\":\"$email\",\"password\":\"una frase equivocada y larga\"}" "$@"
  if [ "$from" = client ]; then
    in_client curl "$@" "https://$domain:8443/api/auth/login"
  else
    curl "$@" "https://$domain/api/auth/login"
  fi
}

check_real_ip() {
  say 'La IP real'
  start_client
  drain
  check_at_least "$(client_burst "https://$domain:8443/api/session?n=[1-150]" | grep -c '^429$')" 1 \
    'un cliente agota su zona de /api/session: 429'
  fetch "https://$domain/api/session"
  check "$status" 200 'otra IP, al mismo tiempo, no paga su límite'

  drain
  # Every request claims another address: counted by them, none would reach the burst of 60.
  n=1
  while [ "$n" -le 150 ]; do
    printf 'url = "https://%s:8443/api/session"\noutput = "/dev/null"\nwrite-out = "%%{http_code}\\n"\n' "$domain"
    printf 'header = "X-Forwarded-For: 203.0.113.%s"\nheader = "Forwarded: for=203.0.113.%s"\n' "$n" "$n"
    printf 'header = "X-Real-IP: 203.0.113.%s"\ninsecure\n' "$n"
    [ "$n" -eq 150 ] || echo next
    n=$((n + 1))
  done >"$work/forged.curl"
  docker exec -i "$client" sh -c 'cat > /tmp/forged.curl' <"$work/forged.curl"
  check_at_least "$(in_client curl -s --parallel --parallel-max 100 -K /tmp/forged.curl | grep -c '^429$')" 1 \
    'con X-Forwarded-For, Forwarded y X-Real-IP falsos sigue contando su IP: 429'
  compose logs --no-color taller >"$work/taller.log"
  check "$(grep -c '203\.0\.113\.' "$work/taller.log" || true)" 0 'líneas del registro de Nginx con la IP falsa'
  check_at_least "$(grep -c "$client_address " "$work/taller.log" || true)" 1 'líneas del registro con la IP del cliente'

  email="limit-$(openssl rand -hex 6)@taller.invalid"
  statuses=''
  for _ in 1 2 3 4 5 6; do
    statuses="$statuses$(wrong_password "$email" client) "
  done
  check "$statuses" '422 422 422 422 422 429 ' 'el límite de ingreso de Laravel, con un email desde una IP'
  check "$(wrong_password "$email" host)" 422 'el mismo email desde otra IP'
  statuses=''
  for n in 1 2 3; do
    statuses="$statuses$(wrong_password "$email" client -H "X-Forwarded-For: 198.51.100.$n") "
  done
  check "$statuses" '429 429 429 ' 'un X-Forwarded-For distinto en cada intento no lo esquiva'
}

# Connections of the client that are still open towards the port 80.
open_slow_connections() {
  in_client sh -c 'netstat -tn 2>/dev/null | grep -c ":8080 .*ESTABLISHED" || true'
}

check_slow_headers() {
  say 'Las cabeceras a goteo'
  in_client sh -c 'i=0
    while [ $i -lt 50 ]; do
      { printf "GET / HTTP/1.1\r\n"; sleep 25; } | nc "$0" 8080 >/dev/null 2>&1 &
      i=$((i + 1))
    done >/dev/null 2>&1' "$domain"
  sleep 3
  fetch "https://$domain/"
  check "$status" 200 'con 50 conexiones lentas abiertas, otra IP recibe la página'
  sleep 4
  check "$(open_slow_connections)" 50 'conexiones lentas que a los 7 s siguen abiertas'
  sleep 7
  check "$(open_slow_connections)" 0 'conexiones lentas que a los 14 s Nginx no cerró'
}

# hold <count> [<path> <KiB of body>]: keeps that many requests in flight from this host.
hold() {
  node "$root/qa/lib/hold-connections.ts" 18443 "$domain" "$@" >"$work/held.$1" 2>&1 &
  holders="$holders $!"
  waited=0
  until grep -q '^held=' "$work/held.$1"; do
    [ "$waited" -lt 60 ] || abort "no se abrieron las $1 conexiones: $(cat "$work/held.$1")"
    sleep 1
    waited=$((waited + 1))
  done
  check "$(cat "$work/held.$1")" "held=$1 rejected=0" "$1 pedidos ${2:-} abiertos a la vez"
}

release() {
  for holder in $holders; do kill "$holder" 2>/dev/null || true; done
  holders=''
}

# limit_of <zone>: what limit_conn admits in it from one address.
limit_of() {
  sed -n "s/^ *limit_conn $1 \([0-9]*\);.*/\1/p" "$root/docker/nginx/nginx.conf"
}

# Bodies that never end, as large as they can be: they stay on the disk of Nginx (FR-028).
check_slow_bodies() {
  say 'Los cuerpos a goteo'
  drain
  hold "$(limit_of import_bodies)" /api/progress/import 24000
  hold "$(limit_of large_bodies)" /api/sync 2000
  fetch -X POST -H 'Content-Type: application/json' -d '{}' "https://$domain/api/progress/import"
  check "$status" 429 'una importación más desde esa IP'
  fetch -X POST -H 'Content-Type: application/json' -d '{}' "https://$domain/api/sync"
  check "$status" 429 'una sincronización más desde esa IP'
  fetch "https://$domain/api/up"
  check "$status" 200 'el resto de la API, desde esa IP'
  echo "      disco de los cuerpos: $(compose exec -T taller df -Pm /tmp/client_temp | awk 'NR == 2 { print $3 " de " $2 " MiB" }')"
  in_client sh -c 'head -c 1900000 /dev/zero > /tmp/body'
  check "$(in_client curl -sk --max-time 30 -o /dev/null -w '%{http_code}' -H 'Expect:' -H 'Content-Type: application/json' \
    --data-binary @/tmp/body "https://$domain:8443/api/sync")" 419 'otra IP manda 1,9 MB y llega hasta PHP'
  release
}

check_connection_limit() {
  limit=$(limit_of perip)
  say "El tope de conexiones por IP (limit_conn perip $limit)"
  check "$(sed -n 's/^ *limit_conn perip \([0-9]*\);.*/\1/p' "$root/docker/nginx/public/http.conf.template")" "$limit" \
    'el tope del 80 es el mismo que el del 443'
  drain
  hold $((limit - 1))
  fetch "https://$domain/"
  check "$status" 200 "la conexión número $limit desde esa IP"
  hold 1
  fetch "https://$domain/"
  check "$status" 429 'la siguiente desde esa IP'
  check "$(in_client curl -sk --max-time 30 -o /dev/null -w '%{http_code}' "https://$domain:8443/")" 200 \
    'otra IP, mientras tanto'
  release
}

check_tls() {
  say 'TLS'
  # SECLEVEL=0 lets this client offer the old versions, so that the refusal is the server's.
  for version in tls1 tls1_1; do
    check "$(certificates -servername "$domain" "-$version" -cipher 'DEFAULT@SECLEVEL=0')" 0 "$version rechazado"
  done
  openssl s_client -connect "$tls_address" -servername "$domain" -tls1_2 </dev/null >"$work/tls12" 2>/dev/null || true
  cipher=$(sed -n 's/^ *Cipher *: *//p' "$work/tls12" | head -n 1)
  case " $ciphers " in
    *" $cipher "*) ok "tls1_2 negocia una de las seis suites: $cipher" ;;
    *) fail "tls1_2 negoció «$cipher»" ;;
  esac
  check "$(grep -c 'TLS session ticket:' "$work/tls12" || true)" 0 'tickets de sesión'
  openssl s_client -connect "$tls_address" -servername "$domain" -tls1_3 </dev/null >"$work/tls13" 2>/dev/null || true
  check_at_least "$(grep -c '^New, TLSv1\.3' "$work/tls13" || true)" 1 'tls1_3 negocia'
  check "$(curl -s --http2 -o /dev/null -w '%{http_version}' "https://$domain/healthz")" 2 'versión de HTTP'
}

# The texts that only the curriculum has, one per line.
curriculum_markers() {
  node --input-type=module -e "import { curriculumMarkers } from './qa/lib/content-document.ts';
    for (const family of curriculumMarkers())
      for (const marker of family.markers) if (!marker.includes('\n')) console.log(marker);"
}

check_curriculum() {
  say 'El currículo sólo sale por /api/ con sesión'
  npm run --silent curriculum >"$work/curriculum.log" 2>&1 || abort 'no se pudo generar el currículo'
  curriculum_markers >"$work/markers"
  check_at_least "$(grep -c . "$work/markers")" 10 'textos del currículo que se buscan en la imagen'
  version=$(curl -s "https://$domain/api/session" | sed -n 's/.*"contentVersion":"\([^"]*\)".*/\1/p')
  for path in /content/ "/content/curriculum.$version.json"; do
    fetch "https://$domain$path"
    check "$status" 404 "$path"
  done
  found=$(compose exec -T taller sh -c 'cat >/tmp/markers; grep -rlFf /tmp/markers /usr/share/nginx/html || true' <"$work/markers")
  check "$found" '' 'archivos de la imagen con texto del currículo'
  check "$(compose exec -T taller sh -c 'grep -c . /tmp/markers' | tr -d '\r')" "$(grep -c . "$work/markers")" \
    'textos que llegaron al contenedor para buscarlos'
}

check_logging() {
  say 'La rotación de los registros (FR-029)'
  for container in $(compose ps -aq); do
    service=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.service"}}' "$container")
    check "$(docker inspect -f '{{index .HostConfig.LogConfig.Config "max-size"}} {{index .HostConfig.LogConfig.Config "max-file"}}' "$container")" \
      '20m 10' "$service: max-size y max-file"
  done
}

check_without_php() {
  say 'Sin php (clase 11)'
  compose stop php >/dev/null 2>&1
  # Nginx keeps the address it resolved for up to 10 s; after that it has nobody to call.
  sleep 12
  check_class 'clase 11, el 502' 502 "https://$domain/api/up"
}

run_stack() {
  say 'La configuración efectiva de Compose'
  sh "$root/backend/api/scripts/compose-check.sh" >"$work/compose-check.log" 2>&1 && checked=0 || checked=$?
  [ "$checked" = 0 ] || grep -v '^ok:' "$work/compose-check.log" || true
  check "$checked" 0 'compose-check.sh'
  start_stack
  check_public_surface
  check_single_name
  check_csrf
  check_tls
  check_curriculum
  check_logging
  open_account
  check_cookies
  check_classroom_counts
  check_body_too_large
  check_real_ip
  check_slow_headers
  check_slow_bodies
  check_connection_limit
  say 'El modo --real, contra este stack'
  PUBLIC_CHECK_TLS_CONNECT=$tls_address sh "$self" --real "$domain" >"$work/real.log" 2>&1 && checked=0 || checked=$?
  [ "$checked" = 0 ] || grep -v '^ok ' "$work/real.log" || true
  check "$checked" 0 "--real $domain ($(grep -c '^ok ' "$work/real.log") comprobaciones)"
  check_without_php
  check_account_close_quietly
  finish
}

# The stack and its volumes go away afterwards: this only removes the local copy of the cookies.
check_account_close_quietly() {
  [ -z "${CHECK_ACCOUNT_JAR:-}" ] || rm -f "$CHECK_ACCOUNT_JAR"
}

# --- The classroom measurement (R26) ----------------------------------------------------------------

# rung_files <burst of the api zone> <limit_conn>: copies of the two files that hold the pair.
rung_files() {
  sed -e "s/\(zone=api burst=\)[0-9]*/\1$1/" -e "s/\(limit_conn perip \)[0-9]*/\1$2/" \
    docker/nginx/nginx.conf >"$work/nginx.conf"
  sed -e "s/\(limit_conn perip \)[0-9]*/\1$2/" docker/nginx/public/http.conf.template >"$work/http.conf.template"
  chmod 644 "$work/nginx.conf" "$work/http.conf.template"
  cat >"$work/rung-public.yaml" <<YAML
services:
  taller:
    volumes:
      - $work/nginx.conf:/etc/nginx/nginx.conf:ro
      - $work/http.conf.template:/usr/local/share/taller/nginx-public/http.conf.template:ro
YAML
  cat >"$work/rung-local.yaml" <<YAML
services:
  taller:
    volumes:
      - $work/nginx.conf:/etc/nginx/nginx.conf:ro
YAML
}

recreate() {
  compose up -d --wait --force-recreate taller php >"$work/up.log" 2>&1 || {
    tail -n 40 "$work/up.log" >&2
    abort 'no se pudo recrear el stack'
  }
}

boot_classroom() {
  # The browser talks only to this host: a proxy of the terminal would cut it off.
  (
    unset HTTP_PROXY HTTPS_PROXY ALL_PROXY http_proxy https_proxy all_proxy
    exec node "$root/qa/classroom-boot-check.ts"
  ) && booted=0 || booted=$?
  check "$booted" 0 "40 arranques con Chromium por $1"
}

measure_rung() {
  say "Escalón: ráfaga de la zona api $1 y limit_conn perip $2"
  rung_files "$1" "$2"
  use_public_mode "$work/rung-public.yaml"
  recreate
  compose exec -T taller nginx -T >"$work/effective" 2>/dev/null
  check_at_least "$(grep -c "zone=api burst=$1 " "$work/effective")" 4 'ubicaciones con la ráfaga del escalón'
  [ -n "${CHECK_ACCOUNT_EMAIL:-}" ] || open_account
  check_classroom_counts
  drain
  cookie=$(awk 'NF == 7 { printf "%s%s=%s", separator, $6, $7; separator = "; " }' "$work/jar")
  CLASSROOM_BASE_URL="https://$domain:18443" CLASSROOM_COOKIE=$cookie boot_classroom HTTP/2

  use_local_mode "$work/rung-local.yaml"
  recreate
  drain
  since=$(date -u +%Y-%m-%dT%H:%M:%SZ)
  boot_classroom HTTP/1.1
  echo "      respuestas 429 en el registro de taller durante HTTP/1.1: $(compose logs --no-color --since "$since" taller | grep -c ' 429 ' || true)"
}

run_classroom() {
  start_stack
  for pair in '400 800' '800 1200' '1200 1600'; do
    failures=0
    # shellcheck disable=SC2086 # two numbers
    measure_rung $pair
    if [ "$failures" -eq 0 ]; then
      echo "public-check: el primer par que pasa todo es $pair (ráfaga y limit_conn)"
      return 0
    fi
  done
  abort 'ningún escalón alcanza: no subir más sin decidirlo'
}

case "$mode" in
  real) run_real ;;
  stack) run_stack ;;
  classroom) run_classroom ;;
esac
