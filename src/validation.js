// Input validation for the API. Each function either returns clean values or
// throws a 400 error with a message the caller can act on.

const { toCents } = require('./money');
const { badRequest } = require('./errors');

const STATUSES = ['PENDING', 'PAID', 'FAILED', 'CANCELLED'];
const MIN_AMOUNT_CENTS = 1000; // USD 10.00
const MAX_AMOUNT_CENTS = 100000; // USD 1,000.00

/** Returns a positive integer id from a number (5) or digit string ("5"), or null. */
function toId(value) {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return value;
  if (typeof value === 'string' && /^[1-9]\d{0,14}$/.test(value)) return Number(value);
  return null;
}

/** Validates a path parameter such as /transfers/:id. */
function parseIdParam(value, name = 'id') {
  const id = toId(value);
  if (id === null) throw badRequest(`${name} must be a positive integer`);
  return id;
}

/** Validates the POST /transfers body. Reports every problem at once. */
function validateCreateTransfer(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw badRequest('Request body must be a JSON object with customerId, recipientId and amount');
  }

  const errors = [];

  const customerId = toId(body.customerId);
  if (customerId === null) errors.push('customerId is required and must be a positive integer');

  const recipientId = toId(body.recipientId);
  if (recipientId === null) errors.push('recipientId is required and must be a positive integer');

  let amountCents = null;
  if (body.amount === undefined || body.amount === null || body.amount === '') {
    errors.push('amount is required');
  } else {
    try {
      amountCents = toCents(body.amount);
      if (amountCents < MIN_AMOUNT_CENTS || amountCents > MAX_AMOUNT_CENTS) {
        errors.push('amount must be between 10.00 and 1000.00 USD');
      }
    } catch {
      errors.push('amount must be a number with at most 2 decimal places, e.g. 150.00');
    }
  }

  if (errors.length > 0) throw badRequest('Invalid transfer request', errors);

  return { customerId, recipientId, amountCents };
}

/** Validates the optional ?status= filter. Returns null when it is not given. */
function parseStatusFilter(value) {
  if (value === undefined) return null;
  const status = typeof value === 'string' ? value.toUpperCase() : null;
  if (!STATUSES.includes(status)) {
    throw badRequest(`status must be one of ${STATUSES.join(', ')}`);
  }
  return status;
}

module.exports = {
  STATUSES,
  MIN_AMOUNT_CENTS,
  MAX_AMOUNT_CENTS,
  parseIdParam,
  validateCreateTransfer,
  parseStatusFilter,
};
