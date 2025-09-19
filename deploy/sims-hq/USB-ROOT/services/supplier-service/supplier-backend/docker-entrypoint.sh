#!/bin/sh

# Convert line endings for safety (optional if you're adding dos2unix)
echo "⏳ Running DB migrations..."
npx sequelize-cli db:migrate

echo "🚀 Starting server..."
exec node server.js