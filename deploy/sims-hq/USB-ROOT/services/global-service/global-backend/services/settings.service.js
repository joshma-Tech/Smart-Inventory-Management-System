// services/settings.service.js
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_PATH = '/app/data/settings.json';

async function readJSON() {
  const raw = await fs.readFile(DATA_PATH, 'utf8').catch(() => '{}');
  return JSON.parse(raw || '{}');
}

async function writeJSON(data) {
  await fs.writeFile(DATA_PATH, JSON.stringify(data, null, 2));
}

export async function getSettings() {
  return readJSON();
}

/**
 * Shallow merge update. Good for toggles/labels/etc.
 */
export async function updateSettings(patch = {}) {
  const current = await readJSON();
  const next = { ...current, ...patch };
  await writeJSON(next);
  return next;
}

/**
 * Optional: get "effective" settings with env overrides.
 * e.g. allow LOGO_URL or THEME from env to override file values.
 */
export async function getEffectiveSettings() {
  const base = await readJSON();
  const overrides = {
    // Example: LOGO_URL and THEME from environment if present
    logoUrl: process.env.GLOBAL_LOGO_URL || base.logoUrl,
    theme: process.env.GLOBAL_THEME || base.theme,
  };
  return { ...base, ...overrides };
}