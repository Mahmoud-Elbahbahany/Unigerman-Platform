#!/usr/bin/env bash
# Let's Encrypt TLS certificate bootstrap script using certbot + shared ACME volumes (HIGH-13)
set -euo pipefail

DOMAIN="${TLS_DOMAIN:?TLS_DOMAIN must be set (e.g. api.unigerman.education)}"
EMAIL="${TLS_EMAIL:?TLS_EMAIL must be set for Let's Encrypt registration}"
CERT_PATH="${CERTBOT_CONF_DIR:-./docker/certbot/conf}"
WEBROOT_PATH="${CERTBOT_WWW_DIR:-./docker/certbot/www}"

mkdir -p "${CERT_PATH}" "${WEBROOT_PATH}"

docker run --rm \
  -v "$(realpath "${CERT_PATH}"):/etc/letsencrypt" \
  -v "$(realpath "${WEBROOT_PATH}"):/var/www/certbot" \
  certbot/certbot:latest certonly \
  --webroot -w /var/www/certbot \
  --email "${EMAIL}" \
  --agree-tos --no-eff-email \
  -d "${DOMAIN}"

if [[ -f "${CERT_PATH}/live/${DOMAIN}/privkey.pem" ]]; then
  chmod 600 "${CERT_PATH}/live/${DOMAIN}/privkey.pem"
fi

echo "TLS certificate provisioned for ${DOMAIN}."
