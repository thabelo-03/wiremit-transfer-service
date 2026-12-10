// Money helpers. All arithmetic is done in whole cents (integers) so we never
// hit floating point errors like 0.1 + 0.2 = 0.30000000000000004.

const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;

/**
 * Converts a USD amount given as a number (66.67) or string ("66.67") into
 * integer cents (6667). Throws if it is not a non-negative amount with at most
 * two decimal places.
 */
function toCents(amount) {
  if (typeof amount !== 'number' && typeof amount !== 'string') {
    throw new TypeError('amount must be a number or numeric string');
  }

  const text = String(amount).trim();
  if (!AMOUNT_PATTERN.test(text)) {
    throw new TypeError('amount must be a positive number with at most 2 decimal places');
  }

  // Parse the dollars and cents parts separately instead of multiplying by
  // 100, because e.g. 1.15 * 100 === 114.99999999999999 in JavaScript.
  const [dollars, cents = ''] = text.split('.');
  return Number(dollars) * 100 + Number(cents.padEnd(2, '0'));
}

/** Formats integer cents as a 2-decimal string: 6867 -> "68.67". */
function formatCents(cents) {
  const dollars = Math.floor(cents / 100);
  const remainder = String(cents % 100).padStart(2, '0');
  return `${dollars}.${remainder}`;
}

module.exports = { toCents, formatCents };
