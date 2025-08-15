// services/auth.service.js
import axios from 'axios';

const AUTH_URL = process.env.AUTH_SERVICE_URL || 'http://auth-login-service:3000';

export const login = async (req, res) => {
  try {
    const r = await axios.post(`${AUTH_URL}/login`, req.body, {
      timeout: 8000,
      validateStatus: () => true,
    });

    const setCookie = r.headers?.['set-cookie'];
    if (setCookie) res.setHeader('set-cookie', setCookie);

    return res.status(r.status).json(r.data);
  } catch (err) {
    console.error('❌ Error from auth service:', err.message);
    return res.status(502).json({ error: 'Gateway error' });
  }
};

 export const logout = (req, res) => {
   const opts = { sameSite: 'lax', secure: false, path: '/', httpOnly: true };
  res.clearCookie('jwt', opts);
  res.clearCookie('token', opts);
   res.json({ ok: true });
 };