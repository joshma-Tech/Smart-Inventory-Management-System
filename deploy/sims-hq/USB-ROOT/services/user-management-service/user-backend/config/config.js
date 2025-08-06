require('dotenv').config({ path: '/app/env/.env' }); // load from Docker volume

module.exports = {
  development: {
    username: process.env.USER_DB_USER,
    password: process.env.USER_DB_PASS,
    database: process.env.USER_DB_NAME,
    host: process.env.USER_DB_HOST,
    port: process.env.USER_DB_PORT,
    dialect: 'mysql'
  },
  test: {
    username: process.env.USER_DB_USER,
    password: process.env.USER_DB_PASS,
    database: process.env.USER_DB_NAME,
    host: process.env.USER_DB_HOST,
    port: process.env.USER_DB_PORT,
    dialect: 'mysql'
  },
  production: {
    username: process.env.USER_DB_USER,
    password: process.env.USER_DB_PASS,
    database: process.env.USER_DB_NAME,
    host: process.env.USER_DB_HOST,
    port: process.env.USER_DB_PORT,
    dialect: 'mysql'
  }
};