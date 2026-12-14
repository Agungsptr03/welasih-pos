const express = require('express');
const router = express.Router();
const { authenticateToken, requireRole } = require('../middleware/auth');
const store = require('../data/store');

router.get('/', authenticateToken, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.json(store.customers.map(({ totalSpent, ...safe }) => safe));
  }
  res.json(store.customers);
});

router.post('/', authenticateToken, (req, res) => {
  const { name, phone, email } = req.body;
  if (!name || !String(name).trim()) return res.status(400).json({ error: 'Nama pelanggan wajib diisi' });
  const cleanPhone = phone ? String(phone).replace(/[^\d+]/g, '').slice(0, 20) : '';
  if (!cleanPhone) return res.status(400).json({ error: 'Nomor HP wajib diisi untuk registrasi member' });
  if (store.customers.some(c => c.phone && c.phone.replace(/\D/g, '') === cleanPhone.replace(/\D/g, ''))) {
    return res.status(400).json({ error: 'Nomor HP sudah terdaftar sebagai member' });
  }
  const customer = {
    id: `cust-${Date.now()}`,
    name: String(name).trim().slice(0, 100),
    phone: cleanPhone,
    email: email ? String(email).trim().slice(0, 100) : '',
    totalVisits: 0,
    totalSpent: 0,
    loyaltyPoints: 0,
    joinDate: new Date().toISOString().split('T')[0],
  };
  store.customers.push(customer);
  store.addAuditLog(req.user.username, req.user.role, 'MEMBER_REGISTER', `Member baru "${customer.name}" (${customer.phone}) didaftarkan`);
  if (req.user.role !== 'admin') {
    const { totalSpent, ...safe } = customer;
    return res.status(201).json(safe);
  }
  res.status(201).json(customer);
});

router.put('/:id', authenticateToken, requireRole('admin'), (req, res) => {
  const c = store.customers.find(x => x.id === req.params.id);
  if (!c) return res.status(404).json({ error: 'Pelanggan tidak ditemukan' });
  const { name, phone, email } = req.body;
  if (name !== undefined) c.name = String(name).trim().slice(0, 100);
  if (phone !== undefined) c.phone = String(phone).trim().slice(0, 20);
  if (email !== undefined) c.email = String(email).trim().slice(0, 100);
  res.json(c);
});

router.delete('/:id', authenticateToken, requireRole('admin'), (req, res) => {
  const idx = store.customers.findIndex(c => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Pelanggan tidak ditemukan' });
  store.customers.splice(idx, 1);
  res.json({ success: true });
});

module.exports = router;
