// services/customer-services/customer-backend/config/config.js
require('dotenv').config({ path: '/app/env/.env' });

module.exports = {
  development: {
    username: process.env.CUSTOMER_DB_USER,
    password: process.env.CUSTOMER_DB_PASS,
    database: process.env.CUSTOMER_DB_NAME,
    host: process.env.CUSTOMER_DB_HOST,
    port: process.env.CUSTOMER_DB_PORT || 3306,
    dialect: 'mysql',
    logging: false,
  },
};