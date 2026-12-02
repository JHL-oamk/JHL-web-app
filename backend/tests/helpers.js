// Shared test helpers. Tests must only ever run against the Firebase Emulator
// Suite (started by `npm test` via `firebase emulators:exec`).

const assertEmulatorEnv = () => {
  const { FIRESTORE_EMULATOR_HOST, FIREBASE_AUTH_EMULATOR_HOST, GCLOUD_PROJECT } = process.env;
  if (!FIRESTORE_EMULATOR_HOST || !FIREBASE_AUTH_EMULATOR_HOST) {
    throw new Error('Tests must run against the Firebase emulators. Use `npm test`.');
  }
  if (!GCLOUD_PROJECT || !GCLOUD_PROJECT.startsWith('demo-')) {
    throw new Error('Tests require a demo-* project id.');
  }
};

assertEmulatorEnv();

// Set before the app (and dotenv) loads: dotenv never overrides existing vars,
// so a real key from backend/.env can't be picked up by tests.
process.env.CLAUDE_API_KEY = 'test-dummy-key';
// Any accidental Claude call goes to a closed local port instead of the real API.
process.env.ANTHROPIC_BASE_URL = 'http://127.0.0.1:9';
process.env.NODE_ENV = 'test';

const request = require('supertest');
const app = require('../src/app');

const projectId = process.env.GCLOUD_PROJECT;
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST;

// Creates a user in the Auth emulator and returns its uid and a valid ID token.
const createTestUser = async (email = `user-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`) => {
  const res = await fetch(
    `http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'test-password-123', returnSecureToken: true }),
    }
  );
  if (!res.ok) throw new Error(`Auth emulator signUp failed: ${res.status}`);
  const data = await res.json();
  return { uid: data.localId, email, idToken: data.idToken };
};

const clearFirestore = async () => {
  const res = await fetch(
    `http://${firestoreHost}/emulator/v1/projects/${projectId}/databases/(default)/documents`,
    { method: 'DELETE' }
  );
  if (!res.ok) throw new Error(`Failed to clear Firestore emulator: ${res.status}`);
};

const clearAuth = async () => {
  const res = await fetch(
    `http://${authHost}/emulator/v1/projects/${projectId}/accounts`,
    { method: 'DELETE' }
  );
  if (!res.ok) throw new Error(`Failed to clear Auth emulator: ${res.status}`);
};

// Creates a user with the admin custom claim. Signs in again after setting the
// claim so the returned ID token actually contains it.
const createAdminUser = async () => {
  const { admin } = require('../src/config/firebaseAdmin');
  const user = await createTestUser();
  await admin.auth().setCustomUserClaims(user.uid, { admin: true });
  const res = await fetch(
    `http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: user.email, password: 'test-password-123', returnSecureToken: true }),
    }
  );
  if (!res.ok) throw new Error(`Auth emulator signIn failed: ${res.status}`);
  const data = await res.json();
  return { ...user, idToken: data.idToken };
};

const authHeader = (user) => ({ Authorization: `Bearer ${user.idToken}` });

module.exports = { app, request, createTestUser, createAdminUser, clearFirestore, clearAuth, authHeader };
