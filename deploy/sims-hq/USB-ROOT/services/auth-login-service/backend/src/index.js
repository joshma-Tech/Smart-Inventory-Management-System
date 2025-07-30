import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import bodyParser from 'body-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import config from './config.js'; // ✅ import your config

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const { ADMIN_USER, ADMIN_PASS, JWT_SECRET, JWT_TTL } = config;

if (!ADMIN_USER || !ADMIN_PASS || !JWT_SECRET) {
  console.error('❌ Missing one of ADMIN_USER, ADMIN_PASS or JWT_SECRET');
  process.exit(1);
}

const app = express();
app.use(cors());
app.use(bodyParser.json()); // ✅ Accept JSON
app.use(bodyParser.urlencoded({ extended: true })); // ✅ Accept form data

app.post('/login', (req, res) => {
  console.log('🟢 Received login request:', req.body); // ✅ Add this line
  const { username, password } = req.body;
  console.log('📥 Received login:', username, password);

  if (username === ADMIN_USER && password === ADMIN_PASS) {
    const token = jwt.sign(
      { sub: username, roles: ['admin'] },
      JWT_SECRET,
      { expiresIn: JWT_TTL }
    );
    return res.json({ token });
  }

  res.status(401).json({ error: 'Invalid credentials' });
});

app.get('/me', (req, res) => {
  const auth = req.headers.authorization || '';
  const match = auth.match(/^Bearer\s+(.+)$/);
  if (!match) return res.status(401).end();

  try {
    const payload = jwt.verify(match[1], JWT_SECRET);
    return res.json({ user: payload.sub, roles: payload.roles });
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
});

const PORT = 3000;
app.listen(PORT, () =>
  console.log(`🔐 Auth API listening on http://0.0.0.0:${PORT}`)
);