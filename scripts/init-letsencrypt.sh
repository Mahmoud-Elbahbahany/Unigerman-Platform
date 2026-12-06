#!/usr/bin/env bash
# Let's Encrypt TLS certificate bootstrap script using certbot + Docker Compose shared volumes
set -euo pipefail

DOMAIN="${DOMAIN_NAME:-${TLS_DOMAIN:?DOMAIN_NAME or TLS_DOMAIN must be set (e.g. unigerman.education)}}"
EMAIL="${LETSENCRYPT_EMAIL:-${TLS_EMAIL:?LETSENCRYPT_EMAIL or TLS_EMAIL must be set for Let's Encrypt registration}}"
COMPOSE_PROJECT="${COMPOSE_PROJECT_NAME:-unigerman-platform}"
CERTS_VOLUME="${CERTS_VOLUME:-${COMPOSE_PROJECT}_certs_data}"
WEBROOT_VOLUME="${WEBROOT_VOLUME:-${COMPOSE_PROJECT}_certbot_www}"

docker run --rm \
  -v "${CERTS_VOLUME}:/etc/letsencrypt" \
  -v "${WEBROOT_VOLUME}:/var/www/certbot" \
  certbot/certbot:v3.2.0 certonly \
  --webroot -w /var/www/certbot \
  --email "${EMAIL}" \
  --agree-tos --no-eff-email \
  -d "${DOMAIN}"

echo "TLS certificate provisioned for ${DOMAIN} in volume ${CERTS_VOLUME}."
