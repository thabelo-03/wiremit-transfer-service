const express = require('express');
const transfers = require('../transferService');
const { parseIdParam, parseStatusFilter } = require('../validation');

function customersRouter(db) {
  const router = express.Router();

  // A customer's transfers, newest first. Optional ?status=PENDING|PAID|FAILED|CANCELLED
  router.get('/customers/:id/transfers', async (req, res) => {
    const customerId = parseIdParam(req.params.id);
    const status = parseStatusFilter(req.query.status);
    const list = await transfers.listCustomerTransfers(db, customerId, status);
    res.json({ customerId, status, count: list.length, transfers: list });
  });

  return router;
}

module.exports = customersRouter;
