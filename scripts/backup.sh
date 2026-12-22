#!/bin/sh
# ---------------------------------------------------------------------------
# Lattice Postgres backup (C2).
#
# Dumps the database, compresses it, and copies it OFF-SITE via rclone. Designed
# to be tiny, transparent, and dependency-light: only `pg_dump`, `gzip`, and
# `rclone` are required (all present in the compose `backup` service).
#
# Run one-shot:      sh scripts/backup.sh
# Run on a schedule: the compose `backup` service loops this every
#                    BACKUP_INTERVAL_SECONDS (see docker-compose.yml).
#
# Restore drill + full SOP: docs/OPERATIONS.md
# ---------------------------------------------------------------------------
set -eu
umask 077

# --- Config (all overridable via env) --------------------------------------
PGHOST="${POSTGRES_SERVER:-db}"
PGPORT="${POSTGRES_PORT:-5432}"
PGUSER="${POSTGRES_USER:-postgres}"
PGDATABASE="${POSTGRES_DB:-roadmap}"
export PGPASSWORD="${POSTGRES_PASSWORD:?Set POSTGRES_PASSWORD before using this command}"

# rclone remote target, e.g. "b2:lattice-backups" or "s3:my-bucket/lattice".
# REQUIRED for the off-site copy; if unset the dump is kept locally only and a
# loud warning is printed (so a misconfigured backup never *looks* healthy).
RCLONE_REMOTE="${RCLONE_REMOTE:-}"

# Local staging dir + how many local dumps to keep.
BACKUP_DIR="${BACKUP_DIR:-/backups}"
LOCAL_RETENTION="${LOCAL_RETENTION:-7}"

# Timestamp is passed in (or falls back to `date`) so the filename is sortable.
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
FILE="lattice-${PGDATABASE}-${STAMP}.sql.gz"
DEST="${BACKUP_DIR}/${FILE}"

mkdir -p "${BACKUP_DIR}"

echo "[backup] starting database backup"
# pg_dump must succeed before publishing or rotating any archive. A pipeline
# would otherwise accept a successful gzip of a partial dump.
TEMP_FILE="$(mktemp "${BACKUP_DIR}/.partial.XXXXXXXX")"
trap 'rm -f "${TEMP_FILE}"' EXIT
pg_dump \
  --host="${PGHOST}" --port="${PGPORT}" --username="${PGUSER}" \
  --dbname="${PGDATABASE}" \
  --no-owner --no-privileges --format=plain --compress=9 > "${TEMP_FILE}"
gzip -t "${TEMP_FILE}"

SIZE="$(wc -c < "${TEMP_FILE}")"
if [ "${SIZE}" -lt 100 ]; then
  echo "[backup] FATAL: dump is suspiciously small (${SIZE} bytes); aborting." >&2
  exit 1
fi
mv "${TEMP_FILE}" "${DEST}"
echo "[backup] wrote ${SIZE} bytes"

if [ -n "${RCLONE_REMOTE}" ]; then
  echo "[backup] uploading to configured remote"
  rclone copyto "${DEST}" "${RCLONE_REMOTE}/${FILE}"
  echo "[backup] off-site copy complete"
  # Prune remote copies older than REMOTE_RETENTION_DAYS (default 30).
  rclone delete --include "/lattice-${PGDATABASE}-*.sql.gz" --min-age "${REMOTE_RETENTION_DAYS:-30}d" "${RCLONE_REMOTE}/"
else
  echo "[backup] WARNING: RCLONE_REMOTE is unset — dump kept LOCAL ONLY." >&2
  echo "[backup] WARNING: this is NOT a disaster-recovery backup. Set RCLONE_REMOTE." >&2
fi

# Prune old local dumps, keeping the newest LOCAL_RETENTION.
ls -1t "${BACKUP_DIR}"/lattice-*.sql.gz 2>/dev/null \
  | tail -n +"$((LOCAL_RETENTION + 1))" \
  | while read -r old; do
      echo "[backup] pruning local ${old}"
      rm -f "${old}"
    done

echo "[backup] done: ${FILE}"
