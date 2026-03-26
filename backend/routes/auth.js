const express = require('express');
const router = express.Router();
const store = require('../data/store');

router.post('/login', (req, res) => {
  const { username, password } = req.body;
  const user = store.users.find(u => u.username === username && u.password === password);
  if (!user) return res.status(401).json({ error: 'Username atau password salah' });
  const { password: _, ...safeUser } = user;
  res.json({ success: true, user: safeUser, token: `token_${user.id}_${Date.now()}` });
});

router.post('/logout', (req, res) => {
  res.json({ success: true });
});

module.exports = router;
