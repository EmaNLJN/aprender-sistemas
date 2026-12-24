#!/bin/sh
# Issuance and renewal of the public certificate against Pebble, with both challenges
# (specs/008-c4-exposicion, FR-008 and FR-010; research.md, V1). Builds taller and needs Docker.
set -eu

root=$(cd "$(dirname "$0")/../../.." && pwd)
project=${ACME_CHECK_PROJECT:-taller-acme-check-$$}
override=${ACME_CHECK_COMPOSE_OVERRIDE:-}
domain=taller.test
work=$(mktemp -d)
export PEBBLE_CA_DIR="$work/pebble-ca"

FIRST_CERTIFICATE_TIMEOUT=150
# Pebble certificates last 180 s, so two renewals fit well within this.
TWO_RENEWALS_TIMEOUT=420
AUTHORITY_DOWN_TIMEOUT=200
RECOVERY_TIMEOUT=150

compose() {
  docker compose --project-directory "$root" -p "$project" \
    -f "$root/docker/compose.acme-test.yaml" ${override:+-f "$override"} "$@"
}

cleanup() {
  compose down -v --remove-orphans >/dev/null 2>&1 || true
  rm -rf "$work"
}
trap cleanup EXIT
trap 'exit 130' INT TERM

say() { echo "[$(date -u +%T)] $*"; }

fail() {
  echo "FALLO: $*" >&2
  echo '--- taller ---' >&2
  compose logs --no-log-prefix --tail 40 taller >&2 || true
  echo '--- pebble ---' >&2
  compose logs --no-log-prefix --tail 40 pebble >&2 || true
  exit 1
}

now() { date +%s; }

wait_until() {
  timeout_seconds=$1
  waiting_for=$2
  shift 2
  deadline=$(($(now) + timeout_seconds))
  until "$@"; do
    [ "$(now)" -lt "$deadline" ] || fail "pasaron $timeout_seconds s sin $waiting_for."
    sleep 1
  done
}

handshake() {
  openssl s_client -connect 127.0.0.1:18443 -servername "$domain" </dev/null 2>/dev/null || true
}

served_serial() {
  handshake | openssl x509 -noout -serial 2>/dev/null | cut -d= -f2
}

has_certificate() { [ -n "$(served_serial)" ]; }

serial_differs_from() {
  current=$(served_serial)
  [ -n "$current" ] && [ "$current" != "$1" ]
}

# A new curl each time: a new connection and a full chain verification.
request() {
  curl --noproxy '*' -sS --fail --max-time 5 -o /dev/null --cacert "$work/root.pem" \
    --resolve "$domain:18443:127.0.0.1" "https://$domain:18443/healthz"
}

acme_failures() {
  compose logs --no-log-prefix taller 2>/dev/null | grep -E '\[(warn|error)\].*acme issuer' || true
}

has_more_acme_failures_than() { [ "$(acme_failures | wc -l)" -gt "$1" ]; }

issued_count() {
  compose logs --no-log-prefix pebble 2>/dev/null | grep -c 'Issued certificate serial' || true
}

start_taller_without_authority() {
  compose down -v --remove-orphans >/dev/null 2>&1
  # Created but not started: its test CA can already be copied out.
  compose create pebble >/dev/null 2>&1 || fail 'no se pudo crear pebble.'
  rm -rf "$PEBBLE_CA_DIR"
  mkdir -p "$PEBBLE_CA_DIR"
  docker cp "$(compose ps -aq pebble):/test/certs/pebble.minica.pem" "$PEBBLE_CA_DIR/" >/dev/null ||
    fail 'no se pudo copiar la CA de prueba de Pebble.'
  chmod 755 "$work" "$PEBBLE_CA_DIR"
  chmod 644 "$PEBBLE_CA_DIR/pebble.minica.pem"
  compose up -d --wait --no-deps taller >/dev/null 2>&1 || fail 'taller no arrancó.'
}

check_empty_state() {
  say '(e) volumen vacío y sin autoridad'
  wait_until 30 'que el módulo registre que no llega a la autoridad' has_more_acme_failures_than 0
  if handshake | grep -q 'BEGIN CERTIFICATE'; then
    fail 'el 8443 entregó un certificado sin haber emitido ninguno.'
  fi
  redirect=$(curl --noproxy '*' -s --max-time 5 -o /dev/null -w '%{http_code} %{redirect_url}' \
    -H "Host: $domain" 'http://127.0.0.1:18080/path?x=1') || fail 'el 8080 no respondió.'
  [ "$redirect" = "301 https://$domain/path?x=1" ] || fail "el 8080 respondió «$redirect»."
  say "(e) bien: sin certificado en el 8443; el 8080 responde $redirect"
}

