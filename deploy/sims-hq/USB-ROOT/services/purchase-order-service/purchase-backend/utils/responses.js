// utils/responses.js
'use strict';

/**
 * Consistent API responses for controllers.
 * Use: return OK(res, data)  /  return BadRequest(res, 'msg')
 */

const send = (res, status, payload) => res.status(status).json(payload);

// 2xx
exports.OK = (res, data = null, meta = null) =>
  send(res, 200, meta ? { ok: true, data, meta } : { ok: true, data });

exports.Created = (res, data = null) =>
  send(res, 201, { ok: true, data });

// 4xx
exports.BadRequest = (res, message = 'Bad request') =>
  send(res, 400, { ok: false, message });

exports.Unauthorized = (res, message = 'Unauthorized') =>
  send(res, 401, { ok: false, message });

exports.Forbidden = (res, message = 'Forbidden') =>
  send(res, 403, { ok: false, message });

exports.NotFound = (res, message = 'Not found') =>
  send(res, 404, { ok: false, message });

exports.Conflict = (res, message = 'Conflict') =>
  send(res, 409, { ok: false, message });

// 5xx
exports.ServerError = (res, message = 'Internal server error') =>
  send(res, 500, { ok: false, message });

/** Convenience paginator wrapper */
exports.Paginated = (res, { page, size, total, data }) =>
  send(res, 200, {
    ok: true,
    data,
    meta: { page, size, total, totalPages: Math.max(1, Math.ceil((total || 0) / Math.max(1, size || 20))) }
  });