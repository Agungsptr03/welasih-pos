const express = require('express');
const router = express.Router();
const store = require('../data/store');

// GET all discounts (admin)
router.get('/', (req, res) => res.json(store.discounts));

// GET only active discounts (used by Kasir)
router.get('/active', (req, res) => {
  const now = new Date().toISOString().split('T')[0];
  const active = store.discounts.filter(d => d.isActive && d.startDate <= now && d.endDate >= now);
  res.json(active);
});

// POST create discount
router.post('/', (req, res) => {
  const { name, type, value, productIds, startDate, endDate } = req.body;
  if (!name || !type || !value || !startDate || !endDate) {
    return res.status(400).json({ error: 'Nama, tipe, nilai, tanggal mulai, dan tanggal selesai wajib diisi' });
  }
  if (new Date(startDate) > new Date(endDate)) {
    return res.status(400).json({ error: 'Tanggal mulai tidak boleh setelah tanggal selesai' });
  }
  const discount = {
    id: ++store.nextId.discounts,
    name,
    type, // 'percent' | 'fixed'
    value: parseFloat(value),
    productIds: productIds || [], // empty = berlaku untuk semua produk
    startDate,
    endDate,
    isActive: true,
    createdAt: new Date().toISOString(),
  };
  store.discounts.push(discount);
  res.status(201).json(discount);
});

// PUT update discount
router.put('/:id', (req, res) => {
  const idx = store.discounts.findIndex(d => d.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'Diskon tidak ditemukan' });
  store.discounts[idx] = { ...store.discounts[idx], ...req.body, id: store.discounts[idx].id };
  res.json(store.discounts[idx]);
});

// DELETE
router.delete('/:id', (req, res) => {
  const idx = store.discounts.findIndex(d => d.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'Diskon tidak ditemukan' });
  store.discounts.splice(idx, 1);
  res.json({ success: true });
});

module.exports = router;
