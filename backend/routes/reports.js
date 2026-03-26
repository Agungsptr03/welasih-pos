const express = require('express');
const router = express.Router();
const store = require('../data/store');

// GET /api/reports/summary - overall stats
router.get('/summary', (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  const todayOrders = store.orders.filter(o => o.createdAt.startsWith(today));
  const allOrders = store.orders;

  const totalRevenue = allOrders.reduce((s, o) => s + o.total, 0);
  const todayRevenue = todayOrders.reduce((s, o) => s + o.total, 0);
  const totalTransactions = allOrders.length;
  const todayTransactions = todayOrders.length;
  const avgOrderValue = totalTransactions ? Math.round(totalRevenue / totalTransactions) : 0;

  // Payment method breakdown
  const paymentBreakdown = {};
  allOrders.forEach(o => {
    paymentBreakdown[o.paymentMethod] = (paymentBreakdown[o.paymentMethod] || 0) + o.total;
  });

  // Top products
  const productSales = {};
  allOrders.forEach(o => {
    o.items.forEach(item => {
      if (!productSales[item.name]) productSales[item.name] = { qty: 0, revenue: 0 };
      productSales[item.name].qty += item.qty;
      productSales[item.name].revenue += item.subtotal;
    });
  });
  const topProducts = Object.entries(productSales)
    .map(([name, stats]) => ({ name, ...stats }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  res.json({
    totalRevenue, todayRevenue,
    totalTransactions, todayTransactions,
    avgOrderValue,
    totalCustomers: store.customers.length,
    totalProducts: store.products.length,
    lowStockProducts: store.products.filter(p => p.stock < 10).length,
    paymentBreakdown,
    topProducts,
  });
});

// GET /api/reports/daily?days=7 - daily revenue for chart
router.get('/daily', (req, res) => {
  const days = parseInt(req.query.days) || 7;
  const result = [];

  for (let d = days - 1; d >= 0; d--) {
    const date = new Date();
    date.setDate(date.getDate() - d);
    const dateStr = date.toISOString().split('T')[0];
    const dayOrders = store.orders.filter(o => o.createdAt.startsWith(dateStr));
    result.push({
      date: dateStr,
      label: date.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' }),
      revenue: dayOrders.reduce((s, o) => s + o.total, 0),
      transactions: dayOrders.length,
    });
  }
  res.json(result);
});

// GET /api/reports/settings
router.get('/settings', (req, res) => res.json(store.settings));
router.put('/settings', (req, res) => {
  Object.assign(store.settings, req.body);
  res.json(store.settings);
});

module.exports = router;
