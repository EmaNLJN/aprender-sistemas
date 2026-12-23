#!/bin/sh
# C3c end to end against the running stack (FR-052). With Mailpit (profile dev) it follows the eight mails
# and their links; without it (MAIL_REQUIRED=false and the log mailer) it checks the marks and the logs.
# CHECK_MAIL_EXPECT=failed is for a stack whose provider does not answer.
set -u

. backend/api/scripts/check-account.sh

fail=0
body=$(mktemp)
seen=$(mktemp)
admin_jar=""
student_jar=""
guest_jar=""
student_id=""
admin_email=""
student_email=""
invited=""
new_email=""
registered=""
kinds=""
started=$(date -u +%Y-%m-%dT%H:%M:%SZ)
mailpit="http://127.0.0.1:${MAILPIT_PORT:-8025}"

check() {
  if [ "$1" = "$2" ]; then
    echo "ok    $3"
  else
    echo "FALLO $3: esperaba «$2» y llegó «$1»"
    fail=1
  fi
}

abort() {
  echo "ABORTO: $1"
  exit 1
}

cleanup() {
  ledger_ids=${student_id:-0}
  # Only the addresses of this run. Failed jobs stay: their payload is encrypted, so they cannot be told apart
  # from somebody else's, and the scheduler prunes them after 7 days.
  own="'$admin_email', '$student_email', '$invited', '$new_email', '$registered'"
  check_account_sql "DELETE FROM users WHERE email IN ($own); DELETE FROM invitations WHERE email IN ($own); DELETE FROM password_reset_tokens WHERE email IN ($own); DELETE FROM account_deletions WHERE user_id IN ($ledger_ids)" >/dev/null 2>&1
  check_account_close
  rm -f "$body" "$seen" "$admin_jar" "$student_jar" "$guest_jar"
}
trap cleanup EXIT
trap 'abort "interrumpido"' INT TERM HUP

xsrf() {
  awk '$6 == "XSRF-TOKEN" { print $7 }' "$1" | sed -e 's/%3D/=/g' -e 's/%2F/\//g' -e 's/%2B/+/g'
}

call() {
  jar=$1
  user_id=$2
  method=$3
  path=$4
  data=${5:-}
  if [ -n "$data" ]; then
    printf '%s' "$data" | curl -s -o "$body" -w '%{http_code}' -X "$method" -b "$jar" -c "$jar" \
      -H 'Accept: application/json' -H 'Content-Type: application/json' \
      -H "X-XSRF-TOKEN: $(xsrf "$jar")" -H "X-Taller-User: $user_id" --data-binary @- "$base$path"
  else
    curl -s -o "$body" -w '%{http_code}' -X "$method" -b "$jar" -c "$jar" \
      -H 'Accept: application/json' -H "X-XSRF-TOKEN: $(xsrf "$jar")" -H "X-Taller-User: $user_id" "$base$path"
  fi
}

json() {
  node -p "const d = JSON.parse(require('fs').readFileSync(process.argv[1], 'utf8')); $2" "$1"
}

session_user_id() {
  curl -s -b "$1" -H 'Accept: application/json' "$base/api/session" | node -p "JSON.parse(require('fs').readFileSync(0, 'utf8')).user.id"
}

guest() {
  rm -f "$guest_jar"
  guest_jar=$(mktemp)
  curl -s -o /dev/null -c "$guest_jar" "$base/api/session"
}

worker_logs() {
  docker compose logs --no-log-prefix --since "$started" worker-mail 2>&1
}

logged_in_clear() {
  worker_logs | grep -Ec '#(invitacion|restablecer|verificar)=[A-Za-z0-9._-]{20,}|@taller\.invalid'
}

# Waits up to $2 seconds for the SQL of $1 to answer 1.
wait_for_sql() {
  waited=0
  while [ "$waited" -lt "$2" ]; do
    [ "$(check_account_sql "$1")" = 1 ] && return 0
    sleep 2
    waited=$((waited + 2))
  done
  return 1
}

