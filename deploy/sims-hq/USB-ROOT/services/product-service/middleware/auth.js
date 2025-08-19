// API Gateway handles auth/RBAC. This is a no-op middleware.
module.exports = (_req, _res, next) => next();