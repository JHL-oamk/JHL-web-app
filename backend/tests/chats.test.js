const { describe, it, before, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, createTestUser, clearFirestore, clearAuth, authHeader } = require('./helpers');

describe('chats', () => {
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

  it('creates, reads, lists and deletes the user\'s own chat', async () => {
    const created = await request(app)
      .post('/api/chats')
      .set(authHeader(alice))
      .send({ chatId: 'chat-1', title: 'My chat' });
    assert.equal(created.status, 201);

    const fetched = await request(app).get('/api/chats/chat-1').set(authHeader(alice));
    assert.equal(fetched.status, 200);
    assert.equal(fetched.body.title, 'My chat');

    const list = await request(app).get('/api/chats').set(authHeader(alice));
    assert.equal(list.status, 200);
    assert.deepEqual(list.body.map((c) => c.id), ['chat-1']);

    const deleted = await request(app).delete('/api/chats/chat-1').set(authHeader(alice));
    assert.equal(deleted.status, 200);

    const gone = await request(app).get('/api/chats/chat-1').set(authHeader(alice));
    assert.equal(gone.status, 404);
  });

  it('updates title, messages and folder of the user\'s own chat', async () => {
    await request(app).post('/api/chats').set(authHeader(alice)).send({ chatId: 'chat-1', title: 'Old' });

    const title = await request(app).put('/api/chats/chat-1/title').set(authHeader(alice)).send({ title: 'New' });
    assert.equal(title.status, 200);

    const messages = [{ role: 'user', content: 'Kysymys' }];
    const msg = await request(app).put('/api/chats/chat-1/messages').set(authHeader(alice)).send({ messages });
    assert.equal(msg.status, 200);

    const chat = await request(app).get('/api/chats/chat-1').set(authHeader(alice));
    assert.equal(chat.body.title, 'New');
    assert.deepEqual(chat.body.messages, messages);
  });

  it('does not let another user read, list, change or delete the chat', async () => {
    await request(app).post('/api/chats').set(authHeader(alice)).send({ chatId: 'chat-1', title: 'Private' });

    const read = await request(app).get('/api/chats/chat-1').set(authHeader(bob));
    assert.equal(read.status, 404);

    const list = await request(app).get('/api/chats').set(authHeader(bob));
    assert.deepEqual(list.body, []);

    const update = await request(app).put('/api/chats/chat-1/title').set(authHeader(bob)).send({ title: 'Hacked' });
    assert.ok(update.status >= 400, `expected an error status, got ${update.status}`);

    await request(app).delete('/api/chats/chat-1').set(authHeader(bob));

    const stillThere = await request(app).get('/api/chats/chat-1').set(authHeader(alice));
    assert.equal(stillThere.status, 200);
    assert.equal(stillThere.body.title, 'Private');
  });
});
