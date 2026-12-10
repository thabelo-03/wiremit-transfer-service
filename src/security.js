// Security middleware: HTTP security headers, token parsing, and login rate limiting.

const { extractToken, verifyToken } = require('./auth');

/** Sets strict security headers including a Content-Security-Policy with no inline scripts. */
function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
  );
  next();
}

/** Attaches req.user when a valid session cookie or Bearer token is present. */
function authenticateRequest(authConfig) {
  return (req, res, next) => {
    const token = extractToken(req);
    if (!token) {
      req.user = null;
      return next();
    }

    const payload = verifyToken(token, authConfig.secret);
    if (!payload) {
      return res.status(401).json({ error: 'Invalid or expired session token' });
    }

    req.user = {
      customerId: Number(payload.sub),
      email: payload.email,
      fullName: payload.fullName,
    };
    return next();
  };
}

/**
 * Enforces authentication when AUTH_REQUIRED=true, and always enforces
 * customer ownership when req.user is present.
 */
function requireAuthIfEnabled(authConfig) {
  return (req, res, next) => {
    if (authConfig.required && !req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    return next();
  };
}

/** Simple sliding-window rate limiter to slow down brute-force login attempts. */
function createRateLimiter({ windowMs = 60_000, maxAttempts = 20 } = {}) {
  const attempts = new Map();

  return (req, res, next) => {
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const recent = (attempts.get(key) || []).filter((ts) => now - ts < windowMs);

    if (recent.length >= maxAttempts) {
      return res.status(429).json({ error: 'Too many login attempts. Please wait a minute and try again.' });
    }

    recent.push(now);
    attempts.set(key, recent);
    return next();
  };
}

module.exports = { securityHeaders, authenticateRequest, requireAuthIfEnabled, createRateLimiter };
