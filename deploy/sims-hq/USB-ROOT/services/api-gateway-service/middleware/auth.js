// middleware/auth.js
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
dotenv.config({ path: '/app/env/.env' }); // <- unify path

export const verifyToken = (req, res, next) => {
  let token = req.cookies?.jwt || req.cookies?.token;
  if (!token) {
    const h = req.headers.authorization || '';
    if (h.startsWith('Bearer ')) token = h.slice(7);
  }
  if (!token) return res.status(401).json({ error: 'Missing or invalid token' });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    req.token = token; // so you can forward it to backends
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};