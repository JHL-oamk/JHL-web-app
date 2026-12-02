// Grants or removes the admin role (Firebase custom claim `admin: true`).
//
// Usage (from backend/):
//   node scripts/setAdminClaim.js <email>             dry run: shows what would change
//   node scripts/setAdminClaim.js <email> --apply     grant admin
//   node scripts/setAdminClaim.js <email> --remove --apply   remove admin
//
// Uses the same credentials as the backend (backend/.env), so it targets the
// project configured there. The user must sign out and back in afterwards so
// their ID token picks up the new claim.

const { admin } = require('../src/config/firebaseAdmin');

const main = async () => {
  const args = process.argv.slice(2);
  const email = args.find((a) => !a.startsWith('--'));
  const apply = args.includes('--apply');
  const remove = args.includes('--remove');

  if (!email) {
    console.error('Usage: node scripts/setAdminClaim.js <email> [--remove] [--apply]');
    process.exit(1);
  }

  const projectId = process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID || 'unknown';
  const user = await admin.auth().getUserByEmail(email);
  const current = user.customClaims || {};
  const next = { ...current };
  if (remove) delete next.admin;
  else next.admin = true;

  console.log(`Project:        ${projectId}`);
  console.log(`User:           ${user.email} (${user.uid})`);
  console.log(`Admin now:      ${current.admin === true}`);
  console.log(`Admin after:    ${next.admin === true}`);

  if (!apply) {
    console.log('\nDry run only. Re-run with --apply to make the change.');
    return;
  }

  await admin.auth().setCustomUserClaims(user.uid, next);
  console.log('\nDone. Sign out and back in so the new token includes the claim.');
};

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Failed:', err.message);
    process.exit(1);
  });
