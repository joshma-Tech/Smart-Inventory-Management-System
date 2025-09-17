'use strict';

// ----- small helpers -----
function toNum(v, def = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
}
function clamp(n, min, max) {
  return Math.min(Math.max(toNum(n, 0), min), max);
}
function round2(x) {
  return Math.round((x + Number.EPSILON) * 100) / 100;
}

// Editable if In-Progress (since started_at) OR Received (within hours since received_at)
function canEditGRN(grn, hours = 24) {
  if (!grn) return false;
  const now = Date.now();
  const H = hours * 60 * 60 * 1000;

  if (grn.status === 'In-Progress') {
    const t = grn.started_at ? new Date(grn.started_at).getTime() : 0;
    return now - t <= H;
  }
  if (grn.status === 'Received') {
    const t = grn.received_at ? new Date(grn.received_at).getTime() : 0;
    return now - t <= H;
  }
  return false;
}

// Throwing versions (no res needed)
function ensureExists(row, _res, msg = 'Record not found') {
  if (!row) {
    const e = new Error(msg);
    e.status = 404;
    throw e;
  }
}
function ensureEditable(grnHeader, _res, hours = 24) {
  if (!grnHeader) {
    const e = new Error('GRN not found');
    e.status = 404;
    throw e;
  }
  if (!canEditGRN(grnHeader, hours)) {
    const e = new Error(`GRN not editable after ${hours}h window`);
    e.status = 400;
    throw e;
  }
}

module.exports = { ensureExists, ensureEditable, toNum, clamp, round2 };