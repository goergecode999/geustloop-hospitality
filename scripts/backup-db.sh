#!/usr/bin/env bash
set -euo pipefail

# GuestLoop Hospitality Solutions - Automated PostgreSQL Backup Script
# Works both on a Docker host (docker exec guestloop-postgres) and direct local pg_dump.

BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
STAMP="$(date +%Y%m%d-%H%M%S)"
OUTFILE="${BACKUP_DIR}/guestloop-${STAMP}.dump"

mkdir -p "${BACKUP_DIR}"

if command -v docker >/dev/null 2>&1 && docker ps --format '{{.Names}}' | grep -q '^guestloop-postgres$'; then
  echo "[Backup] Dumping PostgreSQL from Docker container guestloop-postgres..."
  docker exec guestloop-postgres pg_dump -U "${POSTGRES_USER:-guestloop}" -Fc "${POSTGRES_DB:-guestloop}" > "${OUTFILE}"
else
  if [ -z "${DATABASE_URL:-}" ]; then
    echo "[Backup] ERROR: Set DATABASE_URL or start guestloop-postgres container." >&2
    exit 1
  fi
  echo "[Backup] Dumping PostgreSQL from DATABASE_URL..."
  pg_dump "${DATABASE_URL}" -Fc -f "${OUTFILE}"
fi

echo "[Backup] Created ${OUTFILE} ($(du -h "${OUTFILE}" | cut -f1))"

# Prune old backups beyond retention period
find "${BACKUP_DIR}" -name "guestloop-*.dump" -type f -mtime +"${RETENTION_DAYS}" -delete
echo "[Backup] Pruned backups older than ${RETENTION_DAYS} days."
