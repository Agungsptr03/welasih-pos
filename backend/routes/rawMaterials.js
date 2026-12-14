const express = require('express');
const router = express.Router();
const { authenticateToken, requireRole } = require('../middleware/auth');
const rm = require('../data/rawMaterials');
const { addAuditLog, addStockMutation } = require('../data/store');

router.get('/', authenticateToken, (req, res) => {
  const all = rm.getAll();
  if (req.user.role !== 'admin') {
    return res.json(all.map(({ costPerUnit, ...safe }) => safe));
  }
  res.json(all);
});

router.put('/:id', authenticateToken, requireRole('admin'), (req, res) => {
  const { stock, minStock, costPerUnit, reason, notes } = req.body;
  const existing = rm.getRawMaterial(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Bahan baku tidak ditemukan' });
  const before = existing.stock;
  const updated = rm.updateRawMaterial(req.params.id, {
    ...(stock !== undefined && { stock: parseFloat(stock) }),
    ...(minStock !== undefined && { minStock: parseFloat(minStock) }),
    ...(costPerUnit !== undefined && { costPerUnit: parseFloat(costPerUnit) }),
  });
  if (stock !== undefined) {
    const delta = parseFloat(stock) - before;
    addStockMutation(
      existing.id, existing.name, before, parseFloat(stock), delta,
      reason || 'Koreksi Opname', notes || '', req.user.username
    );
    addAuditLog(req.user.username, req.user.role, 'STOCK_OPNAME',
      `Stok "${existing.name}" ${delta >= 0 ? '+' : ''}${delta.toFixed(1)} ${existing.unit} (${before} -> ${stock})`);
  }
  res.json(updated);
});

module.exports = router;
