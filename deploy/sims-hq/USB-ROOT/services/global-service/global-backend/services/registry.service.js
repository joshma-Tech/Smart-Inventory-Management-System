// services/registry.service.js
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_PATH = path.join(__dirname, '..', 'storage', 'registry.json');

async function readJSON() {
  const raw = await fs.readFile(DATA_PATH, 'utf8').catch(() => '[]'); // ← was '{}'
  return JSON.parse(raw || '[]');
}

async function writeJSON(data) {
  await fs.writeFile(DATA_PATH, JSON.stringify(data, null, 2));
}

export async function getRegistry() {
  return readJSON();
}

/**
 * Merge/update fields in the registry (shallow merge).
 * Example body: { systemName: "SIMS", modules: { user: true } }
 */
export async function updateRegistry(patch = {}) {
  const current = await readJSON();
  const next = { ...current, ...patch };
  await writeJSON(next);
  return next;
}

/**
 * Replace whole registry (dangerous; use cautiously).
 */
export async function replaceRegistry(newRegistry = {}) {
  await writeJSON(newRegistry);
  return newRegistry;
}