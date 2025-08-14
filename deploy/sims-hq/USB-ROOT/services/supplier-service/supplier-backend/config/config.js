require('dotenv').config({ path: '/app/env/.env' });

module.exports = {
  development: {
    username: process.env.SUPPLIER_DB_USER,
    password: process.env.SUPPLIER_DB_PASS,
    database: process.env.SUPPLIER_DB_NAME,
    host: process.env.SUPPLIER_DB_HOST,
    port: process.env.SUPPLIER_DB_PORT || 3306,
    dialect: 'mysql',
    logging: false
  }
};
