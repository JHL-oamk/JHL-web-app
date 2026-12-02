// Grants or removes the admin role (Firebase custom claim `admin: true`).
//
// Usage (from backend/):
//   node scripts/setAdminClaim.js <email>             dry run: shows what would change
//   node scripts/setAdminClaim.js <email> --apply     grant admin
//   node scripts/setAdminClaim.js <email> --remove --apply   remove admin
//   node scripts/setAdminClaim.js --list              list all current admins
//
// Uses the same credentials as the backend (backend/.env), so it targets the
// project configured there. The user must sign out and back in afterwards so
// their ID token picks up the new claim.

const { admin } = require('../src/config/firebaseAdmin');

const listAdmins = async (projectId) => {
  console.log(`Project: ${projectId}
Admins:`);
  let count = 0;
  let pageToken;
  do {
    const page = await admin.auth().listUsers(1000, pageToken);
    for (const u of page.users) {
      if (u.customClaims?.admin === true) {
        console.log(`  ${u.email || '(no email)'} (${u.uid})`);
        count += 1;
      }
    }
    pageToken = page.pageToken;
  } while (pageToken);
  if (count === 0) console.log('  (none)');
};

const main = async () => {
  const args = process.argv.slice(2);
  const projectId = process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID || 'unknown';
  if (args.includes('--list')) return listAdmins(projectId);

  const email = args.find((a) => !a.startsWith('--'));
  const apply = args.includes('--apply');
  const remove = args.includes('--remove');

  if (!email) {
    console.error('Usage: node scripts/setAdminClaim.js <email> [--remove] [--apply] | --list');
    process.exit(1);
  }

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
