#!/usr/bin/env sh
set -eu

export ADMIN_URL_PATH="${ADMIN_URL_PATH:-secure-admin-portal/}"
CERT_DIR="/etc/letsencrypt/live/unigerman.education"

# Generate fallback self-signed cert on fresh deploy if Let's Encrypt certs are absent
if [ ! -f "${CERT_DIR}/fullchain.pem" ] || [ ! -f "${CERT_DIR}/privkey.pem" ]; then
  mkdir -p "${CERT_DIR}"
  openssl req -x509 -nodes -newkey rsa:2048 -days 1 \
    -keyout "${CERT_DIR}/privkey.pem" \
    -out "${CERT_DIR}/fullchain.pem" \
    -subj "/CN=unigerman.education" 2>/dev/null
fi

if [ -f /etc/nginx/nginx.conf.template ]; then
  envsubst '${ADMIN_URL_PATH}' < /etc/nginx/nginx.conf.template > /etc/nginx/nginx.conf
fi

exec nginx -g 'daemon off;'
