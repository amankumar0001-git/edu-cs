#!/bin/sh
# ---------------------------------------------------------------------------
# Lattice Postgres restore (C2). The other half of scripts/backup.sh.
#
# Restores a gzipped pg_dump into a target database. Use for the mandatory
# restore drill (docs/OPERATIONS.md) and for real disaster recovery.
#
#   sh scripts/restore.sh <dump.sql.gz>            # restore into POSTGRES_DB
#   RESTORE_DB=roadmap_drill sh scripts/restore.sh <dump.sql.gz>   # into a scratch DB
#
# Pull a dump from off-site first with:
#   rclone copy "$RCLONE_REMOTE/lattice-roadmap-<stamp>.sql.gz" .
# ---------------------------------------------------------------------------
set -eu

DUMP="${1:-}"
if [ -z "${DUMP}" ] || [ ! -f "${DUMP}" ]; then
  echo "usage: sh scripts/restore.sh <path-to-dump.sql.gz>" >&2
  exit 2
fi

PGHOST="${POSTGRES_SERVER:-db}"
PGPORT="${POSTGRES_PORT:-5432}"
PGUSER="${POSTGRES_USER:-postgres}"
# Restore into a scratch DB by default in drills; override with RESTORE_DB.
TARGET_DB="${RESTORE_DB:-${POSTGRES_DB:-roadmap}}"
export PGPASSWORD="${POSTGRES_PASSWORD:-postgres}"

echo "[restore] restoring ${DUMP} -> ${TARGET_DB}@${PGHOST}:${PGPORT}"

# Create the target DB if it does not exist (ignore "already exists").
createdb --host="${PGHOST}" --port="${PGPORT}" --username="${PGUSER}" "${TARGET_DB}" 2>/dev/null || true

gunzip -c "${DUMP}" \
  | psql --host="${PGHOST}" --port="${PGPORT}" --username="${PGUSER}" \
         --dbname="${TARGET_DB}" --set ON_ERROR_STOP=on --single-transaction

echo "[restore] done. Verify row counts, e.g.:"
echo "  psql -h ${PGHOST} -U ${PGUSER} -d ${TARGET_DB} -c 'SELECT count(*) FROM \"user\";'"
