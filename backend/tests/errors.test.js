const { describe, it, before } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, createTestUser, clearAuth, authHeader } = require('./helpers');
const { admin } = require('../src/config/firebaseAdmin');

describe('errors and headers', () => {
  let user;

  before(async () => {
    await clearAuth();
    user = await createTestUser();
  });

  it('returns JSON 404 for unknown routes', async () => {
    const res = await request(app).get('/api/does-not-exist');
    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: 'Not found' });
  });

  it('returns 400 for malformed JSON without leaking details', async () => {
    const res = await request(app)
      .post('/api/chats')
      .set(authHeader(user))
      .set('Content-Type', 'application/json')
      .send('{"broken": ');
    assert.equal(res.status, 400);
    assert.deepEqual(res.body, { error: 'Invalid JSON' });
  });

  it('sends security headers and hides x-powered-by', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.ok(res.headers['strict-transport-security']);
    assert.ok(res.headers['x-frame-options'] || res.headers['content-security-policy']);
    assert.equal(res.headers['x-powered-by'], undefined);
  });

  it('does not leak internal error messages on 500', async () => {
    // Updating a chat that doesn't exist makes Firestore throw NOT_FOUND internally.
    const res = await request(app).put('/api/chats/missing-chat/title').set(authHeader(user)).send({ title: 'x' });
    assert.equal(res.status, 500);
    assert.deepEqual(res.body, { error: 'Internal server error' });
  });

  it('rejects a revoked token', async () => {
    const victim = await createTestUser();
    const ok = await request(app).get('/api/chats').set(authHeader(victim));
    assert.equal(ok.status, 200);

    // Revocation is second-granular: revoke in a later second than the token's auth_time.
    await new Promise((resolve) => setTimeout(resolve, 1100));
    await admin.auth().revokeRefreshTokens(victim.uid);

    const res = await request(app).get('/api/chats').set(authHeader(victim));
    assert.equal(res.status, 401);
  });
});
