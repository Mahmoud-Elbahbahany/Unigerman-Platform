#!/bin/bash
# ==============================================================================
# UniGerman Let's Encrypt TLS Certificate Provisioning Helper
# Sets up Let's Encrypt certificates for Nginx TLS termination
# ==============================================================================

set -euo pipefail

DOMAIN="${DOMAIN_NAME:-unigerman.education}"
EMAIL="${LETSENCRYPT_EMAIL:-admin@unigerman.education}"
DATA_PATH="./certs_data"

if [ -d "$DATA_PATH/live/$DOMAIN" ]; then
    echo "Certificates already exist for $DOMAIN in $DATA_PATH. Skipping initial generation."
    exit 0
fi

echo "Creating dummy certificate for $DOMAIN to allow Nginx startup..."
mkdir -p "$DATA_PATH/live/$DOMAIN"

if command -v openssl >/dev/null 2>&1; then
    openssl req -x509 -nodes -newkey rsa:2048 -days 1 \
        -keyout "$DATA_PATH/live/$DOMAIN/privkey.pem" \
        -out "$DATA_PATH/live/$DOMAIN/fullchain.pem" \
        -subj "/CN=localhost"
    echo "Self-signed certificate generated for bootstrap."
fi

echo "Ready for production Certbot issuance via Nginx ACME challenge."
