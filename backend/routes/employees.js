const express = require('express');
const router = express.Router();
const store = require('../data/store');

router.get('/', (req, res) => res.json(store.employees));

router.post('/', (req, res) => {
  const { name, username, role, phone, email } = req.body;
  if (!name || !username) return res.status(400).json({ error: 'Nama dan username wajib diisi' });
  if (store.employees.find(e => e.username === username)) return res.status(400).json({ error: 'Username sudah digunakan' });
  const employee = {
    id: ++store.nextId.employees,
    name, username, role: role || 'cashier',
    phone: phone || '', email: email || '',
    status: 'active', joinDate: new Date().toISOString().split('T')[0],
  };
  store.employees.push(employee);
  store.users.push({ id: employee.id + 100, username, password: 'password123', name, role: role || 'cashier' });
  res.status(201).json(employee);
});

router.put('/:id', (req, res) => {
  const idx = store.employees.findIndex(e => e.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'Karyawan tidak ditemukan' });
  store.employees[idx] = { ...store.employees[idx], ...req.body, id: store.employees[idx].id };
  res.json(store.employees[idx]);
});

router.delete('/:id', (req, res) => {
  const idx = store.employees.findIndex(e => e.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'Karyawan tidak ditemukan' });
  store.employees.splice(idx, 1);
  res.json({ success: true });
});

module.exports = router;
