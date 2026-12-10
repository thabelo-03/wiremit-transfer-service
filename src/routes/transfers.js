const express = require('express');
const transfers = require('../transferService');
const { parseIdParam, validateCreateTransfer } = require('../validation');

function transfersRouter(db) {
  const router = express.Router();

  // Create a PENDING transfer.
  router.post('/transfers', async (req, res) => {
    const input = validateCreateTransfer(req.body);
    const transfer = await transfers.createTransfer(db, input);
    res.status(201).location(`/transfers/${transfer.id}`).json(transfer);
  });

  // Get one transfer.
  router.get('/transfers/:id', async (req, res) => {
    const id = parseIdParam(req.params.id);
    res.json(await transfers.getTransfer(db, id));
  });

  return router;
}

module.exports = transfersRouter;
