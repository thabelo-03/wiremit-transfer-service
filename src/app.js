const express = require('express');
const healthRouter = require('./routes/health');
const transfersRouter = require('./routes/transfers');
const customersRouter = require('./routes/customers');
const { errorHandler } = require('./errors');

/**
 * Builds the Express app. The database is passed in (anything with a
 * `query()` method) so tests can use a real test database or a fake one.
 */
function createApp({ db }) {
  const app = express();
  app.use(express.json());

  app.use(healthRouter(db));
  app.use(transfersRouter(db));
  app.use(customersRouter(db));

  app.use((req, res) => {
    res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
  });

  // Express 5 forwards errors thrown in async handlers to this handler.
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
