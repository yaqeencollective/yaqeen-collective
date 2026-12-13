#!/usr/bin/env bash
# Runs tests/pg (real parallel connections, RLS as the real roles) against a THROWAWAY local PostgreSQL cluster.
#   bash scripts/pg-test.sh            run the suites
#   bash scripts/pg-test.sh --mutate   also prove the tests can fail: remove the row lock from reserve_stock and expect failures
# Needs PostgreSQL server binaries (Debian/Ubuntu: postgresql-16). Never touches Supabase or any existing database.
set -euo pipefail
cd "$(dirname "$0")/.."
BIN="$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1 || true)"
[ -x "$BIN/initdb" ] || { echo "PostgreSQL server binaries not found (install postgresql); skipping." >&2; exit 2; }
D="$(mktemp -d /tmp/yq-pg.XXXXXX)"; PORT="${PG_TEST_PORT:-5545}"
RUN=""; if [ "$(id -u)" = 0 ]; then chown postgres:postgres "$D"; RUN="runuser -u postgres --"; fi
cleanup() { $RUN "$BIN/pg_ctl" -D "$D/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$D"; }
trap cleanup EXIT
$RUN "$BIN/initdb" -D "$D/data" -A trust -U postgres >/dev/null
$RUN "$BIN/pg_ctl" -D "$D/data" -o "-p $PORT -k $D -c listen_addresses=127.0.0.1 -c max_connections=200 -c fsync=off" -l "$D/log" -w start >/dev/null
export PG_TEST_URL="postgres://postgres@127.0.0.1:$PORT/postgres"
npx vitest run ${PG_TEST_FILES:-tests/pg}
if [ "${1:-}" = "--mutate" ]; then
  node -e '
    const s=require("fs").readFileSync("supabase/migrations/007_winter_gifting_launch.sql","utf8");
    const a=s.indexOf("create or replace function reserve_stock"), b=s.indexOf("end $$;",a)+7;
    require("fs").writeFileSync(process.argv[1], s.slice(a,b).replace("for update of pv",""));' "$D/mutate.sql"
  echo "--- mutation: reserve_stock without its row lock (these MUST fail) ---"
  if PG_TEST_MUTATION_SQL="$D/mutate.sql" npx vitest run tests/pg/concurrency.test.ts >/dev/null 2>&1; then echo "MUTATION SURVIVED: the tests cannot detect a missing lock" >&2; exit 1; else echo "mutation detected: the concurrency tests fail without the lock, as they should."; fi
fi
