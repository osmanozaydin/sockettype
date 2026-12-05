#!/bin/sh
set -e

mkdir -p /app/data
export DATABASE_URL="${DATABASE_URL:-file:/app/data/prod.db}"

if [ -f ./node_modules/prisma/build/index.js ] || command -v npx >/dev/null 2>&1; then
  # username unique gibi şema geçişlerinde Coolify'da uyarıyı kabul et
  npx prisma db push --skip-generate --accept-data-loss --schema=./prisma/schema.prisma
fi

if [ -f ./scripts/ensure-admin.mjs ]; then
  node ./scripts/ensure-admin.mjs
fi

if [ -f ./scripts/seed-platform.mjs ]; then
  node ./scripts/seed-platform.mjs
fi

mkdir -p /app/data/uploads/news /app/data/uploads/social /app/data/uploads/avatars /app/data/uploads/stories

exec "$@"
