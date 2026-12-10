// Wiremit fee rules: 3% of the amount, with a minimum fee of USD 2.00.
// The customer pays amount + fee.

const { toCents, formatCents } = require('./money');

const FEE_PERCENT = 3;
const MIN_FEE_CENTS = 200;

/**
 * Fee in cents for an amount in cents. 3% is rounded to the nearest cent,
 * with half a cent rounding up (e.g. 75.50 -> 2.265 -> 2.27).
 * Integer maths only: (cents * 3 + 50) / 100, rounded down, is "round half up".
 */
function calculateFeeCents(amountCents) {
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    throw new RangeError('amountCents must be a positive integer');
  }

  const percentageFee = Math.floor((amountCents * FEE_PERCENT + 50) / 100);
  return Math.max(percentageFee, MIN_FEE_CENTS);
}

/** Fee for a USD amount, e.g. calculateFee(100) -> "3.00". */
function calculateFee(amount) {
  return formatCents(calculateFeeCents(toCents(amount)));
}

/** Amount, fee and total (all in cents) for a USD amount. */
function quoteTransfer(amount) {
  const amountCents = toCents(amount);
  const feeCents = calculateFeeCents(amountCents);
  return { amountCents, feeCents, totalCents: amountCents + feeCents };
}

module.exports = { calculateFee, calculateFeeCents, quoteTransfer, FEE_PERCENT, MIN_FEE_CENTS };
