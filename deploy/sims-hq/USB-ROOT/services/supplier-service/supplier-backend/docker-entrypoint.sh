#!/bin/sh
set -e

echo "⏳ Running DB migrations..."
npx sequelize-cli db:migrate || echo "… skipping migrations (sequelize-cli not installed)"

echo "🚀 Starting server..."
exec node server.js