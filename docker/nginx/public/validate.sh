# shellcheck shell=sh
# Every value checked here is written into the Nginx configuration (research.md, R3).

matches() {
  case $1 in
    *'
'*) return 1 ;;
  esac
  printf '%s\n' "$1" | LC_ALL=C grep -Eq "$2"
}

reject() {
  echo "Configuración pública inválida: $1" >&2
  return 64
}

validate_env() {
  : "${ACME_DIRECTORY_URL:=https://acme-v02.api.letsencrypt.org/directory}"
  : "${ACME_CHALLENGE:=http-01}"
  : "${HSTS_MAX_AGE:=300}"
  : "${TLS_SOURCE:=acme}"
  : "${TALLER_TLS_DIR:=/run/taller-tls}"
  export ACME_DIRECTORY_URL ACME_CHALLENGE HSTS_MAX_AGE

  matches "${TALLER_DOMAIN:-}" '^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$' ||
    { reject 'TALLER_DOMAIN tiene que ser un nombre en minúsculas, sin esquema ni puerto.'; return 64; }
  matches "${ACME_CONTACT:-}" "^[^][@[:space:];{}\"'\$\\]+@[^][@[:space:];{}\"'\$\\]+\$" ||
    { reject 'ACME_CONTACT tiene que ser un email.'; return 64; }
  [ "${ACME_ACCEPT_TOS:-}" = yes ] ||
    { reject 'para aceptar los términos de la autoridad, ACME_ACCEPT_TOS tiene que valer yes.'; return 64; }
  matches "$ACME_DIRECTORY_URL" "^https://[^[:space:];{}\"'\$\\]+\$" ||
    { reject 'ACME_DIRECTORY_URL tiene que ser una URL https://.'; return 64; }
  matches "$ACME_CHALLENGE" '^(http-01|tls-alpn-01)$' ||
    { reject 'ACME_CHALLENGE tiene que ser http-01 o tls-alpn-01.'; return 64; }
  matches "${ACME_PROFILE:-}" '^[a-z0-9-]*$' ||
    { reject 'ACME_PROFILE sólo admite minúsculas, dígitos y guiones.'; return 64; }
  matches "${ACME_TRUSTED_CA:-}" '^(/[^[:space:];{}]*)?$' ||
    { reject 'ACME_TRUSTED_CA tiene que ser una ruta absoluta sin espacios ni punto y coma.'; return 64; }
  [ -z "${ACME_TRUSTED_CA:-}" ] || [ -r "$ACME_TRUSTED_CA" ] ||
    { reject 'ACME_TRUSTED_CA tiene que ser un archivo que se pueda leer.'; return 64; }
  matches "$HSTS_MAX_AGE" '^[0-9]+$' ||
    { reject 'HSTS_MAX_AGE sólo admite dígitos.'; return 64; }
  case $TLS_SOURCE in
    acme) ;;
    static)
      [ -f "$TALLER_TLS_DIR/tls.crt" ] && [ -f "$TALLER_TLS_DIR/tls.key" ] ||
        { reject "con TLS_SOURCE=static faltan tls.crt y tls.key en $TALLER_TLS_DIR."; return 64; }
      ;;
    *) reject 'TLS_SOURCE tiene que ser acme o static.'; return 64 ;;
  esac
}
