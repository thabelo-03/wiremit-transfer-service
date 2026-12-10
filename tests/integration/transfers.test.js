const request = require('supertest');
const { createApp } = require('../../src/app');
const { createTestPool } = require('./testDb');

// Sample data used here (see db/seed.sql):
//   customer 1 owns recipients 1 and 2; recipient 3 belongs to customer 2
//   transfer 1 is PAID
let db;
let app;

beforeAll(() => {
  db = createTestPool();
  app = createApp({ db });
});

afterAll(() => db.end());

const createTransfer = (body) => request(app).post('/transfers').send(body);

describe('POST /transfers', () => {
  test('creates a PENDING transfer with fee and total', async () => {
    const res = await createTransfer({ customerId: 1, recipientId: 2, amount: 100 });

    expect(res.status).toBe(201);
    expect(res.headers.location).toBe(`/transfers/${res.body.id}`);
    expect(res.body).toMatchObject({
      customerId: 1,
      recipientId: 2,
      currency: 'USD',
      amount: '100.00',
      fee: '3.00',
      total: '103.00',
      status: 'PENDING',
    });

    // It was really saved.
    const saved = await request(app).get(`/transfers/${res.body.id}`);
    expect(saved.status).toBe(200);
    expect(saved.body).toEqual(res.body);
  });

  test('applies the USD 2.00 minimum fee', async () => {
    const res = await createTransfer({ customerId: 1, recipientId: 1, amount: 66.67 });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ amount: '66.67', fee: '2.00', total: '68.67' });
  });

  test('accepts the amount as a string and rounds the fee half up', async () => {
    const res = await createTransfer({ customerId: '1', recipientId: '1', amount: '250.50' });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ amount: '250.50', fee: '7.52', total: '258.02' }); // 7.515 -> 7.52
  });

  test.each([10, 1000])('accepts the boundary amount %p', async (amount) => {
    const res = await createTransfer({ customerId: 1, recipientId: 1, amount });

    expect(res.status).toBe(201);
  });

  test.each([
    [9.99, 'amount must be between 10.00 and 1000.00 USD'],
    [1000.01, 'amount must be between 10.00 and 1000.00 USD'],
    [-50, 'amount must be a number with at most 2 decimal places, e.g. 150.00'],
    [10.005, 'amount must be a number with at most 2 decimal places, e.g. 150.00'],
    ['ten', 'amount must be a number with at most 2 decimal places, e.g. 150.00'],
  ])('rejects amount %p with 400', async (amount, message) => {
    const res = await createTransfer({ customerId: 1, recipientId: 1, amount });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Invalid transfer request', details: [message] });
  });

  test('lists every missing field at once', async () => {
    const res = await createTransfer({});

    expect(res.status).toBe(400);
    expect(res.body.details).toEqual([
      'customerId is required and must be a positive integer',
      'recipientId is required and must be a positive integer',
      'amount is required',
    ]);
  });

  test('rejects a customer that does not exist', async () => {
    const res = await createTransfer({ customerId: 999, recipientId: 1, amount: 100 });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Customer 999 does not exist');
  });

  test("rejects a recipient that belongs to another customer", async () => {
    const res = await createTransfer({ customerId: 1, recipientId: 3, amount: 100 });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Recipient 3 does not belong to customer 1');
  });

  test('rejects malformed JSON', async () => {
    const res = await request(app)
      .post('/transfers')
      .set('Content-Type', 'application/json')
      .send('{"customerId": 1,');

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Request body must be valid JSON');
  });

  test('rejects a body that is not an object', async () => {
    const res = await createTransfer([1, 2, 3]);

    expect(res.status).toBe(400);
  });
});

describe('GET /transfers/:id', () => {
  test('returns a transfer', async () => {
    const res = await request(app).get('/transfers/1');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: 1, amount: '100.00', fee: '3.00', total: '103.00', status: 'PAID' });
  });

  test('returns 404 for an unknown transfer', async () => {
    const res = await request(app).get('/transfers/999999');

    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Transfer 999999 not found');
  });

  test('returns 400 for an id that is not a number', async () => {
    const res = await request(app).get('/transfers/abc');

    expect(res.status).toBe(400);
  });
});

describe('PATCH /transfers/:id/cancel', () => {
  test('cancels a PENDING transfer, and a second cancel returns 409', async () => {
    const created = await createTransfer({ customerId: 1, recipientId: 1, amount: 50 });

    const first = await request(app).patch(`/transfers/${created.body.id}/cancel`);
    expect(first.status).toBe(200);
    expect(first.body.status).toBe('CANCELLED');

    const second = await request(app).patch(`/transfers/${created.body.id}/cancel`);
    expect(second.status).toBe(409);
    expect(second.body.error).toMatch(/is CANCELLED and cannot be cancelled/);
  });

  test('returns 409 for a PAID transfer', async () => {
    const res = await request(app).patch('/transfers/1/cancel');

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/is PAID/);
  });

  test('only one of two simultaneous cancels succeeds', async () => {
    const created = await createTransfer({ customerId: 1, recipientId: 2, amount: 20 });
    const url = `/transfers/${created.body.id}/cancel`;

    const results = await Promise.all([request(app).patch(url), request(app).patch(url)]);

    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  test('returns 404 for an unknown transfer', async () => {
    const res = await request(app).patch('/transfers/999999/cancel');

    expect(res.status).toBe(404);
  });
});
