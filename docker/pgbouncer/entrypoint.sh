#!/bin/bash
set -e

USER="${POSTGRES_USER:-unigerman_app}"
PASSWORD="${POSTGRES_PASSWORD:-test_password}"

# Populate userlist.txt dynamically from environment variables
cat <<EOF > /etc/pgbouncer/userlist.txt
"${USER}" "${PASSWORD}"
"postgres" "${PASSWORD}"
EOF

chown postgres:postgres /etc/pgbouncer/userlist.txt
chmod 600 /etc/pgbouncer/userlist.txt

exec su-exec postgres pgbouncer /etc/pgbouncer/pgbouncer.ini
