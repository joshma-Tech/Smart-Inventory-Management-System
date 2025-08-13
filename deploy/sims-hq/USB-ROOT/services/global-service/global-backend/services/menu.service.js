// services/menu.service.js
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_PATH = path.join(__dirname, '..', 'storage', 'default-menu.json');

async function readJSON() {
  const raw = await fs.readFile(DATA_PATH, 'utf8').catch(() => '[]');
  return JSON.parse(raw || '[]');
}

async function writeJSON(data) {
  await fs.writeFile(DATA_PATH, JSON.stringify(data, null, 2));
}

export async function getMenu() {
  return readJSON();
}

export async function setMenu(nextMenuArray) {
  if (!Array.isArray(nextMenuArray)) {
    throw new Error('Menu must be an array');
  }
  await writeJSON(nextMenuArray);
  return nextMenuArray;
}

// add at bottom of services/menu.service.js
export async function getMenuForPermissions(permissions = []) {
  const all = await getMenu();

  const isAllowed = (item) => {
    if (!item.permissions || item.permissions.length === 0) return true;
    return item.permissions.every((p) => permissions.includes(p));
  };

  const filterTree = (items) =>
    (items || [])
      .map((it) => {
        const children = it.children ? filterTree(it.children) : undefined;
        const allowed = isAllowed(it) || (children && children.length > 0);
        if (!allowed) return null;
        return children ? { ...it, children } : it;
      })
      .filter(Boolean);

  return filterTree(all);
}