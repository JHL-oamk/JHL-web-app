const { db } = require('../config/firebaseAdmin.js');

const usersCollection = () => db.collection('users');

// Creates the profile on first call; later calls only update the editable fields.
// role and createdAt are always set by the server and never overwritten.
const upsertUser = async (uid, { email, username, organisation }) => {
  const ref = usersCollection().doc(uid);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const editable = { email: email ?? null, username, organisation };
    if (snap.exists) {
      tx.update(ref, editable);
    } else {
      tx.set(ref, { ...editable, role: 'user', createdAt: new Date().toISOString() });
    }
  });
};

const getUser = async (uid) => {
  const snap = await usersCollection().doc(uid).get();
  return snap.exists ? snap.data() : null;
};

const deleteUser = async (uid) => {
  await usersCollection().doc(uid).delete();
};

module.exports = { upsertUser, getUser, deleteUser };
