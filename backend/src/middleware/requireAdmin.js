// Must run after verifyToken. Admins have the Firebase custom claim `admin: true`
// (set with backend/scripts/setAdminClaim.js).
const requireAdmin = (req, res, next) => {
  if (req.user?.admin !== true) {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
};

module.exports = { requireAdmin };
