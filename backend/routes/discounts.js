const express = require('express');
const router = express.Router();
const { authenticateToken, requireRole } = require('../middleware/auth');
const store = require('../data/store');
const { addAuditLog } = require('../data/store');

router.get('/', authenticateToken, (req, res) => {
  res.json(store.discounts);
});

router.get('/active', authenticateToken, (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  res.json(store.discounts.filter(d => d.isActive && d.startDate <= today && d.endDate >= today));
});

router.post('/', authenticateToken, requireRole('admin'), (req, res) => {
  const { name, type, value, memberOnly, minPurchase, productIds, startDate, endDate } = req.body;
  if (!name || !type || value === undefined) return res.status(400).json({ error: 'Nama, tipe, dan nilai wajib diisi' });
  if (!['percent', 'fixed'].includes(type)) return res.status(400).json({ error: 'Tipe harus percent atau fixed' });
  const disc = {
    id: `disc-${Date.now()}`,
    name: String(name).slice(0, 100),
    type,
    value: parseFloat(value),
    memberOnly: Boolean(memberOnly),
    minPurchase: parseFloat(minPurchase) || 0,
    productIds: Array.isArray(productIds) ? productIds : [],
    startDate: String(startDate || new Date().toISOString().split('T')[0]),
    endDate: String(endDate || new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0]),
    isActive: true,
    createdAt: new Date().toISOString(),
    createdBy: req.user.username,
  };
  store.discounts.push(disc);
  addAuditLog(req.user.username, req.user.role, 'DISCOUNT', `Diskon "${name}" ditambahkan`);
  res.status(201).json(disc);
});

router.put('/:id', authenticateToken, requireRole('admin'), (req, res) => {
  const disc = store.discounts.find(d => d.id === req.params.id);
  if (!disc) return res.status(404).json({ error: 'Diskon tidak ditemukan' });
  const { name, type, value, memberOnly, minPurchase, productIds, startDate, endDate, isActive } = req.body;
  if (name !== undefined) disc.name = String(name).slice(0, 100);
  if (type !== undefined && ['percent', 'fixed'].includes(type)) disc.type = type;
  if (value !== undefined) disc.value = parseFloat(value);
  if (memberOnly !== undefined) disc.memberOnly = Boolean(memberOnly);
  if (minPurchase !== undefined) disc.minPurchase = parseFloat(minPurchase);
  if (productIds !== undefined) disc.productIds = Array.isArray(productIds) ? productIds : [];
  if (startDate !== undefined) disc.startDate = String(startDate);
  if (endDate !== undefined) disc.endDate = String(endDate);
  if (isActive !== undefined) disc.isActive = Boolean(isActive);
  addAuditLog(req.user.username, req.user.role, 'DISCOUNT', `Diskon "${disc.name}" diperbarui`);
  res.json(disc);
});

router.delete('/:id', authenticateToken, requireRole('admin'), (req, res) => {
  const idx = store.discounts.findIndex(d => d.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Diskon tidak ditemukan' });
  const name = store.discounts[idx].name;
  store.discounts.splice(idx, 1);
  addAuditLog(req.user.username, req.user.role, 'DISCOUNT', `Diskon "${name}" dihapus`);
  res.json({ success: true });
});

module.exports = router;