# Waits up to $3 seconds for a not yet read mail to $1 with the subject $2, and prints its text.
# It fails when the mail does not arrive or has an HTML part.
mail_text() {
  # shellcheck disable=SC2016 # the ${} inside belongs to JavaScript
  node -e '
    const fs = require("fs");
    const [base, seenFile, to, subject, seconds] = process.argv.slice(1);
    const read = () => fs.readFileSync(seenFile, "utf8").split("\n");
    const get = async (path) => (await fetch(base + path)).json();
    (async () => {
      const deadline = Date.now() + Number(seconds) * 1000;
      while (Date.now() < deadline) {
        const found = await get("/api/v1/search?query=" + encodeURIComponent(`to:"${to}"`));
        const next = (found.messages ?? []).find((m) => m.Subject === subject && !read().includes(m.ID));
        if (next) {
          fs.appendFileSync(seenFile, next.ID + "\n");
          const message = await get("/api/v1/message/" + next.ID);
          if (message.HTML) process.exit(2);
          process.stdout.write(message.Text.replace(/\r/g, ""));
          return;
        }
        await new Promise((done) => setTimeout(done, 1000));
      }
      process.exit(1);
    })().catch(() => process.exit(1));
  ' "$mailpit" "$seen" "$1" "$2" "$3"
}

# expect_mail <kind> <address> <subject> <seconds>: leaves the text in $mail.
expect_mail() {
  if mail=$(mail_text "$2" "$3" "$4"); then
    echo "ok    llega $1 a Mailpit"
    case " $kinds " in *" $1 "*) ;; *) kinds="$kinds $1" ;; esac
  else
    echo "FALLO no llegó $1, o trajo una parte HTML"
    fail=1
    mail=""
  fi
}

link_token() {
  printf '%s\n' "$mail" | sed -n "s|^$app_url/#$1=\([A-Za-z0-9._-]*\).*|\1|p"
}

addr=$(docker compose port taller 8080 2>/dev/null) || abort "el servicio taller no está levantado"
base="http://$addr"
app_url=$(docker compose exec -T php printenv APP_URL | tr -d '\r\n')
[ "$(docker compose ps --status running --services | grep -cx worker-mail)" = 1 ] || abort "el servicio worker-mail no está corriendo"

echo "== Cuentas de prueba"
check_account_open "$base" admin || abort "no se pudo abrir el admin de prueba"
admin_jar=$CHECK_ACCOUNT_JAR
admin_password=$CHECK_ACCOUNT_PASSWORD
admin_email=$CHECK_ACCOUNT_EMAIL
admin_id=$(session_user_id "$admin_jar")
check_account_open "$base" student || abort "no se pudo abrir el estudiante de prueba"
student_jar=$CHECK_ACCOUNT_JAR
student_password=$CHECK_ACCOUNT_PASSWORD
student_email=$CHECK_ACCOUNT_EMAIL
student_id=$(session_user_id "$student_jar")
[ -n "$admin_id" ] && [ -n "$student_id" ] || abort "no se pudieron leer los ids de las cuentas"
CHECK_ACCOUNT_JAR=""

invited="check-mail-$(openssl rand -hex 6)@taller.invalid"
invite_body="{\"emails\":[\"$invited\"],\"role\":\"student\",\"delivery\":\"email\"}"

