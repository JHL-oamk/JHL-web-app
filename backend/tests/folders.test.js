const { describe, it, before, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, createTestUser, clearFirestore, clearAuth, authHeader } = require('./helpers');

describe('folders', () => {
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

  it('creates, lists, updates and deletes the user\'s own folder', async () => {
    const created = await request(app)
      .post('/api/folders')
      .set(authHeader(alice))
      .send({ folderId: 'folder-1', name: 'Työ', color: '#BE2A41' });
    assert.equal(created.status, 201);

    const updated = await request(app).put('/api/folders/folder-1').set(authHeader(alice)).send({ name: 'Työasiat' });
    assert.equal(updated.status, 200);

    const list = await request(app).get('/api/folders').set(authHeader(alice));
    assert.equal(list.status, 200);
    assert.equal(list.body.length, 1);
    assert.equal(list.body[0].name, 'Työasiat');

    const deleted = await request(app).delete('/api/folders/folder-1').set(authHeader(alice));
    assert.equal(deleted.status, 200);

    const empty = await request(app).get('/api/folders').set(authHeader(alice));
    assert.deepEqual(empty.body, []);
  });

  it('keeps folders private to their owner', async () => {
    await request(app)
      .post('/api/folders')
      .set(authHeader(alice))
      .send({ folderId: 'folder-1', name: 'Private', color: '#000000' });

    const list = await request(app).get('/api/folders').set(authHeader(bob));
    assert.deepEqual(list.body, []);

    await request(app).put('/api/folders/folder-1').set(authHeader(bob)).send({ name: 'Hacked' });
    await request(app).delete('/api/folders/folder-1').set(authHeader(bob));

    const own = await request(app).get('/api/folders').set(authHeader(alice));
    assert.equal(own.body.length, 1);
    assert.equal(own.body[0].name, 'Private');
  });
});
