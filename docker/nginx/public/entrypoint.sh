#!/bin/sh
set -eu

src=/usr/local/share/taller/nginx-public
out=/etc/nginx/taller.d

. "$src/validate.sh"
validate_env || exit 64

ACME_PROFILE_LINE=""
[ -z "${ACME_PROFILE:-}" ] || ACME_PROFILE_LINE="profile ${ACME_PROFILE};"
ACME_TRUSTED_CA_LINE=""
[ -z "${ACME_TRUSTED_CA:-}" ] || ACME_TRUSTED_CA_LINE="ssl_trusted_certificate ${ACME_TRUSTED_CA};"
export ACME_PROFILE_LINE ACME_TRUSTED_CA_LINE

# Only these are replaced: Nginx keeps its own variables, such as $request_uri.
vars='${TALLER_DOMAIN} ${ACME_CONTACT} ${ACME_DIRECTORY_URL} ${ACME_CHALLENGE} ${ACME_PROFILE_LINE} ${ACME_TRUSTED_CA_LINE} ${HSTS_MAX_AGE}'
render() { envsubst "$vars" < "$src/$1.conf.template"; }

if [ "$TLS_SOURCE" = acme ]; then
  echo 'load_module modules/ngx_http_acme_module.so;' > "$out/main.conf"
  { render http; render http-acme; } > "$out/http.conf"
  { render server; render server-acme; } > "$out/server.conf"
else
  : > "$out/main.conf"
  render http > "$out/http.conf"
  { render server; render server-static; } > "$out/server.conf"
fi

nginx -t
[ "${1:-}" = --check ] && exit 0
exec nginx -g 'daemon off;'
