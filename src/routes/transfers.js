const express = require('express');
const transfers = require('../transferService');
const { forbidden } = require('../errors');
const { parseIdParam, validateCreateTransfer } = require('../validation');

function assertOwner(req, customerId) {
  if (req.user && req.user.customerId !== customerId) {
    throw forbidden('You are not authorized to access another customer\'s transfers');
  }
}

function transfersRouter(db, requireAuth = (req, res, next) => next()) {
  const router = express.Router();

  // Create a PENDING transfer.
  router.post('/transfers', requireAuth, async (req, res) => {
    const input = validateCreateTransfer(req.body);
    assertOwner(req, input.customerId);
    const transfer = await transfers.createTransfer(db, input);
    res.status(201).location(`/transfers/${transfer.id}`).json(transfer);
  });

  // Get one transfer.
  router.get('/transfers/:id', requireAuth, async (req, res) => {
    const id = parseIdParam(req.params.id);
    const transfer = await transfers.getTransfer(db, id);
    assertOwner(req, transfer.customerId);
    res.json(transfer);
  });

  // Cancel a PENDING transfer (409 if it is in any other state).
  router.patch('/transfers/:id/cancel', requireAuth, async (req, res) => {
    const id = parseIdParam(req.params.id);
    if (req.user) {
      const existing = await transfers.getTransfer(db, id);
      assertOwner(req, existing.customerId);
    }
    res.json(await transfers.cancelTransfer(db, id));
  });

  return router;
}

module.exports = transfersRouter;
