import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.join('/app/data', '.env') });  // 👈 now reads from /app/data

export default {
  PORT: process.env.USER_PORT || 33031,
  JWT_SECRET: process.env.JWT_SECRET || 'change-me',
  JWT_TTL: process.env.JWT_TTL || '1d',
  SETTINGS_PATH: path.join('/app/data', 'settings.json') // 👈 now reads settings.json from same folder
};