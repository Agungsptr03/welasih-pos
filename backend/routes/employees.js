const express = require('express');
const router = express.Router();
const { authenticateToken, requireRole } = require('../middleware/auth');
const { hashPassword } = require('../middleware/crypto');
const store = require('../data/store');
const { addAuditLog } = require('../data/store');

router.get('/', authenticateToken, requireRole('admin'), (req, res) => {
  res.json(store.employees.map(({ passwordHash: _, ...e }) => e));
});

router.post('/', authenticateToken, requireRole('admin'), (req, res) => {
  const { name, username, role, phone, email, password } = req.body;
  if (!name || !username || !password) return res.status(400).json({ error: 'Nama, username, dan password wajib diisi' });
  if (store.employees.find(e => e.username === username)) return res.status(400).json({ error: 'Username sudah digunakan' });
  const emp = {
    id: `emp-${Date.now()}`,
    name: String(name).slice(0, 100),
    username: String(username).slice(0, 50),
    passwordHash: hashPassword(String(password)),
    role: ['admin', 'cashier'].includes(role) ? role : 'cashier',
    phone: phone ? String(phone).slice(0, 20) : '',
    email: email ? String(email).slice(0, 100) : '',
    status: 'active',
    joinDate: new Date().toISOString().split('T')[0],
  };
  store.employees.push(emp);
  addAuditLog(req.user.username, req.user.role, 'EMPLOYEE_RBAC', `Karyawan "${name}" (${emp.role}) ditambahkan`);
  const { passwordHash: _, ...safe } = emp;
  res.status(201).json(safe);
});

router.put('/:id', authenticateToken, requireRole('admin'), (req, res) => {
  const emp = store.employees.find(e => e.id === req.params.id);
  if (!emp) return res.status(404).json({ error: 'Karyawan tidak ditemukan' });
  const { name, phone, email, role, status, password } = req.body;
  if (name !== undefined) emp.name = String(name).slice(0, 100);
  if (phone !== undefined) emp.phone = String(phone).slice(0, 20);
  if (email !== undefined) emp.email = String(email).slice(0, 100);
  if (role !== undefined && ['admin', 'cashier'].includes(role)) emp.role = role;
  if (status !== undefined && ['active', 'inactive'].includes(status)) emp.status = status;
  if (password) emp.passwordHash = hashPassword(String(password));
  addAuditLog(req.user.username, req.user.role, 'EMPLOYEE_RBAC', `Karyawan "${emp.name}" diperbarui`);
  const { passwordHash: _, ...safe } = emp;
  res.json(safe);
});

router.delete('/:id', authenticateToken, requireRole('admin'), (req, res) => {
  const idx = store.employees.findIndex(e => e.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Karyawan tidak ditemukan' });
  if (store.employees[idx].id === req.user.sub) return res.status(400).json({ error: 'Tidak dapat menghapus akun sendiri' });
  const name = store.employees[idx].name;
  store.employees.splice(idx, 1);
  addAuditLog(req.user.username, req.user.role, 'EMPLOYEE_RBAC', `Karyawan "${name}" dihapus`);
  res.json({ success: true });
});

module.exports = router;
