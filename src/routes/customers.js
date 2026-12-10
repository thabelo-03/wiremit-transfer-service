const express = require('express');
const transfers = require('../transferService');
const { forbidden } = require('../errors');
const { parseIdParam, parseStatusFilter } = require('../validation');

function assertOwner(req, customerId) {
  if (req.user && req.user.customerId !== customerId) {
    throw forbidden('You are not authorized to access another customer\'s account');
  }
}

function customersRouter(db, requireAuth = (req, res, next) => next()) {
  const router = express.Router();

  // A customer's transfers, newest first. Optional ?status=PENDING|PAID|FAILED|CANCELLED
  router.get('/customers/:id/transfers', requireAuth, async (req, res) => {
    const customerId = parseIdParam(req.params.id);
    assertOwner(req, customerId);
    const status = parseStatusFilter(req.query.status);
    const list = await transfers.listCustomerTransfers(db, customerId, status);
    res.json({ customerId, status, count: list.length, transfers: list });
  });

  // A customer's saved recipients (used by the web UI).
  router.get('/customers/:id/recipients', requireAuth, async (req, res) => {
    const customerId = parseIdParam(req.params.id);
    assertOwner(req, customerId);
    const recipients = await transfers.listCustomerRecipients(db, customerId);
    res.json({ customerId, recipients });
  });

  return router;
}

module.exports = customersRouter;
