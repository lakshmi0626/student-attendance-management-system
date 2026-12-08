const jwt = require('jsonwebtoken');

exports.auth = (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) {
    return res.status(401).json({ message: 'Authentication required' });
  }
  if (!process.env.JWT_SECRET) {
    return res.status(500).json({ message: 'Server authentication configuration error' });
  }
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
};

exports.allow = (...roles) => (req, res, next) =>
  req.user && roles.includes(req.user.role)
    ? next()
    : res.status(403).json({ message: 'Access denied' });

exports.validatePositiveIntParam = (paramName = 'id') => (req, res, next) => {
  const value = Number(req.params[paramName]);
  if (!Number.isInteger(value) || value <= 0) {
    return res.status(400).json({ message: `Invalid ${paramName} parameter` });
  }
  req.params[paramName] = String(value);
  return next();
};

exports.asyncHandler = fn => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
