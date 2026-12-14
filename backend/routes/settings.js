const express = require('express');
const router = express.Router();
const { authenticateToken, requireRole } = require('../middleware/auth');
const store = require('../data/store');

const DEFAULT_PACKAGING_FEE = 2000;

function normalizePackagingFee(rawValue, fallback = DEFAULT_PACKAGING_FEE) {
  if (rawValue === '' || rawValue === null || rawValue === undefined) {
    return fallback;
  }
  const num = Number(rawValue);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100000, Math.round(num)));
}

router.get('/', authenticateToken, (req, res) => {
  res.json({
    takeawayPackagingFee: DEFAULT_PACKAGING_FEE,
    ...store.settings,
  });
});

router.put('/', authenticateToken, requireRole('admin'), (req, res) => {
  const {
    businessName,
    address,
    phone,
    taxRate,
    serviceCharge,
    gofoodMarkup,
    receiptFooter,
    enableTableNumber,
    pointsValue,
    takeawayPackagingFee,
  } = req.body;

  if (businessName !== undefined) store.settings.businessName = String(businessName).slice(0, 100);
  if (address !== undefined) store.settings.address = String(address).slice(0, 200);
  if (phone !== undefined) store.settings.phone = String(phone).slice(0, 30);
  if (taxRate !== undefined) store.settings.taxRate = Math.max(0, Math.min(50, parseFloat(taxRate)));
  if (serviceCharge !== undefined) store.settings.serviceCharge = Math.max(0, Math.min(50, parseFloat(serviceCharge)));
  if (gofoodMarkup !== undefined) store.settings.gofoodMarkup = Math.max(0, Math.min(50, parseFloat(gofoodMarkup)));
  if (receiptFooter !== undefined) store.settings.receiptFooter = String(receiptFooter).slice(0, 300);
  if (enableTableNumber !== undefined) store.settings.enableTableNumber = Boolean(enableTableNumber);
  if (pointsValue !== undefined) {
    const pv = Number(pointsValue);
    if (Number.isFinite(pv) && pv > 0) store.settings.pointsValue = Math.round(pv);
  }
  if (takeawayPackagingFee !== undefined) {
    const currentFee = normalizePackagingFee(store.settings.takeawayPackagingFee, DEFAULT_PACKAGING_FEE);
    store.settings.takeawayPackagingFee = normalizePackagingFee(takeawayPackagingFee, currentFee);
  }

  res.json({
    takeawayPackagingFee: DEFAULT_PACKAGING_FEE,
    ...store.settings,
  });
});

module.exports = router;