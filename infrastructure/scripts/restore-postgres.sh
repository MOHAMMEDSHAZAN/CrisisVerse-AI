#!/usr/bin/env bash
set -euo pipefail

# CrisisVerse AI — PostgreSQL Restoration Utility
# Restores a verified custom-format backup into a TARGET database.
# Never overwrites source DB unless --allow-overwrite is explicitly passed.
# Supports --revoke-sessions to invalidate active auth_sessions and bump security_version
# so older backups cannot resurrect sessions revoked after backup creation.

DUMP_FILE=""
TARGET_DB=""
SOURCE_DB="${SOURCE_DB:-crisisverse}"
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_USER="${DB_USER:-cv_ci_admin}"
APP_DB_USER="${APP_DB_USER:-crisisverse_app}"
DOCKER_CONTAINER="${DOCKER_CONTAINER:-}"
RESTORE_TIMEOUT_SEC="${RESTORE_TIMEOUT_SEC:-300}"
ALLOW_OVERWRITE="false"
REVOKE_SESSIONS="false"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --file) DUMP_FILE="$2"; shift 2 ;;
    --target-db) TARGET_DB="$2"; shift 2 ;;
    --source-db) SOURCE_DB="$2"; shift 2 ;;
    --allow-overwrite) ALLOW_OVERWRITE="true"; shift ;;
    --revoke-sessions) REVOKE_SESSIONS="true"; shift ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
done

if [[ -z "${DUMP_FILE}" || -z "${TARGET_DB}" ]]; then
  echo "Usage: $0 --file <dump> --target-db <db> [--source-db <db>] [--allow-overwrite] [--revoke-sessions]" >&2
  exit 2
fi

if [[ -z "${PGPASSWORD:-}" ]]; then
  echo "ERROR: PGPASSWORD must be set in environment." >&2
  exit 2
fi

if [[ "${TARGET_DB}" == "${SOURCE_DB}" && "${ALLOW_OVERWRITE}" != "true" ]]; then
  echo "ERROR: Refusing to restore into source database '${SOURCE_DB}' without --allow-overwrite." >&2
  exit 3
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DOCKER_CONTAINER="${DOCKER_CONTAINER}" "${SCRIPT_DIR}/verify-backup.sh" "${DUMP_FILE}"

run_psql() {
  local db="$1"
  local sql="$2"
  if [[ -n "${DOCKER_CONTAINER}" ]]; then
    docker exec -e PGPASSWORD="${PGPASSWORD}" "${DOCKER_CONTAINER}" \
      psql -v ON_ERROR_STOP=1 -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d "${db}" -c "${sql}"
  else
    PGPASSWORD="${PGPASSWORD}" \
      psql -v ON_ERROR_STOP=1 -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d "${db}" -c "${sql}"
  fi
}

START_MS=$(date +%s%3N 2>/dev/null || echo "$(($(date +%s) * 1000))")

# Ensure clean target database with PostGIS extension enabled
run_psql "postgres" "DROP DATABASE IF EXISTS \"${TARGET_DB}\";"
run_psql "postgres" "CREATE DATABASE \"${TARGET_DB}\" OWNER \"${APP_DB_USER}\";"
run_psql "${TARGET_DB}" "CREATE EXTENSION IF NOT EXISTS postgis;"

if [[ -n "${DOCKER_CONTAINER}" ]]; then
  LIST_FILE="$(mktemp)"
  trap 'rm -f "${LIST_FILE}"' EXIT
  docker exec -i "${DOCKER_CONTAINER}" pg_restore --list < "${DUMP_FILE}" \
    | grep -vE 'EXTENSION.*postgis|TABLE DATA public spatial_ref_sys' > "${LIST_FILE}"
  docker cp "${DUMP_FILE}" "${DOCKER_CONTAINER}:/tmp/restore.dump"
  docker cp "${LIST_FILE}" "${DOCKER_CONTAINER}:/tmp/restore.list"
  timeout "${RESTORE_TIMEOUT_SEC}" docker exec -e PGPASSWORD="${PGPASSWORD}" "${DOCKER_CONTAINER}" \
    pg_restore -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d "${TARGET_DB}" \
    --no-owner --no-privileges --role="${APP_DB_USER}" --exit-on-error --use-list=/tmp/restore.list /tmp/restore.dump
  docker exec "${DOCKER_CONTAINER}" rm -f /tmp/restore.dump /tmp/restore.list
else
  LIST_FILE="$(mktemp)"
  trap 'rm -f "${LIST_FILE}"' EXIT
  pg_restore --list "${DUMP_FILE}" \
    | grep -vE 'EXTENSION.*postgis|TABLE DATA public spatial_ref_sys' > "${LIST_FILE}"
  timeout "${RESTORE_TIMEOUT_SEC}" env PGPASSWORD="${PGPASSWORD}" \
    pg_restore -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d "${TARGET_DB}" \
    --no-owner --no-privileges --role="${APP_DB_USER}" --exit-on-error --use-list="${LIST_FILE}" "${DUMP_FILE}"
fi

# Grant privileges to app user on restored tables/sequences
run_psql "${TARGET_DB}" "GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO \"${APP_DB_USER}\"; GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO \"${APP_DB_USER}\";"

if [[ "${REVOKE_SESSIONS}" == "true" ]]; then
  run_psql "${TARGET_DB}" "UPDATE auth_sessions SET status = 'REVOKED', revocation_reason = 'POST_RESTORE_POLICY', revoked_at = NOW() WHERE status = 'ACTIVE'; UPDATE user_accounts SET security_version = security_version + 1;"
fi

END_MS=$(date +%s%3N 2>/dev/null || echo "$(($(date +%s) * 1000))")
DURATION_MS=$((END_MS - START_MS))

echo "RESTORE_OK targetDb=${TARGET_DB} durationMs=${DURATION_MS} revokeSessions=${REVOKE_SESSIONS}"
