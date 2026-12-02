const { describe, it, before, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, createTestUser, clearFirestore, clearAuth, authHeader } = require('./helpers');
const { db } = require('../src/config/firebaseAdmin');

const readProfile = async (uid) => (await db.collection('users').doc(uid).get()).data();

describe('users', () => {
  let alice;
  let bob;

  before(async () => {
    await clearAuth();
    alice = await createTestUser();
    bob = await createTestUser();
  });

  beforeEach(async () => {
    await clearFirestore();
  });

  it('creates, reads and deletes the user\'s own profile', async () => {
    const created = await request(app)
      .post('/api/users')
      .set(authHeader(alice))
      .send({ uid: alice.uid, username: 'alice', organisation: 'JHL' });
    assert.equal(created.status, 201);

    const fetched = await request(app).get(`/api/users/${alice.uid}`).set(authHeader(alice));
    assert.equal(fetched.status, 200);
    assert.equal(fetched.body.username, 'alice');
    assert.equal(fetched.body.email, alice.email);
    assert.equal(fetched.body.role, 'user');

    const deleted = await request(app).delete(`/api/users/${alice.uid}`).set(authHeader(alice));
    assert.equal(deleted.status, 200);
    assert.equal(await readProfile(alice.uid), undefined);
  });

  it('forbids reading or deleting another user\'s profile', async () => {
    await request(app).post('/api/users').set(authHeader(alice)).send({ username: 'alice' });

    const read = await request(app).get(`/api/users/${alice.uid}`).set(authHeader(bob));
    assert.equal(read.status, 403);

    const del = await request(app).delete(`/api/users/${alice.uid}`).set(authHeader(bob));
    assert.equal(del.status, 403);
    assert.ok(await readProfile(alice.uid), 'profile must still exist');
  });

  it('forbids writing a profile for another uid', async () => {
    const res = await request(app)
      .post('/api/users')
      .set(authHeader(bob))
      .send({ uid: alice.uid, username: 'hacker' });
    assert.equal(res.status, 403);
    assert.equal(await readProfile(alice.uid), undefined);
  });

  it('ignores client-sent role, email and createdAt', async () => {
    await request(app)
      .post('/api/users')
      .set(authHeader(alice))
      .send({ username: 'alice', role: 'admin', email: 'fake@example.com', createdAt: '2000-01-01' });

    const profile = await readProfile(alice.uid);
    assert.equal(profile.role, 'user');
    assert.equal(profile.email, alice.email);
    assert.notEqual(profile.createdAt, '2000-01-01');
  });

  it('keeps role and createdAt when the profile is saved again', async () => {
    await request(app).post('/api/users').set(authHeader(alice)).send({ username: 'alice' });
    await db.collection('users').doc(alice.uid).update({ role: 'staff' });
    const first = await readProfile(alice.uid);

    const again = await request(app).post('/api/users').set(authHeader(alice)).send({ username: 'alice2', role: 'user' });
    assert.equal(again.status, 201);

    const second = await readProfile(alice.uid);
    assert.equal(second.username, 'alice2');
    assert.equal(second.role, 'staff');
    assert.equal(second.createdAt, first.createdAt);
  });

  it('rejects invalid input with 400', async () => {
    const cases = [
      {},
      { username: 123 },
      { username: '   ' },
      { username: 'x'.repeat(101) },
      { username: 'alice', organisation: 42 },
    ];
    for (const body of cases) {
      const res = await request(app).post('/api/users').set(authHeader(alice)).send(body);
      assert.equal(res.status, 400, `expected 400 for ${JSON.stringify(body)}`);
      assert.ok(res.body.error);
    }
  });
});
