const express = require('express');
const router = express.Router();
const store = require('../data/store');

router.get('/', (req, res) => res.json(store.customers));

router.post('/', (req, res) => {
  const { name, phone, email, address } = req.body;
  if (!name) return res.status(400).json({ error: 'Nama wajib diisi' });
  const customer = {
    id: ++store.nextId.customers,
    name, phone: phone || '', email: email || '', address: address || '',
    totalVisits: 0, totalSpent: 0, loyaltyPoints: 0,
    joinDate: new Date().toISOString().split('T')[0],
  };
  store.customers.push(customer);
  res.status(201).json(customer);
});

router.put('/:id', (req, res) => {
  const idx = store.customers.findIndex(c => c.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'Pelanggan tidak ditemukan' });
  store.customers[idx] = { ...store.customers[idx], ...req.body, id: store.customers[idx].id };
  res.json(store.customers[idx]);
});

router.delete('/:id', (req, res) => {
  const idx = store.customers.findIndex(c => c.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'Pelanggan tidak ditemukan' });
  store.customers.splice(idx, 1);
  res.json({ success: true });
});

module.exports = router;
