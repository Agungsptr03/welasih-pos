const express = require('express');
const router = express.Router();
const store = require('../data/store');

// Points: 1 point = Rp 1.000 discount, earned: 1 point per Rp 10.000
const POINTS_VALUE = 1000;     // 1 poin = Rp 1.000 potongan
const POINTS_RATE  = 10000;    // Rp 10.000 belanja = 1 poin

router.get('/', (req, res) => {
  const { date, dateFrom, dateTo, limit } = req.query;
  let result = [...store.orders];
  if (date)     result = result.filter(o => o.createdAt.startsWith(date));
  if (dateFrom) result = result.filter(o => o.createdAt.split('T')[0] >= dateFrom);
  if (dateTo)   result = result.filter(o => o.createdAt.split('T')[0] <= dateTo);
  if (limit)    result = result.slice(-parseInt(limit));
  res.json(result.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
});

router.post('/', (req, res) => {
  const { items, paymentMethod, cashierId, cashierName, customerId, pointsRedeemed } = req.body;
  if (!items || items.length === 0) return res.status(400).json({ error: 'Pesanan tidak boleh kosong' });

  const ptsRedeemed = parseInt(pointsRedeemed) || 0;

  // Verify customer has enough points
  let customer = null;
  if (customerId) {
    customer = store.customers.find(c => c.id === customerId);
    if (ptsRedeemed > 0 && (!customer || customer.loyaltyPoints < ptsRedeemed)) {
      return res.status(400).json({ error: 'Poin tidak mencukupi' });
    }
  }

  // Calculate totals — subtotal from items already includes product discounts
  const subtotal = items.reduce((s, i) => s + i.subtotal, 0);
  const itemDiscount = items.reduce((s, i) => s + ((i.discountAmount || 0) * i.qty), 0);
  const pointsDiscount = ptsRedeemed * POINTS_VALUE;
  const totalDiscount = itemDiscount + pointsDiscount;
  const taxRate = store.settings.taxRate / 100;
  const tax = Math.round(subtotal * taxRate);
  const total = Math.max(0, subtotal + tax - pointsDiscount);

  const id = ++store.nextId.orders;
  const order = {
    id,
    items,
    subtotal,
    discount: totalDiscount,
    itemDiscount,
    pointsRedeemed: ptsRedeemed,
    pointsDiscount,
    tax,
    total,
    paymentMethod: paymentMethod || 'Tunai',
    cashierId,
    cashierName,
    customerId: customerId || null,
    customerName: customer?.name || null,
    createdAt: new Date().toISOString(),
    status: 'completed',
    receiptNo: `WLS-${String(id).padStart(5, '0')}`,
  };

  // Deduct stock
  items.forEach(item => {
    const prod = store.products.find(p => p.id === item.productId);
    if (prod) prod.stock = Math.max(0, prod.stock - item.qty);
  });

  // Update customer stats & points
  if (customer) {
    customer.totalVisits++;
    customer.totalSpent += total;
    const earnedPoints = Math.floor(total / POINTS_RATE);
    customer.loyaltyPoints = Math.max(0, customer.loyaltyPoints - ptsRedeemed) + earnedPoints;
    order.pointsEarned = earnedPoints;
  }

  store.orders.push(order);
  res.status(201).json(order);
});

module.exports = router;
