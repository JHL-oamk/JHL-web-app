const { describe, it, before } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, createTestUser, clearAuth, authHeader } = require('./helpers');

// Only request validation and limits are covered here; no test may reach the real Claude API.
describe('POST /api/claude', () => {
  let user;

  before(async () => {
    await clearAuth();
    user = await createTestUser();
  });

  it('returns 400 for invalid input', async () => {
    const bodies = [
      {},
      { question: 42 },
      { question: 'x'.repeat(4001) },
      { question: 'q', lawIds: 'not-an-array' },
      { question: 'q', conversationHistory: 'not-an-array' },
    ];
    for (const body of bodies) {
      const res = await request(app).post('/api/claude').set(authHeader(user)).send(body);
      assert.equal(res.status, 400, `expected 400 for ${JSON.stringify(body).slice(0, 40)}`);
      assert.ok(res.body.error);
    }
  });

  it('limits each user to 10 requests per minute', async () => {
    const limited = await createTestUser();
    for (let i = 0; i < 10; i += 1) {
      const res = await request(app).post('/api/claude').set(authHeader(limited)).send({});
      assert.equal(res.status, 400);
    }
    const blocked = await request(app).post('/api/claude').set(authHeader(limited)).send({});
    assert.equal(blocked.status, 429);
    assert.ok(blocked.body.error);

    // Other users are not affected.
    const other = await request(app).post('/api/claude').set(authHeader(user)).send({});
    assert.equal(other.status, 400);
  });
});
