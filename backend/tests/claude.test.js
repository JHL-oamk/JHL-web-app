const { describe, it, before } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, createTestUser, clearAuth, authHeader } = require('./helpers');

// Only request validation is covered here; no test may reach the real Claude API.
describe('POST /api/claude', () => {
  let user;

  before(async () => {
    await clearAuth();
    user = await createTestUser();
  });

  it('returns 400 when the question is missing', async () => {
    const res = await request(app).post('/api/claude').set(authHeader(user)).send({});
    assert.equal(res.status, 400);
    assert.ok(res.body.error);
  });
});
