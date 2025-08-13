// middleware/auth.js
import jwt from 'jsonwebtoken';
import fs from 'fs';
import path from 'path';

const envPath = '/app/env/.env'; // mounted from global_env volume
import dotenv from 'dotenv';
dotenv.config({ path: envPath });

export const auth = (req, res, next) => {
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token provided' });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // so controllers can see user info
    next();
  } catch (err) {
    console.error('JWT verify error:', err.message);
    return res.status(403).json({ error: 'Invalid token' });
  }
};