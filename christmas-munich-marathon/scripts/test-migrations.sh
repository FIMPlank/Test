#!/usr/bin/env bash
# Applies supabase/migrations/*.sql to a throwaway local Postgres (with Supabase
# stubs for auth/storage/roles) and runs RLS assertions. No Docker needed.
#   bash scripts/test-migrations.sh
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD

PGBIN=${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1 || true)}
[ -n "$PGBIN" ] && export PATH="$PGBIN:$PATH"
command -v initdb >/dev/null || { echo "initdb not found – install PostgreSQL (or set PGBIN)"; exit 1; }

WORK=$(mktemp -d "${TMPDIR:-/tmp}/cmm-pg.XXXXXX")
PORT=${PGPORT_TEST:-54329}
RUN=()
if [ "$(id -u)" = 0 ]; then
  # initdb refuses to run as root
  chown -R postgres "$WORK"; chmod 755 "$WORK"
  RUN=(su postgres -s /bin/bash -c)
  as() { su postgres -s /bin/bash -c "PATH='$PATH' $*"; }
else
  as() { bash -c "$*"; }
fi
cleanup() { as "pg_ctl -D '$WORK/data' -m immediate stop" >/dev/null 2>&1 || true; rm -rf "$WORK"; }
trap cleanup EXIT

as "initdb -D '$WORK/data' -U postgres -A trust --no-sync -E UTF8 --locale=C.UTF-8" >/dev/null
as "pg_ctl -D '$WORK/data' -o \"-k '$WORK' -p $PORT -c listen_addresses='' -c wal_level=logical\" -l '$WORK/log' -w start" >/dev/null

# copy SQL somewhere the postgres user can read
cp -r "$ROOT/supabase/migrations" "$ROOT/scripts/sql" "$WORK/"
chmod -R a+r "$WORK/migrations" "$WORK/sql"
PSQL="PGOPTIONS='-c client_min_messages=warning' psql -X -q -v ON_ERROR_STOP=1 -h '$WORK' -p $PORT -U postgres -d postgres"

echo "▶ stubs";      as "$PSQL -f '$WORK/sql/supabase_stubs.sql'"
for f in "$WORK"/migrations/*.sql; do
  echo "▶ $(basename "$f")"; as "$PSQL -f '$f'"
done
echo "▶ re-apply (idempotency)"
for f in "$WORK"/migrations/*.sql; do as "$PSQL -f '$f'"; done
echo "▶ RLS tests"
as "PGOPTIONS='-c client_min_messages=notice' psql -X -q -v ON_ERROR_STOP=1 -h '$WORK' -p $PORT -U postgres -d postgres -f '$WORK/sql/rls_tests.sql'" 2>&1 | sed -E 's/^psql:[^ ]+ NOTICE:  /  /'
exit "${PIPESTATUS[0]}"
