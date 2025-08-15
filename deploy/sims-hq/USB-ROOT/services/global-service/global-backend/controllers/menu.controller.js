// controllers/menu.controller.js
import { getMenuForPermissions } from '../services/menu.service.js';

export const getMenu = async (req, res) => {
  try {
    const perms = req.user?.permissions || [];
    const menu = await getMenuForPermissions(perms);
    res.json(menu);
  } catch (err) {
    console.error('menu.controller error:', err);
    res.status(500).json({ error: 'Failed to load menu' });
  }
};
