// lib/cache.js (CommonJS)
const Redis = require('ioredis');
const NodeCache = require('node-cache');

const url = process.env.REDIS_URL; // e.g. redis://redis:6379
let redis = null;

if (url) {
  try {
    redis = new Redis(url, { lazyConnect: true, maxRetriesPerRequest: 2 });
    redis.on('error', e => console.warn('Redis error:', e.message));
    redis.connect().catch(() => {
      console.warn('Redis connect failed, falling back to memory cache');
      redis = null;
    });
  } catch {
    redis = null;
  }
}

const mem = new NodeCache({ stdTTL: 5 });  // 60s default
const VKEY = 'inv:v';                       // version for easy invalidation

async function getVersion() {
  if (!redis) return 1;
  try { const v = await redis.get(VKEY); return Number(v) || 1; } catch { return 1; }
}

async function bumpVersion() {
  if (!redis) return mem.flushAll();
  try { await redis.incr(VKEY); } catch {}
}

async function get(key) {
  if (!redis) return mem.get(key);
  try { const v = await redis.get(key); return v ? JSON.parse(v) : null; } catch { return null; }
}

async function set(key, value, ttlSec = 5) {
  if (!redis) return mem.set(key, value, ttlSec);
  try { await redis.set(key, JSON.stringify(value), 'EX', ttlSec); } catch {}
}

async function makeKey(prefix, qsObj) {
  const v = await getVersion();
  const qs = new URLSearchParams(qsObj || {}).toString();
  return `${prefix}:v${v}:${qs}`;
}

module.exports = { get, set, bumpVersion, makeKey };