invite_by_mail() {
  timing=$(printf '%s' "$invite_body" | curl -s -o "$body" -w '%{http_code} %{time_total}' -X POST -b "$admin_jar" -c "$admin_jar" \
    -H 'Accept: application/json' -H 'Content-Type: application/json' \
    -H "X-XSRF-TOKEN: $(xsrf "$admin_jar")" -H "X-Taller-User: $admin_id" --data-binary @- "$base/api/admin/invitations")
  check "${timing%% *} $(json "$body" 'd.data[0].result + " " + ("url" in d.data[0])')" '200 created false' \
    "el admin invita por correo y la respuesta no trae url"
  request_seconds=${timing##* }
}

forgot_password() {
  guest
  check "$(call "$guest_jar" "" POST /api/auth/forgot-password "{\"email\":\"$student_email\"}")" 202 "forgot-password responde 202"
}

reset_with() {
  guest
  check "$(call "$guest_jar" "" POST /api/auth/reset-password \
    "{\"token\":\"$1\",\"email\":\"$student_email\",\"password\":\"$2\",\"password_confirmation\":\"$2\"}")" 200 \
    "el link restablece la contraseña"
}

if [ "${CHECK_MAIL_EXPECT:-}" = failed ]; then
  echo "== Proveedor caído"
  failed_before=$(check_account_sql "SELECT COALESCE(MAX(id), 0) FROM failed_jobs")
  invite_by_mail
  check "$(awk -v seconds="$request_seconds" 'BEGIN { print (seconds < 1) ? "si" : "no" }')" si \
    "el pedido no esperó al proveedor ($request_seconds s)"
  if wait_for_sql "SELECT send_failed_at IS NOT NULL AND sent_at IS NULL FROM invitations WHERE email = '$invited'" 60; then
    check si si "la invitación queda con send_failed_at"
  else
    check no si "la invitación queda con send_failed_at en menos de un minuto"
  fi
  check "$(check_account_sql "SELECT COUNT(*) > 0 FROM failed_jobs WHERE queue = 'mail' AND id > $failed_before")" 1 "failed_jobs tiene la fila"
  check "$(check_account_sql "SELECT COUNT(*) FROM failed_jobs WHERE queue = 'mail' AND (exception LIKE '%$invited%' OR payload LIKE '%$invited%')")" 0 \
    "failed_jobs no tiene la dirección"
  check "$(worker_logs | grep -c '"message":"mail.failed"' | awk '{ print ($1 > 0) ? "si" : "no" }')" si "worker-mail registra mail.failed"
  check "$(logged_in_clear)" 0 "los registros de worker-mail no tienen tokens ni direcciones"
  exit "$fail"
fi

if [ "$(docker compose ps --status running --services | grep -cx mailpit)" != 1 ]; then
  echo "== Sin Mailpit"
  invite_by_mail
  if wait_for_sql "SELECT sent_at IS NOT NULL FROM invitations WHERE email = '$invited'" 30; then
    check si si "la invitación queda con sent_at"
  else
    check no si "la invitación queda con sent_at en 30 segundos o menos"
  fi
  # A student, not the admin: an admin never receives a recovery mail from forgot-password.
  recovery_started=$(date +%s)
  forgot_password
  recovered=no
  while [ $(($(date +%s) - recovery_started)) -lt 180 ]; do
    if worker_logs | grep -F '"message":"mail.sent"' | grep -qF '"kind":"password_reset"'; then
      recovered=si
      break
    fi
    sleep 3
  done
  check "$recovered" si "la recuperación sale en 3 minutos o menos"
  echo "info  la recuperación tardó $(($(date +%s) - recovery_started)) segundos (SC-002)"
  check "$(logged_in_clear)" 0 "los registros de worker-mail no tienen tokens ni direcciones"
  echo "LÍMITE: sin Mailpit, que el link abra queda como verificación manual (FR-052)."
  exit "$fail"
fi

echo "== Invitación"
invite_by_mail
expect_mail invitation "$invited" "Te invitaron al Taller Rust y Go" 30
guest
check "$(call "$guest_jar" "" POST /api/auth/invitations/lookup "{\"token\":\"$(link_token invitacion)\"}")" 200 "el link de la invitación abre"
check "$(check_account_sql "SELECT sent_at IS NOT NULL FROM invitations WHERE email = '$invited'")" 1 "la invitación tiene sent_at"

echo "== Recuperación pedida por el admin y aviso de contraseña"
check "$(call "$admin_jar" "$admin_id" POST /api/auth/confirm-password "{\"password\":\"$admin_password\"}")" 201 \
  "el admin reconfirma la contraseña"
check "$(call "$admin_jar" "$admin_id" POST "/api/admin/users/$student_id/password-reset")" 202 "el admin pide la recuperación"
expect_mail password_reset "$student_email" "Elegí otra contraseña para el Taller Rust y Go" 30
student_password=$(openssl rand -hex 16)
reset_with "$(link_token restablecer)" "$student_password"
expect_mail password_changed "$student_email" "Cambió la contraseña de tu cuenta del taller" 30

echo "== Recuperación por forgot-password"
recovery_started=$(date +%s)
forgot_password
expect_mail password_reset "$student_email" "Elegí otra contraseña para el Taller Rust y Go" 180
echo "info  la recuperación tardó $(($(date +%s) - recovery_started)) segundos (SC-002)"
student_password=$(openssl rand -hex 16)
reset_with "$(link_token restablecer)" "$student_password"

echo "== Rol de admin"
check "$(call "$admin_jar" "$admin_id" PATCH "/api/admin/users/$student_id" '{"role":"admin"}')" 200 "el admin promueve al estudiante"
expect_mail admin_role "$student_email" "Ahora administrás el Taller Rust y Go" 30
check "$(call "$admin_jar" "$admin_id" PATCH "/api/admin/users/$student_id" '{"role":"student"}')" 200 "y lo vuelve a student"

echo "== Cambio de email"
new_email="check-mail-nuevo-$(openssl rand -hex 6)@taller.invalid"
docker compose exec -T php php artisan taller:change-email "$student_email" "$new_email" >/dev/null
check "$?" 0 "taller:change-email cambia el email"
expect_mail email_changed "$student_email" "Cambió el email de tu cuenta del taller" 30
expect_mail email_changed "$new_email" "Cambió el email de tu cuenta del taller" 30

echo "== Cuenta borrada"
guest
check "$(call "$guest_jar" "" POST /api/auth/login "{\"email\":\"$new_email\",\"password\":\"$student_password\"}")" 200 \
  "ingresa con la dirección nueva"
check "$(call "$guest_jar" "$student_id" POST /api/auth/confirm-password "{\"password\":\"$student_password\"}")" 201 \
  "reconfirma la contraseña"
check "$(call "$guest_jar" "$student_id" DELETE /api/me)" 202 "pide borrar su cuenta"
expect_mail account_deleted "$new_email" "Borramos tu cuenta del Taller Rust y Go" 180

required=6
if [ "$(curl -s -H 'Accept: application/json' "$base/api/session" | node -p "JSON.parse(require('fs').readFileSync(0, 'utf8')).features.registration")" = true ]; then
  echo "== Registro"
  required=8
  registered="check-mail-reg-$(openssl rand -hex 6)@taller.invalid"
  password=$(openssl rand -hex 16)
  privacy_version=$(docker compose exec -T -e HOME=/tmp php php artisan tinker --execute="echo config('taller.privacy_version');" | tr -d '\r\n')
  register_body="{\"name\":\"Check\",\"email\":\"$registered\",\"password\":\"$password\",\"password_confirmation\":\"$password\",\"privacyVersion\":\"$privacy_version\"}"
  guest
  check "$(call "$guest_jar" "" POST /api/auth/register "$register_body")" 201 "el registro responde 201"
  registered_id=$(json "$body" 'd.data.id')
  expect_mail email_verification "$registered" "Confirmá tu email para el Taller Rust y Go" 30
  check "$(call "$guest_jar" "$registered_id" POST /api/auth/email/verify "{\"token\":\"$(link_token verificar)\"}")" 204 \
    "el link verifica la cuenta"
  guest
  check "$(call "$guest_jar" "" POST /api/auth/register "$register_body")" 422 "el segundo registro responde 422"
  expect_mail registration_attempt "$registered" "Alguien intentó crear una cuenta con tu email" 30
fi

echo "== Registros"
check "$(logged_in_clear)" 0 "los registros de worker-mail no tienen tokens ni direcciones"

arrived=$(echo "$kinds" | wc -w | tr -d ' ')
echo "info  $arrived de 8 tipos de correo llegaron a Mailpit"
if [ "$arrived" -lt "$required" ]; then
  echo "FALLO faltan tipos de correo: llegaron$kinds"
  fail=1
fi
exit "$fail"
