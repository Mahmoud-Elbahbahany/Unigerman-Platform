#!/usr/bin/env bash
# Encrypted PostgreSQL restore verification script (CRIT-12, FR-020)
set -euo pipefail
umask 077

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <path-to-backup.sql.gz.age>" >&2
  exit 1
fi

BACKUP_FILE="$1"
DB_NAME="${POSTGRES_DB:-unigerman}"
DB_USER="${POSTGRES_USER:-unigerman_app}"
DB_CONTAINER="${POSTGRES_CONTAINER:-unigerman_postgres}"

if [[ ! -f "${BACKUP_FILE}" || ! -s "${BACKUP_FILE}" ]]; then
  echo "ERROR: Backup file does not exist or is empty: ${BACKUP_FILE}" >&2
  exit 1
fi

if [[ -z "${AGE_IDENTITY_FILE:-}" || ! -f "${AGE_IDENTITY_FILE}" ]]; then
  echo "ERROR: AGE_IDENTITY_FILE must point to a valid age private key." >&2
  exit 1
fi

command -v age >/dev/null 2>&1 || { echo "ERROR: age CLI not found." >&2; exit 1; }
command -v docker >/dev/null 2>&1 || { echo "ERROR: docker CLI not found." >&2; exit 1; }

echo "Restoring encrypted backup ${BACKUP_FILE} into ${DB_NAME}..."
age -d -i "${AGE_IDENTITY_FILE}" "${BACKUP_FILE}" \
  | gunzip \
  | docker exec -i "${DB_CONTAINER}" psql -v ON_ERROR_STOP=1 -U "${DB_USER}" -d "${DB_NAME}"

TABLE_COUNT="$(docker exec "${DB_CONTAINER}" psql -tAc "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public';" -U "${DB_USER}" -d "${DB_NAME}" | tr -d '[:space:]')"
if [[ -z "${TABLE_COUNT}" || "${TABLE_COUNT}" -le 0 ]]; then
  echo "ERROR: Restore verification failed — public schema has 0 tables." >&2
  exit 1
fi

echo "Restore verified successfully: ${TABLE_COUNT} tables present in public schema."
