const { createToken, verifyToken, extractToken } = require('../../src/auth');

const SECRET = 'test-secret-key';
const USER = { id: 1, email: 'tendai.moyo@example.com', fullName: 'Tendai Moyo' };

describe('HMAC session tokens', () => {
  test('creates and verifies a valid token', () => {
    const token = createToken(USER, SECRET, 300);
    const payload = verifyToken(token, SECRET);

    expect(payload).toMatchObject({
      sub: 1,
      email: 'tendai.moyo@example.com',
      fullName: 'Tendai Moyo',
    });
  });

  test('rejects a token signed with a different secret', () => {
    const token = createToken(USER, SECRET, 300);
    expect(verifyToken(token, 'wrong-secret')).toBeNull();
  });

  test('rejects a tampered payload', () => {
    const token = createToken(USER, SECRET, 300);
    const [, sig] = token.split('.');
    const forgedPayload = Buffer.from(JSON.stringify({ sub: 2, exp: 9999999999 })).toString('base64url');
    expect(verifyToken(`${forgedPayload}.${sig}`, SECRET)).toBeNull();
  });

  test('rejects an expired token', () => {
    const token = createToken(USER, SECRET, -10);
    expect(verifyToken(token, SECRET)).toBeNull();
  });

  test('extracts token from Bearer header or HttpOnly cookie', () => {
    expect(extractToken({ headers: { authorization: 'Bearer abc.def' } })).toBe('abc.def');
    expect(extractToken({ headers: { cookie: 'other=1; wiremit_session=abc.def' } })).toBe('abc.def');
    expect(extractToken({ headers: {} })).toBeNull();
  });
});
