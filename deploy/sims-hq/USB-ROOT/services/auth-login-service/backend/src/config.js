import dotenv from 'dotenv';
dotenv.config({ path: '/app/env/.env' });

// Strictly require everything except JWT_TTL
const requiredEnv = ['ADMIN_USER', 'ADMIN_PASS', 'JWT_SECRET'];
for (const key of requiredEnv) {
  if (!process.env[key]) {
    console.error(`❌ Missing environment variable: ${key}`);
    process.exit(1);
  }
}

// JWT_TTL gets fallback
const config = {
  ADMIN_USER: process.env.ADMIN_USER,
  ADMIN_PASS: process.env.ADMIN_PASS,
  JWT_SECRET: process.env.JWT_SECRET,
  JWT_TTL: process.env.JWT_TTL || '1d',  // ✅ fallback only here
};

export default config;