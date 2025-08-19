// services/product-service/config/config.js
require('dotenv').config({ path: '/app/env/.env' });

const base = {
  username: process.env.PRODUCT_DB_USER,
  password: process.env.PRODUCT_DB_PASS,
  database: process.env.PRODUCT_DB_NAME,
  host: process.env.PRODUCT_DB_HOST || 'product-mysql',
  // INSIDE docker network the port is 3306 (not the host-mapped 3366)
  port: Number(process.env.PRODUCT_DB_PORT) || 3306,
  dialect: 'mysql',
  logging: false,
};

module.exports = {
  development: base,
  test: base,
  production: base,
};
