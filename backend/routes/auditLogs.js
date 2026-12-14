const express = require('express');
const router = express.Router();
const { authenticateToken, requireRole } = require('../middleware/auth');
const store = require('../data/store');

router.get('/', authenticateToken, requireRole('admin'), (req, res) => {
  const logs = [...store.auditLogs].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(logs);
});

module.exports = router;
