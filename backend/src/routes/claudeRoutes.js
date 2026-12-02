const express = require('express');
const router = express.Router();
const { claudeController } = require('../controllers/claudeController');
const { verifyToken } = require('../middleware/authMiddleware');
const { claudeRateLimit } = require('../middleware/rateLimit');

router.post('/', verifyToken, claudeRateLimit, claudeController);

module.exports = router;
