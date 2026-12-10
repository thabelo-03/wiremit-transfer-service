const crypto = require('crypto');
const express = require('express');
const { createToken } = require('../auth');
const { badRequest } = require('../errors');
const { createRateLimiter } = require('../security');

function timingSafeEqualString(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Authentication endpoints for the web UI and authenticated API clients:
 *   POST /auth/login   - validates email + demo passcode, sets HttpOnly cookie & returns token
 *   POST /auth/logout  - clears the session cookie
 *   GET  /auth/me      - returns the currently signed-in customer (401 if not signed in)
 */
function authRouter(db, authConfig) {
  const router = express.Router();
  const loginLimiter = createRateLimiter({ windowMs: 60_000, maxAttempts: 20 });

  router.post('/auth/login', loginLimiter, async (req, res) => {
    const { email, passcode } = req.body || {};
    if (typeof email !== 'string' || !email.trim() || typeof passcode !== 'string' || !passcode) {
      throw badRequest('email and passcode are required');
    }

    if (!timingSafeEqualString(passcode, authConfig.demoPasscode)) {
      return res.status(401).json({ error: 'Invalid email or passcode' });
    }

    const { rows } = await db.query(
      'SELECT id, full_name, email FROM customers WHERE lower(email) = lower($1)',
      [email.trim()],
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or passcode' });
    }

    const customer = {
      id: Number(rows[0].id),
      fullName: rows[0].full_name,
      email: rows[0].email,
    };

    const token = createToken(customer, authConfig.secret, authConfig.tokenTtlSeconds);

    res.cookie('wiremit_session', token, {
      httpOnly: true,
      sameSite: 'strict',
      path: '/',
      maxAge: authConfig.tokenTtlSeconds * 1000,
    });

    return res.json({ customer, token });
  });

  router.post('/auth/logout', (req, res) => {
    res.clearCookie('wiremit_session', { path: '/' });
    res.json({ status: 'signed_out' });
  });

  router.get('/auth/me', (req, res) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Not signed in' });
    }
    return res.json({
      customer: {
        id: req.user.customerId,
        fullName: req.user.fullName,
        email: req.user.email,
      },
    });
  });

  return router;
}

module.exports = authRouter;
