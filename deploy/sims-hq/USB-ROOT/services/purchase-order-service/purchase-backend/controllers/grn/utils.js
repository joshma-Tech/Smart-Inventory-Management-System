// controllers/utils.js
'use strict';

const { BadRequest } = require('../utils/responses');
const { canEditGRN } = require('../utils/timeWindow');

/**
 * Standardized checks and helpers for GRN controllers
 */

/**
 * Ensure a GRN header exists.
 * Throw or respond with 404 if not.
 */
function ensureExists(row, res, msg = 'Record not found') {
  if (!row) {
    if (res) return BadRequest(res, msg);
    const e = new Error(msg);
    e.status = 404;
    throw e;
  }
}

/**
 * Enforce editability of GRN based on status + 24h window.
 * @param {object} grnHeader
 * @param {object} res - express response (optional)
 * @param {number} hours - edit window after Received
 */
function ensureEditable(grnHeader, res, hours = 24) {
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

/**
 * Numeric coercion (safe for DB decimals).
 */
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

module.exports = {
  ensureExists,
  ensureEditable,
  toNum,
  clamp,
  round2,
};