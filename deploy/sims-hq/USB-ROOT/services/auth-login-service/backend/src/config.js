import dotenv from 'dotenv';
dotenv.config({ path: '/app/env/.env' });

const requiredEnv = [
  'USER_DB_HOST',
  'USER_DB_PORT',
  'USER_DB_USER',
  'USER_DB_PASS',
  'USER_DB_NAME',
  'JWT_SECRET'
];

for (const key of requiredEnv) {
  if (!process.env[key]) {
    console.error(`❌ Missing environment variable: ${key}`);
    process.exit(1);
  }
}

const config = {
  DB_HOST: process.env.USER_DB_HOST,
  DB_PORT: process.env.USER_DB_PORT || 3306,
  DB_USER: process.env.USER_DB_USER,
  DB_PASS: process.env.USER_DB_PASS,
  DB_NAME: process.env.USER_DB_NAME,

  ADMIN_USER: process.env.ADMIN_USER || '', // optional fallback
  ADMIN_PASS: process.env.ADMIN_PASS || '',

  JWT_SECRET: process.env.JWT_SECRET,
  JWT_TTL: process.env.JWT_TTL || '1d',
};

export default config;