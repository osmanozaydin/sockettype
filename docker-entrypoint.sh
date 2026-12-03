#!/bin/sh
set -e

mkdir -p /app/data
export DATABASE_URL="${DATABASE_URL:-file:/app/data/prod.db}"

if [ -f ./node_modules/prisma/build/index.js ] || command -v npx >/dev/null 2>&1; then
  npx prisma db push --skip-generate --schema=./prisma/schema.prisma
fi

exec "$@"
