const request = require('supertest');
const { createApp } = require('../../src/app');
const { createTestPool } = require('./testDb');

let db;
let app;
let strictApp;

const AUTH_CFG = {
  secret: 'integration-test-secret',
  required: false,
  demoPasscode: 'wiremit123',
  tokenTtlSeconds: 3600,
};

beforeAll(() => {
  db = createTestPool();
  app = createApp({ db, authConfig: AUTH_CFG });
  strictApp = createApp({ db, authConfig: { ...AUTH_CFG, required: true } });
});

afterAll(() => db.end());

async function loginAs(email) {
  const res = await request(app)
    .post('/auth/login')
    .send({ email, passcode: AUTH_CFG.demoPasscode });
  expect(res.status).toBe(200);
  return { token: res.body.token, cookie: res.headers['set-cookie'] };
}

describe('Authentication and security headers', () => {
  test('sets strict security headers on responses', async () => {
    const res = await request(app).get('/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['content-security-policy']).toMatch(/default-src 'self'/);
  });

  test('logs in with valid email and passcode and sets HttpOnly cookie', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'thabelo.dumani@example.com', passcode: AUTH_CFG.demoPasscode });

    expect(res.status).toBe(200);
    expect(res.body.customer).toMatchObject({ id: 1, fullName: 'Thabelo Dumani' });
    expect(res.body.token).toBeTruthy();
    expect(res.headers['set-cookie'][0]).toMatch(/wiremit_session=.*HttpOnly.*SameSite=Strict/i);

    const me = await request(app).get('/auth/me').set('Cookie', res.headers['set-cookie']);
    expect(me.status).toBe(200);
    expect(me.body.customer.id).toBe(1);
  });

  test('rejects wrong passcode or unknown email with 401', async () => {
    const badPass = await request(app)
      .post('/auth/login')
      .send({ email: 'thabelo.dumani@example.com', passcode: 'wrong' });
    expect(badPass.status).toBe(401);

    const unknown = await request(app)
      .post('/auth/login')
      .send({ email: 'nobody@example.com', passcode: AUTH_CFG.demoPasscode });
    expect(unknown.status).toBe(401);
  });

  test('rejects tampered Bearer token with 401', async () => {
    const res = await request(app)
      .get('/customers/1/transfers')
      .set('Authorization', 'Bearer tampered.token');
    expect(res.status).toBe(401);
  });

  test('when AUTH_REQUIRED=true, rejects unauthenticated requests with 401', async () => {
    const res = await request(strictApp).get('/customers/1/transfers');
    expect(res.status).toBe(401);

    const { token } = await loginAs('thabelo.dumani@example.com');
    const ok = await request(strictApp)
      .get('/customers/1/transfers')
      .set('Authorization', `Bearer ${token}`);
    expect(ok.status).toBe(200);
  });
});

describe('Customer authorization (ownership checks)', () => {
  test('allows customer 1 to list own recipients and blocks customer 2 recipients with 403', async () => {
    const { token } = await loginAs('thabelo.dumani@example.com');

    const own = await request(app)
      .get('/customers/1/recipients')
      .set('Authorization', `Bearer ${token}`);
    expect(own.status).toBe(200);
    expect(own.body.recipients.length).toBeGreaterThanOrEqual(2);

    const other = await request(app)
      .get('/customers/2/recipients')
      .set('Authorization', `Bearer ${token}`);
    expect(other.status).toBe(403);
  });

  test('blocks customer 1 from creating, viewing, listing or cancelling customer 2 transfers (403)', async () => {
    const { token } = await loginAs('thabelo.dumani@example.com');

    const createOther = await request(app)
      .post('/transfers')
      .set('Authorization', `Bearer ${token}`)
      .send({ customerId: 2, recipientId: 3, amount: 50 });
    expect(createOther.status).toBe(403);

    // Transfer 6 belongs to customer 2 in seed.sql
    const viewOther = await request(app)
      .get('/transfers/6')
      .set('Authorization', `Bearer ${token}`);
    expect(viewOther.status).toBe(403);

    // Transfer 8 is PENDING for customer 2 in seed.sql
    const cancelOther = await request(app)
      .patch('/transfers/8/cancel')
      .set('Authorization', `Bearer ${token}`);
    expect(cancelOther.status).toBe(403);

    const listOther = await request(app)
      .get('/customers/2/transfers')
      .set('Authorization', `Bearer ${token}`);
    expect(listOther.status).toBe(403);
  });

  test.each([
    [1, 'thabelo.dumani@example.com'],
    [2, 'rudo.chikwanha@example.com'],
    [3, 'farai.ndlovu@example.com'],
    [4, 'nyasha.mutasa@example.com'],
  ])('every database user (id %i) can log in and only sees their own transfers', async (id, email) => {
    const { token } = await loginAs(email);

    const res = await request(app)
      .get(`/customers/${id}/transfers`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.customerId).toBe(id);
    expect(res.body.transfers.every((t) => t.customerId === id)).toBe(true);
  });
});
