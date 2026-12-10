// Transfer business logic and SQL. Every query is parameterised ($1, $2...)
// so user input can never be executed as SQL.

const { calculateFeeCents } = require('./fee');
const { formatCents } = require('./money');
const { badRequest, notFound } = require('./errors');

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

module.exports = { createTransfer, getTransfer };
