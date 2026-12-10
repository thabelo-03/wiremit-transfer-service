const path = require('path');
const express = require('express');
const defaultConfig = require('./config');
const { securityHeaders, authenticateRequest, requireAuthIfEnabled } = require('./security');
const authRouter = require('./routes/auth');
const healthRouter = require('./routes/health');
const transfersRouter = require('./routes/transfers');
const customersRouter = require('./routes/customers');
const { errorHandler } = require('./errors');

/**
 * Builds the Express app. The database is passed in (anything with a
 * `query()` method) so tests can use a real test database or a fake one.
 */
function createApp({ db, authConfig = defaultConfig.auth }) {
  const app = express();
  app.use(securityHeaders);
  app.use(express.json({ limit: '16kb' }));
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.use(healthRouter(db));
  app.use(authenticateRequest(authConfig));
  app.use(authRouter(db, authConfig));

  const requireAuth = requireAuthIfEnabled(authConfig);
  app.use(transfersRouter(db, requireAuth));
  app.use(customersRouter(db, requireAuth));

  app.use((req, res) => {
    res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
  });

  // Express 5 forwards errors thrown in async handlers to this handler.
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
