const request = require('supertest');
const { createApp } = require('../../src/app');

describe('GET /health', () => {
  test('returns ok when the database answers', async () => {
    const db = { query: async () => ({ rows: [{ '?column?': 1 }] }) };

    const res = await request(createApp({ db })).get('/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  test('returns 503 when the database cannot be reached', async () => {
    const db = { query: async () => { throw new Error('connect ECONNREFUSED'); } };

    const res = await request(createApp({ db })).get('/health');

    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: 'error', error: 'Database unreachable' });
  });
});

test('unknown routes return a JSON 404', async () => {
  const res = await request(createApp({ db: {} })).get('/nope');

  expect(res.status).toBe(404);
  expect(res.body.error).toMatch(/not found/);
});
