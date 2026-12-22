#!/bin/sh
# ---------------------------------------------------------------------------
# Lattice Postgres restore (C2). The other half of scripts/backup.sh.
#
# Restores a gzipped pg_dump into a target database. Use for the mandatory
# restore drill (docs/OPERATIONS.md) and for real disaster recovery.
#
#   RESTORE_DB=roadmap_drill sh scripts/restore.sh <dump.sql.gz>   # new database only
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
TARGET_DB="${RESTORE_DB:?Choose a new, empty restore database by name}"
case "${TARGET_DB}" in
  "${POSTGRES_DB:-roadmap}"|postgres|template0|template1|-*|*[!a-zA-Z0-9_]*)
    echo "[restore] choose a separate database with a simple name" >&2
    exit 2 ;;
esac
export PGPASSWORD="${POSTGRES_PASSWORD:?Set POSTGRES_PASSWORD before using this command}"

gzip -t < "${DUMP}"
echo "[restore] creating a separate restore database"
# Abort if it already exists or the operator cannot create a new database.
createdb --host="${PGHOST}" --port="${PGPORT}" --username="${PGUSER}" "${TARGET_DB}"

gunzip -c < "${DUMP}" \
  | psql -X --host="${PGHOST}" --port="${PGPORT}" --username="${PGUSER}" \
         --dbname="${TARGET_DB}" --set ON_ERROR_STOP=on --single-transaction

echo "[restore] done. Verify row counts, e.g.:"
echo "  psql -h ${PGHOST} -U ${PGUSER} -d ${TARGET_DB} -c 'SELECT count(*) FROM \"user\";'"
