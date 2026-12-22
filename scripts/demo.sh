#!/usr/bin/env bash
# Isolated local rehearsal. No school credentials or network Postgres listener.
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
export PATH="$(pg_config --bindir):$PATH"
root="$PWD/.demo-data"
mkdir -p "$root"
url=http://127.0.0.1:3301
demo_ready() {
  curl -fsS --max-time 4 "$url/api/health" 2>/dev/null | grep -q '"service":"hces-api"' &&
    curl -fs --max-time 4 "$url/login" >/dev/null
}

# Serialize launches before building or touching the database.
exec 9>"$root/launcher.lock"
if ! flock -n 9; then
  if demo_ready; then
    echo "Demo already running. Open $url/login"
  else
    echo "A demo launcher is already active. Check its terminal for startup progress."
  fi
  exit 0
fi
if pg_ctl -D "$root/pg" status >/dev/null 2>&1 && demo_ready; then
  echo "Demo already running. Open $url/login"
  exit 0
fi
export NEXT_PUBLIC_API_URL=/api API_ORIGIN=http://127.0.0.1:4401
export API_CORS_ORIGIN=http://127.0.0.1:3301
export NEXT_TELEMETRY_DISABLED=1
unset NODE_ENV
if [[ ! -f apps/web/.next/BUILD_ID || ! -f apps/api/dist/server.js || ! -f "$root/build" ]] ||
   ! cmp -s apps/web/.next/BUILD_ID "$root/build" ||
   [[ -n "$(find apps/web/src apps/api/src packages/shared/src apps/web/next.config.ts pnpm-lock.yaml -newer "$root/build" -print -quit)" ]]; then
  pnpm --filter @hces/api db:generate
  pnpm build
  cp apps/web/.next/BUILD_ID "$root/build"
fi

if [[ ! -f "$root/pg/PG_VERSION" ]]; then
  initdb -U demo -D "$root/pg" --auth-local=trust --auth-host=reject --encoding=UTF8 --locale=C >/dev/null
fi
started_pg=false
if pg_ctl -D "$root/pg" status >/dev/null 2>&1; then
  socket=$(sed -n '5p' "$root/pg/postmaster.pid")
  if [[ ! -S "$socket/.s.PGSQL.55438" ]] ||
     ! pg_isready -q -U demo -d postgres -h "$socket" -p 55438; then
    echo "Demo PostgreSQL is running but unavailable. Check $root/postgres.log" >&2
    exit 1
  fi
  echo "Reusing the running demo database."
else
  socket=$(mktemp -d)
  pg_ctl -D "$root/pg" -l "$root/postgres.log" -o "-k $socket -h '' -p 55438" start 9>&-
  started_pg=true
fi
children=()
cleanup() {
  for pid in "${children[@]}"; do kill "$pid" 2>/dev/null || true; done
  if [[ "$started_pg" == true ]]; then
    pg_ctl -D "$root/pg" stop -m fast
    rmdir "$socket"
  fi
}
trap cleanup EXIT
trap 'exit 0' INT TERM
export DATABASE_URL="postgresql://demo@localhost:55438/postgres?host=$socket"
pnpm --filter @hces/api db:migrate:deploy
if [[ "$(psql -U demo -h "$socket" -p 55438 -d postgres -Atc 'SELECT count(*) FROM "User"')" == 0 ]]; then
  DEMO_ONLY=yes DEMO_PASSWORD='Crescent!Demo72' pnpm --filter @hces/api db:demo
fi
export DEMO_OBJECTS="$root/files"
node scripts/demo-store.cjs &
children+=($!)
(
  cd apps/api
  export PORT=4401 HOST_BIND=127.0.0.1 NODE_ENV=development COOKIE_DOMAIN='' COOKIE_SECURE=false
  export R2_ACCOUNT_ID=local R2_ACCESS_KEY_ID=S3RVER R2_SECRET_ACCESS_KEY=S3RVER
  export R2_ENDPOINT=http://127.0.0.1:4572 R2_BUCKET_NAME=hces-rehearsal
  export SESSION_SECRET="$(node -p 'require("node:crypto").randomBytes(48).toString("hex")')"
  exec node dist/server.js
) &
children+=($!)
(cd apps/web && exec node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3301) &
children+=($!)
echo "Local demo at http://127.0.0.1:3301/login — press Ctrl+C to stop."
wait -n
