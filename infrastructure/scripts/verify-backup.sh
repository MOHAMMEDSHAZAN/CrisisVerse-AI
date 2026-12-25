#!/usr/bin/env bash
set -euo pipefail

# CrisisVerse AI — PostgreSQL Backup Verification Utility
# Verifies SHA-256 checksum, metadata JSON, and pg_restore --list TOC integrity.

DUMP_FILE="${1:-}"
DOCKER_CONTAINER="${DOCKER_CONTAINER:-}"

if [[ -z "${DUMP_FILE}" || ! -f "${DUMP_FILE}" ]]; then
  echo "ERROR: Backup dump file not found: ${DUMP_FILE}" >&2
  exit 2
fi

SHA_FILE="${DUMP_FILE}.sha256"
META_FILE="${DUMP_FILE}.meta.json"

if [[ ! -f "${SHA_FILE}" ]]; then
  echo "ERROR: Missing checksum file: ${SHA_FILE}" >&2
  exit 3
fi

EXPECTED_SHA="$(awk '{print $1}' "${SHA_FILE}")"
ACTUAL_SHA="$(sha256sum "${DUMP_FILE}" | awk '{print $1}')"

if [[ "${EXPECTED_SHA}" != "${ACTUAL_SHA}" ]]; then
  echo "ERROR: Checksum mismatch! expected=${EXPECTED_SHA} actual=${ACTUAL_SHA}" >&2
  exit 4
fi

if [[ ! -f "${META_FILE}" ]]; then
  echo "ERROR: Missing metadata file: ${META_FILE}" >&2
  exit 5
fi

if [[ -n "${DOCKER_CONTAINER}" ]]; then
  TOC_COUNT="$(docker exec -i "${DOCKER_CONTAINER}" pg_restore --list < "${DUMP_FILE}" | grep -vc '^;' || true)"
else
  TOC_COUNT="$(pg_restore --list "${DUMP_FILE}" | grep -vc '^;' || true)"
fi

if [[ "${TOC_COUNT}" -le 0 ]]; then
  echo "ERROR: Backup TOC is empty or unreadable." >&2
  exit 6
fi

echo "VERIFY_BACKUP_OK file=${DUMP_FILE} sha256=${ACTUAL_SHA} tocEntries=${TOC_COUNT}"
