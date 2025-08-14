import dotenv from 'dotenv';
dotenv.config({ path: '/app/env/.env' }); // mounted volume

export const config = {
  port: process.env.PORT || 3001,

  // keep same env names as user service for consistency
  db: {
    host: process.env.USER_DB_HOST,
    port: process.env.USER_DB_PORT || 3306,
    user: process.env.USER_DB_USER,
    pass: process.env.USER_DB_PASS,
    name: process.env.USER_DB_NAME // e.g., products
  },

  kafkaBrokers: (process.env.KAFKA_BROKERS || 'broker1:9092').split(','),
  jwtSecret: process.env.JWT_SECRET
};
