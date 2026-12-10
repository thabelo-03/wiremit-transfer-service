const request = require('supertest');
const { createApp } = require('../../src/app');
const { createTestPool } = require('./testDb');

// Uses customers 2, 3 and 4 from db/seed.sql, which the other test files
// never write to, so the expected lists are stable:
//   customer 2: transfers 8 (PENDING, newest), 5 (PENDING), 7 (FAILED), 6 (PAID, oldest)
//   customer 4: no transfers
let db;
let app;

beforeAll(() => {
  db = createTestPool();
  app = createApp({ db });
});

afterAll(() => db.end());

describe('GET /customers/:id/transfers', () => {
  test("lists the customer's transfers, newest first", async () => {
    const res = await request(app).get('/customers/2/transfers');

    expect(res.status).toBe(200);
    expect(res.body.customerId).toBe(2);
    expect(res.body.count).toBe(4);
    expect(res.body.transfers.map((t) => t.id)).toEqual([8, 5, 7, 6]);
    expect(res.body.transfers.every((t) => t.customerId === 2)).toBe(true);
  });

  test('filters by status', async () => {
    const res = await request(app).get('/customers/2/transfers?status=PENDING');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('PENDING');
    expect(res.body.transfers.map((t) => t.id)).toEqual([8, 5]);
  });

  test('status filter is case-insensitive', async () => {
    const res = await request(app).get('/customers/3/transfers?status=paid');

    expect(res.status).toBe(200);
    expect(res.body.transfers.map((t) => t.status)).toEqual(['PAID', 'PAID']);
  });

  test('returns an empty list for a customer with no transfers', async () => {
    const res = await request(app).get('/customers/4/transfers');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ customerId: 4, status: null, count: 0, transfers: [] });
  });

  test('rejects an unknown status with 400', async () => {
    const res = await request(app).get('/customers/2/transfers?status=DONE');

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('status must be one of PENDING, PAID, FAILED, CANCELLED');
  });

  test('returns 404 for an unknown customer', async () => {
    const res = await request(app).get('/customers/999/transfers');

    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Customer 999 not found');
  });

  test('returns 400 for a customer id that is not a number', async () => {
    const res = await request(app).get('/customers/abc/transfers');

    expect(res.status).toBe(400);
  });
});
