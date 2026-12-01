#!/usr/bin/env bash
# Encrypted PostgreSQL backup script with off-volume SSH/rsync sync (CRIT-12, FR-020)
set -euo pipefail
umask 077

export TZ="Africa/Cairo"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
DB_NAME="${POSTGRES_DB:-unigerman}"
DB_USER="${POSTGRES_USER:-unigerman_app}"
DB_CONTAINER="${POSTGRES_CONTAINER:-unigerman_postgres}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
ENVIRONMENT="${ENVIRONMENT:-production}"

if [[ -z "${AGE_PUBLIC_KEY:-}" ]]; then
  echo "ERROR: AGE_PUBLIC_KEY is required for encrypted backups." >&2
  exit 1
fi

if [[ "${ENVIRONMENT}" == "production" && -z "${BACKUP_REMOTE_DEST:-}" ]]; then
  echo "ERROR: BACKUP_REMOTE_DEST (rsync/SSH target) is required in production." >&2
  exit 1
fi

command -v age >/dev/null 2>&1 || { echo "ERROR: age CLI not found." >&2; exit 1; }
command -v docker >/dev/null 2>&1 || { echo "ERROR: docker CLI not found." >&2; exit 1; }

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

OUT_FILE="${BACKUP_DIR}/${DB_NAME}_${TIMESTAMP}.sql.gz.age"
TMP_FILE="${OUT_FILE}.tmp"
trap 'rm -f "${TMP_FILE}"' EXIT

echo "[${TIMESTAMP}] Starting encrypted PostgreSQL backup for ${DB_NAME}..."
docker exec "${DB_CONTAINER}" pg_dump -U "${DB_USER}" -d "${DB_NAME}" --no-owner --no-acl \
  | gzip -9 \
  | age -r "${AGE_PUBLIC_KEY}" -o "${TMP_FILE}"

if [[ ! -s "${TMP_FILE}" ]]; then
  echo "ERROR: Generated encrypted backup is empty." >&2
  exit 1
fi

mv "${TMP_FILE}" "${OUT_FILE}"
chmod 600 "${OUT_FILE}"

if [[ -n "${BACKUP_REMOTE_DEST:-}" ]]; then
  command -v rsync >/dev/null 2>&1 || { echo "ERROR: rsync not found for off-volume sync." >&2; exit 1; }
  echo "[${TIMESTAMP}] Syncing ${OUT_FILE} to ${BACKUP_REMOTE_DEST}..."
  rsync -az --chmod=F600 "${OUT_FILE}" "${BACKUP_REMOTE_DEST}"
fi

# Only prune old local backups AFTER a verified backup & sync succeeded
find "${BACKUP_DIR}" -maxdepth 1 -type f -name "${DB_NAME}_*.sql.gz.age" -mtime +"${RETENTION_DAYS}" -delete
echo "[${TIMESTAMP}] Backup completed successfully: ${OUT_FILE}"
