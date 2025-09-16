#!/bin/sh
set -e

# Convert line endings for safety (optional if you're adding dos2unix)
echo "🏃 Running DB migrations..."
npx sequelize-cli db:migrate || echo "… skipping migrations (sequelize-cli not installed)"

echo "🚀 Starting server..."
exec node server.js
