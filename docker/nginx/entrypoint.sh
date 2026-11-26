#!/bin/sh
set -e

if [ ! -f /etc/letsencrypt/live/unigerman.education/fullchain.pem ]; then
    echo "Provisioning self-signed fallback certificate for local development..."
    mkdir -p /etc/letsencrypt/live/unigerman.education
    openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
        -keyout /etc/letsencrypt/live/unigerman.education/privkey.pem \
        -out /etc/letsencrypt/live/unigerman.education/fullchain.pem \
        -subj "/CN=unigerman.education"
fi

mkdir -p /var/cache/nginx/catalog_images
chown -R nginx:nginx /var/cache/nginx

exec nginx -g "daemon off;"
