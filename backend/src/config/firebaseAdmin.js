const admin = require('firebase-admin');
require('dotenv').config();

const serviceAccount = {
  projectId: process.env.FIREBASE_PROJECT_ID,
  clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
  privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
};

// Local tests run against the Firebase Emulator Suite. The emulator env vars
// are set by `firebase emulators:exec`, and only a demo-* project id is allowed
// so a misconfigured run can never reach a real Firebase project.
const usingEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST);

if (usingEmulator) {
  const projectId = process.env.GCLOUD_PROJECT;
  if (!projectId || !projectId.startsWith('demo-')) {
    throw new Error('Emulator mode requires a demo-* project id (GCLOUD_PROJECT).');
  }
  admin.initializeApp({ projectId });
} else {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

const db = admin.firestore();
module.exports = { admin, db };