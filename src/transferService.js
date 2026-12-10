// Transfer business logic and SQL. Every query is parameterised ($1, $2...)
// so user input can never be executed as SQL.

const { calculateFeeCents } = require('./fee');
const { formatCents } = require('./money');
const { badRequest, notFound, conflict } = require('./errors');

const COLUMNS = 'id, customer_id, recipient_id, amount, fee, total, status, created_at, updated_at';

/** Maps a database row to the JSON shape returned by the API. */
function toTransfer(row) {
  return {
    id: Number(row.id),
    customerId: Number(row.customer_id),
    recipientId: Number(row.recipient_id),
    currency: 'USD',
    // NUMERIC comes back from pg as a string ("103.00"); we keep it that way
    // so money is never turned into a floating point number.
    amount: row.amount,
    fee: row.fee,
    total: row.total,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function createTransfer(db, { customerId, recipientId, amountCents }) {
  const customer = await db.query('SELECT id FROM customers WHERE id = $1', [customerId]);
  if (customer.rowCount === 0) {
    throw badRequest(`Customer ${customerId} does not exist`);
  }

  const recipient = await db.query(
    'SELECT id FROM recipients WHERE id = $1 AND customer_id = $2',
    [recipientId, customerId],
  );
  if (recipient.rowCount === 0) {
    throw badRequest(`Recipient ${recipientId} does not belong to customer ${customerId}`);
  }

  const feeCents = calculateFeeCents(amountCents);
  const totalCents = amountCents + feeCents;

  const { rows } = await db.query(
    `INSERT INTO transfers (customer_id, recipient_id, amount, fee, total, status)
     VALUES ($1, $2, $3, $4, $5, 'PENDING')
     RETURNING ${COLUMNS}`,
    [customerId, recipientId, formatCents(amountCents), formatCents(feeCents), formatCents(totalCents)],
  );
  return toTransfer(rows[0]);
}

async function getTransfer(db, id) {
  const { rows } = await db.query(`SELECT ${COLUMNS} FROM transfers WHERE id = $1`, [id]);
  if (rows.length === 0) throw notFound(`Transfer ${id} not found`);
  return toTransfer(rows[0]);
}

/**
 * Cancels a PENDING transfer. The status check and the update happen in one
 * statement, so two simultaneous requests (or a cancel racing a payment)
 * can never both succeed.
 */
async function cancelTransfer(db, id) {
  const { rows } = await db.query(
    `UPDATE transfers
     SET status = 'CANCELLED', updated_at = now()
     WHERE id = $1 AND status = 'PENDING'
     RETURNING ${COLUMNS}`,
    [id],
  );
  if (rows.length > 0) return toTransfer(rows[0]);

  // Nothing was updated: either the transfer doesn't exist or it isn't PENDING.
  const existing = await getTransfer(db, id); // throws 404 if missing
  throw conflict(
    `Transfer ${id} is ${existing.status} and cannot be cancelled. Only PENDING transfers can be cancelled.`,
  );
}

/** A customer's transfers, newest first, optionally filtered by status. */
async function listCustomerTransfers(db, customerId, status) {
  const customer = await db.query('SELECT id FROM customers WHERE id = $1', [customerId]);
  if (customer.rowCount === 0) throw notFound(`Customer ${customerId} not found`);

  const { rows } = await db.query(
    `SELECT ${COLUMNS}
     FROM transfers
     WHERE customer_id = $1
       AND ($2::text IS NULL OR status = $2)
     ORDER BY created_at DESC, id DESC`,
    [customerId, status],
  );
  return rows.map(toTransfer);
}

/** Lists a customer's saved recipients so the web UI can populate the recipient dropdown. */
async function listCustomerRecipients(db, customerId) {
  const customer = await db.query('SELECT id FROM customers WHERE id = $1', [customerId]);
  if (customer.rowCount === 0) throw notFound(`Customer ${customerId} not found`);

  const { rows } = await db.query(
    `SELECT id, customer_id, full_name, phone, country_code
     FROM recipients
     WHERE customer_id = $1
     ORDER BY id`,
    [customerId],
  );
  return rows.map((r) => ({
    id: Number(r.id),
    customerId: Number(r.customer_id),
    fullName: r.full_name,
    phone: r.phone,
    countryCode: r.country_code,
  }));
}

module.exports = { createTransfer, getTransfer, cancelTransfer, listCustomerTransfers, listCustomerRecipients };
