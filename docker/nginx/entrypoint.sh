#!/usr/bin/env sh
set -eu
export ADMIN_URL_PATH="${ADMIN_URL_PATH:-secure-admin-portal/}"
if [ -f /etc/nginx/nginx.conf.template ]; then
  envsubst '${ADMIN_URL_PATH}' < /etc/nginx/nginx.conf.template > /etc/nginx/nginx.conf
fi
exec nginx -g 'daemon off;'
