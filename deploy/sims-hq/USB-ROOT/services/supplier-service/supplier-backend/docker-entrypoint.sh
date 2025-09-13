#!/bin/sh
set -e

# Optional DB wait (only if you set DB_HOST/DB_PORT in env)
[ -n "$DB_HOST" ] && {
  echo "Waiting for MySQL at $DB_HOST:${DB_PORT:-3306}..."
  until nc -z "$DB_HOST" "${DB_PORT:-3306}"; do sleep 1; done
}

mkdir -p /app/uploads

if [ -d "/app/migrations" ]; then
  echo "Running DB migrations (if configured)..."
  npx sequelize-cli db:migrate || echo "Skipping migrations (sequelize-cli not installed)"
fi

# Fallback if no command was provided by the image
if [ $# -eq 0 ] || [ -z "${1:-}" ]; then
  set -- node server.js
fi

echo "Starting app: $*"
exec "$@"