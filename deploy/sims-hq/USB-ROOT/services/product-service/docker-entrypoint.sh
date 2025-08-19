#!/bin/sh
set -e
echo "⏳ Running DB migrations..."
npx sequelize-cli db:migrate
echo "🚀 Starting server..."
exec node server.js