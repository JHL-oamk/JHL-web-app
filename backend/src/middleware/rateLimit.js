const { rateLimit } = require('express-rate-limit');

// Per-user limit for the paid Claude endpoint. Must run after verifyToken.
// In-memory store: limits are per server instance, which is enough to stop runaway loops.
const claudeRateLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => req.user.uid,
  message: { error: 'Too many questions. Please wait a moment and try again.' },
});

module.exports = { claudeRateLimit };
