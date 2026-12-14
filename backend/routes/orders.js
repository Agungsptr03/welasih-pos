const express = require('express');
const router = express.Router();
const { authenticateToken, requireRole } = require('../middleware/auth');
const store = require('../data/store');
const { getRawMaterial, updateRawMaterial } = require('../data/rawMaterials');
const productsData = require('../data/products');
const cupSizeConfig = require('../data/cupSizeConfig');

const { normalizeCupSize, scaleRecipeForCupSize } = cupSizeConfig;
const checkIsDrink = typeof cupSizeConfig.isDrinkCategory === 'function'
  ? cupSizeConfig.isDrinkCategory
  : (cat) => ['Signature', 'Kopi', 'Non-Kopi'].includes(String(cat || '').trim());

const ALLOWED_PAYMENTS = new Set(['Tunai', 'QRIS', 'EDC', 'Tunai+QRIS', 'Tunai+EDC']);
const SUGAR_IDS  = new Set(['rm-006', 'rm-007', 'rm-008', 'rm-009', 'rm-010']);
const MILK_IDS   = new Set(['rm-003', 'rm-004', 'rm-005']);
const COFFEE_IDS = new Set(['rm-001', 'rm-002']);
const DEFAULT_PACKAGING_FEE = 2000;

function safePositiveInt(val) {
  const n = parseInt(val, 10);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function resolvePackagingUnitFee(settings) {
  const raw = settings && settings.takeawayPackagingFee;
  if (raw === undefined || raw === null || raw === '') return DEFAULT_PACKAGING_FEE;
  const num = Number(raw);
  if (!Number.isFinite(num)) return DEFAULT_PACKAGING_FEE;
  return Math.max(0, Math.min(100000, Math.round(num)));
}

function resolveItemRecipe(prod, variantName, customizations = {}) {
  const variant = variantName && prod.variants ? prod.variants.find(v => v.name === variantName) : null;
  let r = (variant ? variant.recipe : (prod.recipe || [])).map(x => ({ ...x }));
  const scale = customizations && customizations.sugarScale != null ? Number(customizations.sugarScale) : 1;
  if (scale !== 1 && Number.isFinite(scale) && scale >= 0 && scale <= 2) {
    r = r.map(x => SUGAR_IDS.has(x.rawMaterialId) ? { ...x, qty: Math.round(x.qty * scale) } : x);
  }
  if (customizations && customizations.oatMilk && r.some(x => MILK_IDS.has(x.rawMaterialId))) {
    r = r.map(x => MILK_IDS.has(x.rawMaterialId) ? { ...x, rawMaterialId: 'rm-044' } : x);
  }
  if (customizations && customizations.extraShot) {
    const existing = r.find(x => COFFEE_IDS.has(x.rawMaterialId));
    const shotId = existing ? existing.rawMaterialId : 'rm-001';
    if (existing) r = r.map(x => x.rawMaterialId === shotId ? { ...x, qty: x.qty + 7 } : x);
    else r.push({ rawMaterialId: shotId, qty: 7 });
  }
  return r.filter(x => x.qty > 0);
}

function resolveServerPrice(prod, variantName, customizations, cupSizeMeta) {
  const variant = variantName && prod.variants ? prod.variants.find(v => v.name === variantName) : null;
  let price = variant ? variant.price : prod.price;
  if (customizations && customizations.oatMilk) price += 6000;
  if (customizations && customizations.extraShot) price += 5000;
  if (cupSizeMeta && cupSizeMeta.applicable && cupSizeMeta.priceDelta > 0) price += cupSizeMeta.priceDelta;
  return Math.round(price);
}

function computeItemHpp(prod, variantName, customizations, recipe) {
  return recipe.reduce((s, r) => {
    const mat = getRawMaterial(r.rawMaterialId);
    return s + (mat ? mat.costPerUnit * r.qty : 0);
  }, 0);
}

function deductBomStock(items) {
  items.forEach(item => {
    const prod = productsData.getById(item.productId);
    if (!prod) return;
    const baseRecipe = resolveItemRecipe(prod, item.variant, item.customizations);
    const cupSizeMeta = normalizeCupSize(item.cupSize, prod.category, prod);
    const recipe = scaleRecipeForCupSize(baseRecipe, cupSizeMeta);
    recipe.forEach(r => {
      const mat = getRawMaterial(r.rawMaterialId);
      if (mat) updateRawMaterial(r.rawMaterialId, { stock: Math.max(0, mat.stock - r.qty * item.qty) });
    });
  });
}

function restoreBomStock(items) {
  items.forEach(item => {
    const prod = productsData.getById(item.productId);
    if (!prod) return;
    const baseRecipe = resolveItemRecipe(prod, item.variant, item.customizations);
    const cupSizeMeta = normalizeCupSize(item.cupSize, prod.category, prod);
    const recipe = scaleRecipeForCupSize(baseRecipe, cupSizeMeta);
    recipe.forEach(r => {
      const mat = getRawMaterial(r.rawMaterialId);
      if (mat) updateRawMaterial(r.rawMaterialId, { stock: mat.stock + r.qty * item.qty });
    });
  });
}

router.get('/', authenticateToken, (req, res) => {
  const { date, dateFrom, dateTo, limit } = req.query;
  let result = [...store.orders];
  if (date) result = result.filter(o => o.createdAt.startsWith(date));
  if (dateFrom) result = result.filter(o => o.createdAt.split('T')[0] >= dateFrom);
  if (dateTo) result = result.filter(o => o.createdAt.split('T')[0] <= dateTo);
  result.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  if (limit) result = result.slice(0, parseInt(limit, 10));
  res.json(result);
});

router.post('/', authenticateToken, (req, res) => {
  const {
    items, paymentMethod, customerId, pointsRedeemed, orderType,
    cashAmount, qrisAmount, edcBank, edcApproval, tableTag, discountId,
  } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Pesanan tidak boleh kosong' });
  }

  const normalizedOrderType = String(orderType || 'Dine-in').trim().slice(0, 20) || 'Dine-in';
  const normalizedItems = [];
  let takeawayBarQty = 0;
  let takeawayKitchenQty = 0;

  for (const raw of items) {
    const qty = safePositiveInt(raw.qty);
    if (qty === null) return res.status(400).json({ error: 'Item qty harus bilangan bulat positif' });

    const prod = productsData.getById(String(raw.productId || ''));
    if (!prod) return res.status(400).json({ error: `Produk ${raw.productId} tidak ditemukan` });

    const variantName = raw.variant ? String(raw.variant).slice(0, 30) : null;
    if (variantName && prod.variants && !prod.variants.find(v => v.name === variantName)) {
      return res.status(400).json({ error: `Varian ${variantName} tidak valid untuk produk ${prod.name}` });
    }

    const customizations = raw.customizations && typeof raw.customizations === 'object' ? raw.customizations : {};
    const cupSizeRaw = raw.cupSize && String(raw.cupSize).trim().toLowerCase() === 'big' ? 'big' : 'regular';
    const cupSizeMeta = normalizeCupSize(cupSizeRaw, prod.category, prod);

    const serverPrice = resolveServerPrice(prod, variantName, customizations, cupSizeMeta);
    const baseRecipe = resolveItemRecipe(prod, variantName, customizations);
    const scaledRecipe = scaleRecipeForCupSize(baseRecipe, cupSizeMeta);
    const hpp = computeItemHpp(prod, variantName, customizations, scaledRecipe);

    const rawFulfillment = raw.fulfillmentType ? String(raw.fulfillmentType).trim() : normalizedOrderType;
    const fulfillmentType = rawFulfillment.toLowerCase().includes('take') ? 'Takeaway' : 'Dine-in';
    if (fulfillmentType === 'Takeaway') {
      if (checkIsDrink(prod.category)) takeawayBarQty += qty;
      else takeawayKitchenQty += qty;
    }

    const mods = Array.isArray(raw.mods) ? raw.mods.slice(0, 6).map(m => String(m).slice(0, 40)) : [];

    normalizedItems.push({
      productId: prod.id,
      name: prod.name,
      category: prod.category,
      variant: variantName,
      cupSize: cupSizeMeta.id,
      fulfillmentType,
      price: serverPrice,
      qty,
      subtotal: serverPrice * qty,
      discountAmount: 0,
      hpp: Math.round(hpp),
      customizations,
      mods,
      note: raw.note ? String(raw.note).slice(0, 90) : '',
    });
  }

  const method = ALLOWED_PAYMENTS.has(paymentMethod) ? paymentMethod : 'Tunai';
  const ptsRedeemed = Math.max(0, parseInt(pointsRedeemed, 10) || 0);
  let customer = null;
  if (customerId) {
    customer = store.customers.find(c => c.id === customerId);
    if (ptsRedeemed > 0 && (!customer || customer.loyaltyPoints < ptsRedeemed)) {
      return res.status(400).json({ error: 'Poin tidak mencukupi' });
    }
  }

  let appliedDiscount = null;
  if (discountId) {
    const disc = store.discounts.find(d => d.id === discountId && d.isActive);
    if (disc) {
      const today = new Date().toISOString().split('T')[0];
      const valid = (!disc.startDate || disc.startDate <= today) &&
                    (!disc.endDate   || disc.endDate   >= today);
      if (valid && (!disc.memberOnly || customer)) appliedDiscount = disc;
    }
  }

  const subtotal = normalizedItems.reduce((s, i) => s + i.subtotal, 0);

  let promoDiscount = 0;
  if (appliedDiscount) {
    if ((appliedDiscount.minPurchase || 0) <= subtotal) {
      promoDiscount = appliedDiscount.type === 'percent'
        ? Math.round((subtotal * appliedDiscount.value) / 100)
        : Math.min(appliedDiscount.value, subtotal);
    }
  }

  const packagingFeePerUnit = resolvePackagingUnitFee(store.settings);
  const packagingQty = takeawayBarQty + takeawayKitchenQty;
  const packagingFee = packagingQty * packagingFeePerUnit;

  const taxRate = Number(store.settings.taxRate) || 0;
  const tax = Math.round(subtotal * (taxRate / 100));
  const maxRedeemable = Math.max(0, subtotal - promoDiscount);
  const ptVal = store.settings.pointsValue || store.POINTS_VALUE;
  const cappedPts = Math.min(ptsRedeemed, Math.floor(maxRedeemable / ptVal));
  const pointsDiscount = cappedPts * ptVal;
  const totalDiscount = promoDiscount + pointsDiscount;
  const total = Math.max(0, subtotal + tax - totalDiscount + packagingFee);
  const totalHpp = normalizedItems.reduce((s, i) => s + i.hpp * i.qty, 0);

  let cashAmt = total;
  let qrisAmt = 0;
  if (method === 'QRIS') { cashAmt = 0; qrisAmt = total; }
  else if (method === 'EDC') { cashAmt = 0; }
  else if (method === 'Tunai+QRIS') {
    qrisAmt = Number.isFinite(Number(qrisAmount)) ? Math.max(0, Math.min(total, Number(qrisAmount))) : Math.round(total / 2);
    cashAmt = Math.max(0, total - qrisAmt);
  } else if (method === 'Tunai+EDC') {
    cashAmt = Number.isFinite(Number(cashAmount)) ? Math.max(0, Math.min(total, Number(cashAmount))) : Math.round(total / 2);
  }

  const id = `ORD-${String(++store.nextIds.order).padStart(5, '0')}`;
  const order = {
    id,
    items: normalizedItems,
    subtotal,
    markup: 0,
    discount: totalDiscount,
    promoDiscount,
    discountId: appliedDiscount ? appliedDiscount.id : null,
    discountName: appliedDiscount ? appliedDiscount.name : null,
    pointsRedeemed: cappedPts,
    pointsDiscount,
    packagingFeePerUnit,
    packagingQty,
    packagingFee,
    takeawayBarQty,
    takeawayKitchenQty,
    tax,
    total,
    totalHpp,
    paymentMethod: method,
    cashAmount: cashAmt,
    qrisAmount: qrisAmt,
    edcBank: edcBank ? String(edcBank).slice(0, 20) : null,
    edcApproval: edcApproval ? String(edcApproval).slice(0, 16) : null,
    tableTag: tableTag ? String(tableTag).slice(0, 20) : null,
    orderType: normalizedOrderType,
    cashierId: req.user.sub,
    cashierName: req.user.name,
    customerId: customerId || null,
    customerName: customer?.name || null,
    pointsEarned: customer ? Math.floor(total / (store.settings.pointsRate || store.POINTS_RATE)) : 0,
    createdAt: new Date().toISOString(),
    status: 'completed',
    receiptNo: id,
  };

  deductBomStock(normalizedItems);

  if (customer) {
    customer.totalVisits++;
    customer.totalSpent += total;
    customer.loyaltyPoints = Math.max(0, customer.loyaltyPoints - cappedPts) + order.pointsEarned;
  }

  store.orders.push(order);
  store.addAuditLog(req.user.username, req.user.role, 'ORDER_CREATED', `Order ${id} dibuat (${method})`);
  res.status(201).json(order);
});

router.post('/:id/void', authenticateToken, requireRole('admin'), (req, res) => {
  const order = store.orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order tidak ditemukan' });
  if (order.status === 'voided') return res.status(400).json({ error: 'Order sudah divoid' });

  const { reason } = req.body;
  if (!reason || !String(reason).trim()) return res.status(400).json({ error: 'Alasan void wajib diisi' });

  order.status = 'voided';
  order.voidReason = String(reason).slice(0, 200);
  order.voidedAt = new Date().toISOString();
  order.voidedBy = req.user.username;

  restoreBomStock(order.items);

  if (order.customerId) {
    const customer = store.customers.find(c => c.id === order.customerId);
    if (customer) {
      customer.totalSpent = Math.max(0, customer.totalSpent - order.total);
      customer.totalVisits = Math.max(0, customer.totalVisits - 1);
      customer.loyaltyPoints = Math.max(0, customer.loyaltyPoints - order.pointsEarned + order.pointsRedeemed);
    }
  }

  store.addAuditLog(req.user.username, req.user.role, 'ORDER_VOID', `Order ${order.id} divoid. Alasan: ${order.voidReason}`);
  res.json(order);
});

module.exports = router;