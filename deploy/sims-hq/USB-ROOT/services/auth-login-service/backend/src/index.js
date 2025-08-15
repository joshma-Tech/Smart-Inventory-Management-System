import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import bodyParser from 'body-parser';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import config from './config.js';
import mysql from 'mysql2/promise';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const {
  ADMIN_USER,
  ADMIN_PASS,
  JWT_SECRET,
  JWT_TTL,
  DB_HOST,
  DB_USER,
  DB_PASS,
  DB_NAME,
  DB_PORT,
} = config;

if (!ADMIN_USER || !ADMIN_PASS || !JWT_SECRET) {
  console.error('❌ Missing one of ADMIN_USER, ADMIN_PASS or JWT_SECRET');
  process.exit(1);
}

const app = express();

// ✅ CORS with credentials
app.use(cors({
  origin: true,
  credentials: true,
}));

app.use(cookieParser());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// ✅ MySQL connection pool
const pool = mysql.createPool({
  host: DB_HOST,
  user: DB_USER,
  password: DB_PASS,
  database: DB_NAME,
  port: DB_PORT,
});

// ✅ Login endpoint
app.post('/login', async (req, res) => {
  const { username, password } = req.body;
  console.log('📥 Login attempt:', username);

  let tokenPayload = null;

  // ✅ 1. Check ADMIN login from .env
  if (username === ADMIN_USER && password === ADMIN_PASS) {
    tokenPayload = { sub: username, roles: ['admin'] };
  } else {
    try {
      // ✅ 2. Check MySQL user
      const [rows] = await pool.query(
        'SELECT id, firstName, lastName FROM Users WHERE username = ? AND password = ?',
        [username, password]
      );

      if (rows.length === 0) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const user = rows[0];

      // ✅ Fetch permissions: designation + user-specific
      const [perms] = await pool.query(
        `
        SELECT p.name
        FROM DesignationPermissions dp
        JOIN Permissions p ON dp.permissionId = p.id
        WHERE dp.designationId = (SELECT designationId FROM Users WHERE username = ?)

        UNION

        SELECT p.name
        FROM UserPermissions up
        JOIN Permissions p ON up.permissionId = p.id
        WHERE up.userId = (SELECT id FROM Users WHERE username = ?)
        `,
        [username, username]
      );

      const userPermissions = perms.map(p => p.name);
      tokenPayload = {
        sub: username,
        userId: user.id,
        name: `${user.firstName} ${user.lastName}`,
        permissions: userPermissions,
      };
    } catch (err) {
      console.error('❌ Login error:', err);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }

  // ✅ Create token and set it in a secure HttpOnly cookie
  const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: JWT_TTL });

  res.cookie('jwt', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'Lax',
    maxAge: 24 * 60 * 60 * 1000,
  });

  return res.json({ success: true, message: 'Logged in successfully' });
});

// ✅ Token check using cookie
app.get('/me', (req, res) => {
  const token = req.cookies?.jwt;

  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    return res.json({ user: payload.sub, ...payload });
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
});

// ✅ Logout endpoint (optional)
app.post('/logout', (req, res) => {
  res.clearCookie('jwt', {
    path: '/',
    sameSite: 'Lax',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
  });
  res.json({ success: true, message: 'Logged out' });
});

const PORT = 3000;
app.listen(PORT, () =>
  console.log(`🔐 Auth API listening on http://0.0.0.0:${PORT}`)
);