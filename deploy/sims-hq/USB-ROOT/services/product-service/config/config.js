require('dotenv').config({ path: '/app/env/.env' });

const base = {
  username: process.env.PRODUCT_DB_USER,
  password: process.env.PRODUCT_DB_PASS,
  database: process.env.PRODUCT_DB_NAME,
  host: process.env.PRODUCT_DB_HOST,
  port: process.env.PRODUCT_DB_PORT || 3366,
  dialect: 'mysql',
  logging: false
};

module.exports = {
  development: base,
  test: base,
  production: base
};
