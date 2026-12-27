#!/usr/bin/env bash
set -euo pipefail

# GuestLoop Hospitality Solutions - PostgreSQL Restore Script
# Usage: ./scripts/restore-db.sh ./backups/guestloop-20261227-020000.dump

DUMP_FILE="${1:-}"
if [ -z "${DUMP_FILE}" ] || [ ! -f "${DUMP_FILE}" ]; then
  echo "Usage: $0 <path-to-guestloop.dump>" >&2
  exit 1
fi

echo "[Restore] WARNING: This will restore ${DUMP_FILE} into the configured PostgreSQL database."
read -r -p "Type RESTORE to continue: " CONFIRM
if [ "${CONFIRM}" != "RESTORE" ]; then
  echo "[Restore] Aborted."
  exit 0
fi

if command -v docker >/dev/null 2>&1 && docker ps --format '{{.Names}}' | grep -q '^guestloop-postgres$'; then
  echo "[Restore] Restoring into Docker container guestloop-postgres..."
  docker exec -i guestloop-postgres pg_restore -U "${POSTGRES_USER:-guestloop}" -d "${POSTGRES_DB:-guestloop}" --clean --if-exists < "${DUMP_FILE}"
else
  if [ -z "${DATABASE_URL:-}" ]; then
    echo "[Restore] ERROR: Set DATABASE_URL or start guestloop-postgres container." >&2
    exit 1
  fi
  echo "[Restore] Restoring into DATABASE_URL..."
  pg_restore "${DATABASE_URL}" --clean --if-exists "${DUMP_FILE}"
fi

echo "[Restore] Database restored successfully from ${DUMP_FILE}."