check_issuance() {
  say '(a) emisión sin intervención'
  started=$(now)
  compose start pebble >/dev/null 2>&1 || fail 'no se pudo arrancar pebble.'
  wait_until "$FIRST_CERTIFICATE_TIMEOUT" 'el primer certificado' has_certificate
  say "(a) primer certificado a los $(($(now) - started)) s, serie $(served_serial)"
  curl --noproxy '*' -sS --fail --max-time 5 --cacert "$PEBBLE_CA_DIR/pebble.minica.pem" \
    https://127.0.0.1:15000/roots/0 >"$work/root.pem" || fail 'no se pudo pedir la raíz de Pebble.'
  request || fail 'la cadena servida no verifica contra la raíz de Pebble.'
}

check_renewals_under_load() {
  say '(b) dos renovaciones con una ráfaga de 20 pedidos por segundo'
  : >"$work/request-errors"
  serial=$(served_serial)
  changes=0
  requests=0
  tick=0
  started=$(now)
  while [ "$changes" -lt 2 ]; do
    [ $(($(now) - started)) -le "$TWO_RENEWALS_TIMEOUT" ] ||
      fail "en $TWO_RENEWALS_TIMEOUT s el certificado cambió $changes veces."
    i=0
    while [ "$i" -lt 10 ]; do
      request 2>>"$work/request-errors" &
      i=$((i + 1))
    done
    requests=$((requests + 10))
    tick=$((tick + 1))
    if [ $((tick % 2)) -eq 0 ]; then
      current=$(served_serial)
      if [ -n "$current" ] && [ "$current" != "$serial" ]; then
        serial=$current
        changes=$((changes + 1))
        say "(b) cambio $changes a los $(($(now) - started)) s, serie $serial"
      fi
    fi
    sleep 0.5
  done
  wait
  failed=$(grep -c '^curl:' "$work/request-errors" || true)
  say "(b) $requests pedidos, $failed fallidos"
  if [ "$failed" -ne 0 ]; then
    sort "$work/request-errors" | uniq -c >&2
    fail 'hubo pedidos fallidos durante las renovaciones.'
  fi
}

check_restart_keeps_state() {
  say '(c) reiniciar taller no pide una orden nueva'
  serial=$(served_serial)
  orders=$(issued_count)
  compose restart taller >/dev/null 2>&1 || fail 'no se pudo reiniciar taller.'
  wait_until 30 'que taller vuelva a servir el certificado' has_certificate
  sleep 20
  [ "$(served_serial)" = "$serial" ] || fail 'tras reiniciar sirve otro certificado.'
  [ "$(issued_count)" -eq "$orders" ] || fail 'tras reiniciar pidió una orden nueva.'
  say "(c) bien: sigue la serie $serial y Pebble no emitió otro"
}

check_authority_down() {
  say '(d) la autoridad deja de responder durante una renovación'
  previous=$(served_serial)
  wait_until "$TWO_RENEWALS_TIMEOUT" 'un certificado recién emitido' serial_differs_from "$previous"
  serial=$(served_serial)
  seen=$(acme_failures | wc -l)
  # Disconnecting keeps Pebble's account and roots, which a restart would lose.
  pebble=$(compose ps -q pebble)
  docker network disconnect "${project}_edge" "$pebble" || fail 'no se pudo aislar pebble.'
  wait_until "$AUTHORITY_DOWN_TIMEOUT" 'un fallo de renovación en el registro' has_more_acme_failures_than "$seen"
  acme_failures | tail -n +"$((seen + 1))"
  [ "$(served_serial)" = "$serial" ] || fail 'con la autoridad caída cambió el certificado.'
  handshake | openssl x509 -noout -checkend 0 >/dev/null || fail 'el certificado servido ya venció.'
  request || fail 'con la autoridad caída el certificado vigente no sirve.'
  docker network connect --alias pebble "${project}_edge" "$pebble" || fail 'no se pudo reconectar pebble.'
  wait_until "$RECOVERY_TIMEOUT" 'la recuperación' serial_differs_from "$serial"
  say "(d) bien: falló, siguió sirviendo y se recuperó con la serie $(served_serial)"
}

report() {
  say "registro del módulo ($1):"
  compose logs --no-log-prefix taller 2>/dev/null | grep -i 'acme' || true
  say "Pebble emitió $(issued_count) certificados desde su arranque"
}

run_http_01() {
  export ACME_CHALLENGE=http-01
  start_taller_without_authority
  check_empty_state
  check_issuance
  check_renewals_under_load
  check_restart_keeps_state
  check_authority_down
  report http-01
}

run_tls_alpn_01() {
  export ACME_CHALLENGE=tls-alpn-01
  start_taller_without_authority
  check_issuance
  check_renewals_under_load
  report tls-alpn-01
}

command -v openssl >/dev/null || { echo 'Falta openssl.' >&2; exit 1; }
say 'construyendo taller'
compose build taller >"$work/build.log" 2>&1 || {
  tail -n 40 "$work/build.log" >&2
  echo 'FALLO: no se pudo construir taller.' >&2
  exit 1
}

run_http_01
say 'HTTP-01: en verde'

# (f) Informative: the result is reported and does not fail the check.
if (run_tls_alpn_01); then
  say 'TLS-ALPN-01: en verde'
else
  say 'TLS-ALPN-01: falló (no hace fallar el check)'
fi
