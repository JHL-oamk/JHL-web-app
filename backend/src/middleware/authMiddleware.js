const { admin } = require('../config/firebaseAdmin');

const verifyToken = async (req, res, next) => {
  const token = req.headers.authorization?.split('Bearer ')[1];

  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  try {
    // checkRevoked: tokens of deleted, disabled or signed-out-everywhere users stop working immediately.
    const decoded = await admin.auth().verifyIdToken(token, true);
    req.user = decoded;
    next();
  } catch (error) {
    console.warn('Token rejected:', error.code || 'unknown');
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

module.exports = { verifyToken };