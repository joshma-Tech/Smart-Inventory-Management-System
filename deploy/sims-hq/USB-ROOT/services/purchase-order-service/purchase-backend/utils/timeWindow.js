// utils/timeWindow.js
'use strict';

/**
 * Edit window helper for GRN.
 * Policy (you can tweak later):
 *  - Always editable while status = 'In-Progress'.
 *  - After finalize (status = 'Received'), allow edits for N hours (default 24h).
 */

const HOUR_MS = 60 * 60 * 1000;

const asDate = (v) => (v instanceof Date ? v : (v ? new Date(v) : null));

/** Returns true if `date` is within `hours` from now (future-safe). */
function withinHoursFromNow(date, hours = 24, now = new Date()) {
  const d = asDate(date);
  if (!d) return false;
  const diff = now.getTime() - d.getTime();
  return diff >= 0 && diff <= hours * HOUR_MS;
}

/**
 * Can edit GRN header/lines?
 * @param {object} grnHeader - row with { status, started_at, received_at }
 * @param {number} hours - grace window after Received (default 24)
 */
function canEditGRN(grnHeader, hours = 24, now = new Date()) {
  if (!grnHeader) return false;
  const status = String(grnHeader.status || '');
  if (status === 'In-Progress') return true;
  if (status === 'Received') return withinHoursFromNow(grnHeader.received_at, hours, now);
  // Scheduled / Cancelled → not editable
  return false;
}

/**
 * Generic helper: check if a timestamp is inside a window
 * starting at `startAt` (inclusive) lasting `hours`.
 */
function inWindow(startAt, hours = 24, now = new Date()) {
  const s = asDate(startAt);
  if (!s) return false;
  const diff = now.getTime() - s.getTime();
  return diff >= 0 && diff <= hours * HOUR_MS;
}

module.exports = {
  withinHoursFromNow,
  canEditGRN,
  inWindow,
};