#!/usr/bin/env bash
# Copies the remote database into the local Docker database (read-only on the remote side).
# Source URL: $REMOTE_DATABASE_URL, or REMOTE_DATABASE_URL from .env.remote. Target: the local container only.
# OAuth tokens, sessions and verification tokens are always scrubbed. User emails are replaced with
# placeholders unless --keep-emails is passed (needed only to sign in locally as an existing account).
set -euo pipefail

cd "$(dirname "$0")/../.."

CONTAINER=biocontext-website-db
LOCAL_DB=biocontext
LOCAL_USER=biocontext
KEEP_EMAILS=false
[[ "${1:-}" == "--keep-emails" ]] && KEEP_EMAILS=true

remote_url="${REMOTE_DATABASE_URL:-}"
if [[ -z "$remote_url" ]]; then
  [[ -f .env.remote ]] || { echo "No REMOTE_DATABASE_URL set and no .env.remote found" >&2; exit 1; }
  remote_url="$(grep -E '^REMOTE_DATABASE_URL=' .env.remote | head -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//')"
fi
[[ -n "$remote_url" ]] || { echo "REMOTE_DATABASE_URL is missing in .env.remote" >&2; exit 1; }
remote_url="${remote_url//&uselibpqcompat=true/}"
remote_url="${remote_url//\?uselibpqcompat=true&/?}"
remote_url="${remote_url//\?uselibpqcompat=true/}"

case "$remote_url" in
  *localhost* | *127.0.0.1*) echo "Source URL points at localhost; refusing to seed from it" >&2; exit 1 ;;
esac

if [[ "$remote_url" =~ ^(postgres(ql)?://[^:@/]+):([^@]*)@(.*)$ ]]; then
  encoded_password="${BASH_REMATCH[3]//\\/\\\\}"
  PGPASSWORD="$(printf '%b' "${encoded_password//%/\\x}")"
  export PGPASSWORD
  remote_url="${BASH_REMATCH[1]}@${BASH_REMATCH[4]}"
  unset encoded_password
fi

docker compose up -d --wait db >/dev/null

echo "Dumping remote database (read-only)..."
dump="$(mktemp -t biocontext-dump.XXXXXX)"
trap 'rm -f "$dump"' EXIT
docker exec -i -e PGPASSWORD "$CONTAINER" pg_dump --format=custom --no-owner --no-acl "$remote_url" >"$dump"

echo "Recreating local database '$LOCAL_DB'..."
docker exec -i "$CONTAINER" psql -U "$LOCAL_USER" -d postgres -v ON_ERROR_STOP=1 -qAt <<SQL >/dev/null
SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$LOCAL_DB' AND pid <> pg_backend_pid();
DROP DATABASE IF EXISTS $LOCAL_DB;
CREATE DATABASE $LOCAL_DB OWNER $LOCAL_USER;
SQL

echo "Restoring into local database..."
docker exec -i "$CONTAINER" pg_restore --no-owner --no-acl --role="$LOCAL_USER" -U "$LOCAL_USER" -d "$LOCAL_DB" <"$dump"

echo "Scrubbing OAuth tokens, sessions, verification tokens and client IP addresses..."
docker exec -i "$CONTAINER" psql -U "$LOCAL_USER" -d "$LOCAL_DB" -v ON_ERROR_STOP=1 -q <<'SQL'
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'Account' AND column_name = 'accessToken') THEN
    UPDATE "Account" SET "accessToken" = NULL, "refreshToken" = NULL, "idToken" = NULL, "password" = NULL;
  ELSIF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'Account' AND column_name = 'access_token') THEN
    UPDATE "Account" SET access_token = NULL, refresh_token = NULL, id_token = NULL;
  END IF;
  IF to_regclass('"Session"') IS NOT NULL THEN DELETE FROM "Session"; END IF;
  IF to_regclass('"Verification"') IS NOT NULL THEN DELETE FROM "Verification"; END IF;
  IF to_regclass('"VerificationToken"') IS NOT NULL THEN DELETE FROM "VerificationToken"; END IF;
  IF to_regclass('"RateLimit"') IS NOT NULL THEN DELETE FROM "RateLimit" WHERE "ipAddress" IS NOT NULL; END IF;
END $$;
SQL

if [[ "$KEEP_EMAILS" == false ]]; then
  echo "Replacing user emails with placeholders..."
  docker exec -i "$CONTAINER" psql -U "$LOCAL_USER" -d "$LOCAL_DB" -v ON_ERROR_STOP=1 -q <<'SQL'
UPDATE "User" SET email = 'user-' || id || '@example.invalid' WHERE email IS NOT NULL;
SQL
fi

docker exec -i "$CONTAINER" psql -U "$LOCAL_USER" -d "$LOCAL_DB" -XAtc \
  "select 'servers: ' || count(*) from \"McpServer\"; select 'users: ' || count(*) from \"User\"; select 'migrations: ' || count(*) from _prisma_migrations;"
echo "Done. Local DATABASE_URL: postgresql://biocontext:biocontext@localhost:5435/biocontext"
