const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const { verifyToken } = require('./middleware/authMiddleware');
const { requireAdmin } = require('./middleware/requireAdmin');
const userRoutes = require('./routes/userRoutes');
const claudeRoutes = require('./routes/claudeRoutes');
const chatRoutes = require('./routes/chatRoutes');
const folderRoutes = require('./routes/folderRoutes');
const lawSourceRoutes = require('./routes/lawSourceRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();

const corsOptions = {
  origin: [
    'http://localhost:3000',
    'https://jhl-project-4ff62.web.app'
  ],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
};

app.use(cors(corsOptions));
app.options(/(.*)/,  cors(corsOptions));

app.use(express.json());
// Uploaded source PDFs. Only .pdf files are served, always as application/pdf
// with nosniff, so a disguised HTML/JS upload can never run in the browser.
app.use(
  '/uploads',
  (req, res, next) => {
    if (!req.path.toLowerCase().endsWith('.pdf')) {
      return res.status(404).json({ error: 'Not found' });
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  },
  express.static(path.join(__dirname, '../uploads'), {
    setHeaders: (res) => res.setHeader('Content-Type', 'application/pdf'),
  })
);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'Backend is running!' });
});

// Protected routes
app.use('/api/users', verifyToken, userRoutes);
app.use('/api/claude', claudeRoutes);
app.use('/api/chats', verifyToken, chatRoutes);
app.use('/api/folders', verifyToken, folderRoutes);
// Admin only (Firebase custom claim admin: true)
app.use('/api/law-sources', verifyToken, requireAdmin, lawSourceRoutes);
app.use('/api/admin', verifyToken, requireAdmin, adminRoutes);

module.exports = app;