const path = require('path');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: path.join(__dirname, '.env') });

/**
 * Express middleware that verifies an Admin JWT Bearer token.
 */
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Authentication required. Missing Bearer token.',
    });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({
      error: 'Authentication required. Empty Bearer token.',
    });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    return res.status(500).json({ error: 'JWT_SECRET is not configured' });
  }

  try {
    const decoded = jwt.verify(token, secret);
    if (decoded.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Admin access required' });
    }
    req.user = {
      id: decoded.id,
      full_name: decoded.full_name,
      email: decoded.email,
      role: decoded.role,
    };
    return next();
  } catch (_err) {
    return res.status(401).json({
      error: 'Invalid or expired authentication token.',
    });
  }
}

module.exports = authMiddleware;
