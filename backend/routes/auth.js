const express = require('express');
const router = express.Router();
const { hashPassword, verifyPassword, signToken } = require('../middleware/crypto');
const { JWT_SECRET } = require('../middleware/auth');
const { loginLimiter } = require('../middleware/rateLimiter');
const store = require('../data/store');

router.post('/login', loginLimiter, (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Username dan password wajib diisi' });
  const emp = store.employees.find(e => e.username === username && e.status === 'active');
  if (!emp || !verifyPassword(password, emp.passwordHash)) {
    return res.status(401).json({ error: 'Username atau password salah' });
  }
  const token = signToken({ sub: emp.id, role: emp.role, name: emp.name, username: emp.username }, JWT_SECRET);
  const { passwordHash: _, ...safeEmp } = emp;
  store.addAuditLog(emp.username, emp.role, 'AUTH', `Login berhasil dari ${req.ip}`);
  res.json({ success: true, user: safeEmp, token });
});

router.post('/logout', (req, res) => {
  res.json({ success: true });
});

module.exports = router;
