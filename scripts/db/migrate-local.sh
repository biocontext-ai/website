#!/usr/bin/env bash
# Applies pending Prisma migrations to the local Docker database only.
set -euo pipefail
cd "$(dirname "$0")/../.."
url="$(node -e 'require("dotenv").config({path:".env.local",quiet:true});process.stdout.write(process.env.DATABASE_URL||"")')"
case "$url" in
  *@localhost:5435/* | *@127.0.0.1:5435/*) ;;
  *) echo "DATABASE_URL does not point at the local Docker database (localhost:5435); refusing" >&2; exit 1 ;;
esac
docker compose up -d --wait db >/dev/null
npx prisma migrate deploy
