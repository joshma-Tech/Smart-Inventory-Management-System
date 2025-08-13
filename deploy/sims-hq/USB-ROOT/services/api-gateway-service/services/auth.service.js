// services/auth.service.js
import axios from 'axios';

const AUTH_URL = process.env.AUTH_SERVICE_URL || 'http://auth-login-service:3000';

export const login = async (req, res) => {
  try {
    // Call the auth-login-service
    const { data, status } = await axios.post(`${AUTH_URL}/login`, req.body, { timeout: 8000 });

    const token = data?.token;
    if (!token) return res.status(502).json({ error: 'Auth did not return token' });

    // Dev cookie flags (HTTP, multiple ports)
    const cookieOpts = {
      httpOnly: true,
      sameSite: 'lax',
      secure: false,     // dev: not https
      path: '/',
      maxAge: 24 * 60 * 60 * 1000, // 1 day
    };

    res.cookie('jwt', token, cookieOpts);
    res.status(status).json({ ok: true });
  } catch (err) {
    console.error('❌ Error from auth service:', err.message);
    res.status(err.response?.status || 500).json(err.response?.data || { error: 'Gateway error' });
  }
};

export const logout = (req, res) => {
  const clearOpts = {
    sameSite: 'lax',
    secure: false,
    path: '/',
  };
  res.clearCookie('jwt', clearOpts);
  res.json({ ok: true });
};