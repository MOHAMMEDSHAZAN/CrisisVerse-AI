#!/usr/bin/env bash
set -euo pipefail

# CrisisVerse AI — PostgreSQL Custom-Format Backup Utility
# Uses pg_dump (-Fc) with PGPASSWORD env var (never logged), SHA-256 checksum,
# metadata JSON, overwrite protection, bounded timeout, and retention pruning.

BACKUP_DIR="${BACKUP_DIR:-./backups/postgres}"
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-crisisverse}"
DB_USER="${DB_USER:-crisisverse_app}"
RETENTION_COUNT="${RETENTION_COUNT:-7}"
BACKUP_TIMEOUT_SEC="${BACKUP_TIMEOUT_SEC:-300}"
DOCKER_CONTAINER="${DOCKER_CONTAINER:-}"

if [[ -z "${PGPASSWORD:-}" ]]; then
  echo "ERROR: PGPASSWORD must be set in environment." >&2
  exit 2
fi

mkdir -p "${BACKUP_DIR}"
TS="$(date -u +%Y%m%dT%H%M%SZ)"
BASE_NAME="${DB_NAME}_${TS}"
DUMP_FILE="${BACKUP_DIR}/${BASE_NAME}.dump"
SHA_FILE="${DUMP_FILE}.sha256"
META_FILE="${DUMP_FILE}.meta.json"

if [[ -e "${DUMP_FILE}" ]]; then
  echo "ERROR: Refusing to overwrite existing backup file: ${DUMP_FILE}" >&2
  exit 3
fi

run_pg_cmd() {
  if [[ -n "${DOCKER_CONTAINER}" ]]; then
    docker exec -e PGPASSWORD="${PGPASSWORD}" "${DOCKER_CONTAINER}" "$@"
  else
    PGPASSWORD="${PGPASSWORD}" "$@"
  fi
}

START_MS=$(date +%s%3N 2>/dev/null || echo "$(($(date +%s) * 1000))")

PG_VERSION="$(run_pg_cmd psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d "${DB_NAME}" -tAc "SHOW server_version;" | tr -d '[:space:]')"

timeout "${BACKUP_TIMEOUT_SEC}" bash -c '
  set -euo pipefail
  if [[ -n "'"${DOCKER_CONTAINER}"'" ]]; then
    docker exec -e PGPASSWORD="${PGPASSWORD}" "'"${DOCKER_CONTAINER}"'" \
      pg_dump -h "'"${DB_HOST}"'" -p "'"${DB_PORT}"'" -U "'"${DB_USER}"'" -d "'"${DB_NAME}"'" \
      -Fc --no-owner --no-privileges
  else
    PGPASSWORD="${PGPASSWORD}" pg_dump -h "'"${DB_HOST}"'" -p "'"${DB_PORT}"'" -U "'"${DB_USER}"'" -d "'"${DB_NAME}"'" \
      -Fc --no-owner --no-privileges
  fi
' > "${DUMP_FILE}.tmp"

mv -n "${DUMP_FILE}.tmp" "${DUMP_FILE}"

END_MS=$(date +%s%3N 2>/dev/null || echo "$(($(date +%s) * 1000))")
DURATION_MS=$((END_MS - START_MS))
if [[ "${DURATION_MS}" -lt 1 ]]; then DURATION_MS=1; fi
SIZE_BYTES=$(wc -c < "${DUMP_FILE}" | tr -d '[:space:]')
SHA256_SUM="$(sha256sum "${DUMP_FILE}" | awk '{print $1}')"

printf '%s  %s\n' "${SHA256_SUM}" "$(basename "${DUMP_FILE}")" > "${SHA_FILE}"

cat <<EOF > "${META_FILE}"
{
  "database": "${DB_NAME}",
  "postgresServerVersion": "${PG_VERSION}",
  "format": "custom",
  "createdAtUtc": "${TS}",
  "durationMs": ${DURATION_MS},
  "sizeBytes": ${SIZE_BYTES},
  "sha256": "${SHA256_SUM}"
}
EOF

# Prune older backups beyond RETENTION_COUNT (keep newest N)
if [[ "${RETENTION_COUNT}" =~ ^[0-9]+$ ]] && [[ "${RETENTION_COUNT}" -gt 0 ]]; then
  mapfile -t OLD_DUMPS < <(ls -1t "${BACKUP_DIR}/${DB_NAME}_"*.dump 2>/dev/null | tail -n +"$((RETENTION_COUNT + 1))" || true)
  for old in "${OLD_DUMPS[@]}"; do
    rm -f "${old}" "${old}.sha256" "${old}.meta.json"
  done
fi

echo "BACKUP_OK file=${DUMP_FILE} sizeBytes=${SIZE_BYTES} durationMs=${DURATION_MS} sha256=${SHA256_SUM}"
