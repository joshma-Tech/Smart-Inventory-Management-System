
import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import bodyParser from 'body-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import config from './config.js'; // ✅ import config
import mysql from 'mysql2/promise'; // ✅ use promise-based mysql
import bcrypt from 'bcrypt'; 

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
app.use(cors());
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
  // ✅ 1. Check ADMIN login from .env
  if (username === ADMIN_USER && password === ADMIN_PASS) {
    const token = jwt.sign({ sub: username, roles: ['admin'] }, JWT_SECRET, {
      expiresIn: JWT_TTL,
    });
    return res.json({ token });
  }
  try {
    // ✅ 2. Check MySQL user
    const [rows] = await pool.query(
      'SELECT id, firstName, lastName, designationId, password FROM Users WHERE username = ? LIMIT 1',
      [username]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const user = rows[0];
    // ✅ bcrypt verify (with legacy plaintext fallback)
    let ok = false;
    if (user.password && String(user.password).startsWith('$2')) {
      ok = await bcrypt.compare(password, user.password); // hashed (bcrypt)
    } else {
      ok = (password === user.password); // legacy plaintext row
    }
    if (!ok) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
  // ✅ Fetch permissions: designation + user-specific
const [perms] = await pool.query(
  `
  SELECT p.name
  FROM DesignationPermissions dp
  JOIN Permissions p ON dp.permissionId = p.id
  WHERE dp.designationId = ?
  UNION
  SELECT p.name
  FROM UserPermissions up
  JOIN Permissions p ON up.permissionId = p.id
  WHERE up.userId = ?
  `,
  [user.designationId, user.id]
);
const userPermissions = perms.map(p => p.name);
    const token = jwt.sign(
      {
        sub: username,
        userId: user.id,
        name: `${user.firstName} ${user.lastName}`,
        permissions: userPermissions,
      },
      JWT_SECRET,
      { expiresIn: JWT_TTL }
    );
    return res.json({ token });
  } catch (err) {
    console.error('❌ Login error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});
// ✅ Token check route
app.get('/me', (req, res) => {
  const auth = req.headers.authorization || '';
  const match = auth.match(/^Bearer\s+(.+)$/);
  if (!match) return res.status(401).end();
  try {
    const payload = jwt.verify(match[1], JWT_SECRET);
    return res.json({ user: payload.sub, ...payload });
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
});
const PORT = 3000;
app.listen(PORT, () =>
  console.log(`🔐 Auth API listening on http://0.0.0.0:${PORT}`)
);
