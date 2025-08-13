// controllers/registry.controller.js
import { getRegistry } from '../services/registry.service.js';

export const fetchRegistry = async (req, res) => {
  try {
    const data = await getRegistry();
    res.json(data);
  } catch (err) {
    console.error('registry.controller error:', err);
    res.status(500).json({ error: 'Failed to load registry' });
  }
};