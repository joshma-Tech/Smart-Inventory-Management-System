// controllers/settings.controller.js
import { getSettings, updateSettings } from '../services/settings.service.js';

export const readSettings = async (req, res) => {
  try {
    const data = await getSettings();
    res.json(data);
  } catch (err) {
    console.error('settings.controller read error:', err);
    res.status(500).json({ error: 'Failed to load settings' });
  }
};

export const writeSettings = async (req, res) => {
  try {
    const updated = await updateSettings(req.body || {});
    res.json(updated);
  } catch (err) {
    console.error('settings.controller write error:', err);
    res.status(500).json({ error: 'Failed to save settings' });
  }
};