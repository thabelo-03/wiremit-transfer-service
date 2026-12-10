const express = require('express');

/** GET /health - checks the API is up and can reach the database. */
function healthRouter(db) {
  const router = express.Router();

  router.get('/health', async (req, res) => {
    try {
      await db.query('SELECT 1');
      res.json({ status: 'ok' });
    } catch (err) {
      res.status(503).json({ status: 'error', error: 'Database unreachable' });
    }
  });

  return router;
}

module.exports = healthRouter;
