#!/bin/sh
set -e

echo "⏳ Waiting for MySQL (${PRODUCT_DB_HOST:-product-mysql}:${PRODUCT_DB_PORT:-3306}) ..."
# Use Node to ping MySQL so we don't need extra OS tools
until node -e "
  require('dotenv').config({ path: '/app/env/.env' });
  const mysql = require('mysql2/promise');
  (async () => {
    const conn = await mysql.createConnection({
      host: process.env.PRODUCT_DB_HOST,
      port: process.env.PRODUCT_DB_PORT || 3306,
      user: process.env.PRODUCT_DB_USER,
      password: process.env.PRODUCT_DB_PASS
    });
    await conn.ping();
    await conn.end();
  })().catch(e => { console.error(e.message); process.exit(1); });
"; do
  echo "… DB not ready, retrying in 2s"
  sleep 2
done
echo "✅ MySQL is reachable."

echo "⏳ Running DB migrations..."
# use production env block; will read creds from /app/env/.env via config.js
npx sequelize-cli db:migrate --env production || { echo '❌ Migration failed'; exit 1; }

echo "🚀 Starting server..."
exec node server.js
