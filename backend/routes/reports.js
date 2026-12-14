const express = require('express');
const router = express.Router();
const { authenticateToken, requireRole } = require('../middleware/auth');
const store = require('../data/store');
const { getRawMaterial } = require('../data/rawMaterials');
const productsData = require('../data/products');

function computeHppForOrder(order) {
  return order.items.reduce((s, item) => {
    if (item.hpp !== undefined) return s + item.hpp * item.qty;
    const prod = productsData.getById(item.productId);
    if (!prod) return s;
    const variant = item.variant && prod.variants ? prod.variants.find(v => v.name === item.variant) : null;
    const recipe = variant ? variant.recipe : (prod.recipe || []);
    const hpp = recipe.reduce((rs, r) => {
      const rm = getRawMaterial(r.rawMaterialId);
      return rs + (rm ? rm.costPerUnit * r.qty : 0);
    }, 0);
    return s + hpp * item.qty;
  }, 0);
}

router.get('/summary', authenticateToken, requireRole('admin'), (req, res) => {
  const completedOrders = store.orders.filter(o => o.status === 'completed');
  const today = new Date().toISOString().split('T')[0];
  const todayOrders = completedOrders.filter(o => o.createdAt.startsWith(today));

  const totalRevenue  = completedOrders.reduce((s, o) => s + o.total, 0);
  const todayRevenue  = todayOrders.reduce((s, o) => s + o.total, 0);
  const totalHpp      = completedOrders.reduce((s, o) => s + (o.totalHpp || computeHppForOrder(o)), 0);
  const todayHpp      = todayOrders.reduce((s, o) => s + (o.totalHpp || computeHppForOrder(o)), 0);
  const grossProfit   = totalRevenue - totalHpp;
  const margin        = totalRevenue ? Math.round(grossProfit / totalRevenue * 100) : 0;

  const sales = {};
  completedOrders.forEach(o => o.items.forEach(i => {
    const key = i.variant ? `${i.name} (${i.variant})` : i.name;
    if (!sales[key]) sales[key] = { name: key, qty: 0, revenue: 0 };
    sales[key].qty += i.qty;
    sales[key].revenue += i.subtotal;
  }));

  const paymentBreakdown = {};
  completedOrders.forEach(o => {
    paymentBreakdown[o.paymentMethod] = (paymentBreakdown[o.paymentMethod] || 0) + o.total;
  });

  const rawMaterialsList = require('../data/rawMaterials').getAll();
  res.json({
    todayRevenue,
    todayTransactions: todayOrders.length,
    todayHpp,
    todayGrossProfit: todayRevenue - todayHpp,
    totalRevenue,
    totalTransactions: completedOrders.length,
    totalHpp,
    grossProfit,
    margin,
    avgOrderValue: completedOrders.length ? Math.round(totalRevenue / completedOrders.length) : 0,
    totalCustomers: store.customers.length,
    totalProducts: productsData.getAll().length,
    lowStockMaterials: rawMaterialsList.filter(m => m.stock > 0 && m.stock < m.minStock).length,
    outOfStockMaterials: rawMaterialsList.filter(m => m.stock <= 0).length,
    topProducts: Object.values(sales).sort((a, b) => b.qty - a.qty).slice(0, 5),
    paymentBreakdown,
  });
});

router.get('/daily', authenticateToken, requireRole('admin'), (req, res) => {
  const days = parseInt(req.query.days) || 7;
  const completedOrders = store.orders.filter(o => o.status === 'completed');
  const result = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    const label = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    const dayOrders = completedOrders.filter(o => o.createdAt.startsWith(dateStr));
    const revenue = dayOrders.reduce((s, o) => s + o.total, 0);
    const hpp = dayOrders.reduce((s, o) => s + (o.totalHpp || computeHppForOrder(o)), 0);
    result.push({ date: dateStr, label, revenue, hpp, grossProfit: revenue - hpp, transactions: dayOrders.length });
  }
  res.json(result);
});

module.exports = router;

