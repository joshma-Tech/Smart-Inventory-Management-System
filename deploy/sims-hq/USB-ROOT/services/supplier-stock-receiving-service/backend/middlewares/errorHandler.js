export function errorHandler(err, req, res, _next) {
  console.error(err);
  res.status(500).json({ ok: false, error: err?.message || "Internal error" });
}
