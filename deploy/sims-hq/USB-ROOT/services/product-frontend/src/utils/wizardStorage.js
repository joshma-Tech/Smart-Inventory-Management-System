// src/utils/wizardStorage.js
// LocalStorage helper for the Product Register wizard
// - Persists: started, step, product (minimal), drafts (identity/variant/uom/price)
// - Hydrates on load, with basic versioning + staleness guard
//
// Usage:
//   import { loadWizard, saveWizard, clearWizard } from '../utils/wizardStorage';
//   // Global (pre-product) snapshot:
//   const state = loadWizard();             // -> { started, step, product, drafts } | null
//   saveWizard({ started, step, product, drafts });
//   // Per-product snapshot (recommended once you have product.id):
//   const per = loadWizard(productId);
//   saveWizard({ started, step, product, drafts }, productId);
//   clearWizard(productId); // clears only that product's snapshot

const STORAGE_KEY_BASE = 'productWizard:v1';
const buildKey = (pid) => (pid ? `${STORAGE_KEY_BASE}:${pid}` : STORAGE_KEY_BASE);
const VERSION = 1;
// Auto-expire after 14 days (to avoid keeping stale partial data forever)
const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

const isBrowser = () =>
  typeof window !== 'undefined' &&
  typeof window.localStorage !== 'undefined';

// pick only safe, lightweight fields from product
function sanitizeProduct(p) {
  if (!p || typeof p !== 'object') return null;
  return {
    id: p.id ?? null,
    barcode: p.barcode ?? null,
    name: p.name ?? null,
    base_uom: p.base_uom ?? null,
    hsn_code: p.hsn_code ?? null,
    gst_rate: p.gst_rate ?? null,
    department_id: p.department_id ?? null,
    category_id: p.category_id ?? null,
    brand_id: p.brand_id ?? null,
  };
}

// drafts can be any plain object; keep a few known buckets and shallow-copy
function sanitizeDrafts(d) {
  if (!d || typeof d !== 'object') return {};
  const out = {};
  // identity + price (objects)
  if (d.identity && typeof d.identity === 'object') out.identity = { ...d.identity };
  if (d.price && typeof d.price === 'object') out.price = { ...d.price };
  // variant + uom (arrays)
  if (Array.isArray(d.variant)) out.variant = d.variant.map(x => ({ ...x }));
  if (Array.isArray(d.uom)) out.uom = d.uom.map(x => ({ ...x }));
  return out;
}

/**
 * Load persisted wizard state from localStorage.
 * If pid is provided, tries the per-product key first, then falls back to the global key.
 * @param {number|string} [pid]
 * @returns {{started:boolean, step:number, product:object|null, drafts:object}|null}
 */
export function loadWizard(pid) {
  if (!isBrowser()) return null;
  try {
    const key = buildKey(pid);
    let raw = window.localStorage.getItem(key);

    // Fallback: if pid was provided but no per-product snapshot exists yet, try the global base key.
    if (!raw && pid) raw = window.localStorage.getItem(buildKey(undefined));
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== VERSION) return null;

    // staleness guard
    if (typeof parsed.updatedAt === 'number') {
      const age = Date.now() - parsed.updatedAt;
      if (age > MAX_AGE_MS) return null;
    }

    const started = !!parsed.started;
    const step = Number(parsed.step) || 0;
    const product = sanitizeProduct(parsed.product);
    const drafts = sanitizeDrafts(parsed.drafts || {});
    return { started, step, product, drafts };
  } catch {
    return null;
  }
}

/**
 * Persist wizard state to localStorage (lightweight snapshot).
 * Safe to call frequently; last-write-wins.
 * @param {{started?:boolean, step?:number, product?:object|null, drafts?:object}} state
 * @param {number|string} [pid] optional product id to store under a per-product key
 */
export function saveWizard(state = {}, pid) {
  if (!isBrowser()) return;
  try {
    const payload = {
      version: VERSION,
      updatedAt: Date.now(),
      started: !!state.started,
      step: Number(state.step) || 0,
      product: sanitizeProduct(state.product || null),
      drafts: sanitizeDrafts(state.drafts || {}),
    };
    const key = buildKey(pid);
    window.localStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // ignore quota / serialization errors
  }
}

/** Remove any saved wizard state (e.g., on finish/reset) */
export function clearWizard(pid) {
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(buildKey(pid));
  } catch {
    // ignore
  }
}

// Optional: expose base key for debugging
export const __WIZARD_STORAGE_KEY__ = STORAGE_KEY_BASE;