export const CALIBRATION_PRESETS = [
  {
    id: 'black_arabica',
    label: 'Kalibrasi Black (Arabica)',
    desc: '18g Arabica Argopuro + 60ml Air',
    recipe: [
      { rawMaterialId: 'rm-001', qty: 18 },
      { rawMaterialId: 'rm-041', qty: 60 },
    ],
  },
  {
    id: 'black_robusta',
    label: 'Kalibrasi Black (Robusta)',
    desc: '18g Robusta Hayati + 60ml Air',
    recipe: [
      { rawMaterialId: 'rm-002', qty: 18 },
      { rawMaterialId: 'rm-041', qty: 60 },
    ],
  },
  {
    id: 'white_fresh',
    label: 'Kalibrasi White (Freshmilk)',
    desc: '18g Arabica Argopuro + 120ml Freshmilk',
    recipe: [
      { rawMaterialId: 'rm-001', qty: 18 },
      { rawMaterialId: 'rm-003', qty: 120 },
    ],
  },
  {
    id: 'white_uht',
    label: 'Kalibrasi White (UHT)',
    desc: '18g Robusta Hayati + 120ml UHT Milk',
    recipe: [
      { rawMaterialId: 'rm-002', qty: 18 },
      { rawMaterialId: 'rm-004', qty: 120 },
    ],
  },
];

export function applyCustomizationsToRecipe(recipe, customizations = {}) {
  let r = (recipe || []).map(x => ({ ...x }));
  const SUGAR_IDS  = new Set(['rm-006', 'rm-007', 'rm-008', 'rm-009', 'rm-010']);
  const MILK_IDS   = new Set(['rm-003', 'rm-004', 'rm-005']);
  const OAT_ID     = 'rm-044';
  const COFFEE_IDS = new Set(['rm-001', 'rm-002']);

  const mult = Number(customizations?.recipeMultiplier);
  if (Number.isFinite(mult) && mult > 0 && mult !== 1) {
    r = r.map(x => ({ ...x, qty: Math.max(1, Math.round(x.qty * mult)) }));
  }

  const sugarScale = customizations?.sugarScale != null ? customizations.sugarScale : 1;
  if (sugarScale !== 1) {
    r = r.map(x => SUGAR_IDS.has(x.rawMaterialId) ? { ...x, qty: Math.round(x.qty * sugarScale) } : x);
  }
  if (customizations?.oatMilk && r.some(x => MILK_IDS.has(x.rawMaterialId))) {
    r = r.map(x => MILK_IDS.has(x.rawMaterialId) ? { ...x, rawMaterialId: OAT_ID } : x);
  }
  if (customizations?.extraShot) {
    const existingCoffee = r.find(x => COFFEE_IDS.has(x.rawMaterialId));
    const shotId = existingCoffee ? existingCoffee.rawMaterialId : 'rm-001';
    if (existingCoffee) {
      r = r.map(x => x.rawMaterialId === shotId ? { ...x, qty: x.qty + 7 } : x);
    } else {
      r = [...r, { rawMaterialId: shotId, qty: 7 }];
    }
  }
  return r.filter(x => x.qty > 0);
}

export function computeRecipeCost(recipe = [], rawMaterials = []) {
  return (recipe || []).reduce((sum, r) => {
    const rm = (rawMaterials || []).find(m => m.id === r.rawMaterialId);
    return sum + (rm ? (Number(rm.costPerUnit) || 0) * (Number(r.qty) || 0) : 0);
  }, 0);
}

export function computeHpp(product, variantName, rawMaterials, customizations = {}) {
  const variant = variantName && product.variants ? product.variants.find(v => v.name === variantName) : null;
  const baseRecipe = variant ? variant.recipe : (product.recipe || []);
  const recipe = applyCustomizationsToRecipe(baseRecipe, customizations);
  return computeRecipeCost(recipe, rawMaterials);
}

export function getMaxCraftableQty(product, variantName, rawMaterials, currentCart = [], allProducts = [], customizations = {}) {
  const variant = variantName && product.variants ? product.variants.find(v => v.name === variantName) : null;
  const baseRecipe = variant ? variant.recipe : (product.recipe || []);
  const recipe = applyCustomizationsToRecipe(baseRecipe, customizations);
  if (!recipe || recipe.length === 0) return 999;

  const cartUsage = {};
  currentCart.forEach(item => {
    const p = allProducts.find(pr => pr.id === item.productId);
    if (!p) return;
    const v = item.variant && p.variants ? p.variants.find(pv => pv.name === item.variant) : null;
    const itemRecipe = applyCustomizationsToRecipe(v ? v.recipe : (p.recipe || []), item.customizations);
    itemRecipe.forEach(ri => {
      cartUsage[ri.rawMaterialId] = (cartUsage[ri.rawMaterialId] || 0) + ri.qty * item.qty;
    });
  });

  let maxQty = Infinity;
  for (const r of recipe) {
    const rm = rawMaterials.find(m => m.id === r.rawMaterialId);
    if (!rm || r.qty === 0) continue;
    const possible = Math.floor(Math.max(0, rm.stock - (cartUsage[r.rawMaterialId] || 0)) / r.qty);
    if (possible < maxQty) maxQty = possible;
  }
  return maxQty === Infinity ? 999 : maxQty;
}

export function computeOrderDiscount(items = [], discount = null, customer = null, today = null) {
  if (!discount || discount.isActive === false) return 0;
  const dateStr = today || new Date().toISOString().split('T')[0];
  if (discount.startDate && discount.startDate > dateStr) return 0;
  if (discount.endDate && discount.endDate < dateStr) return 0;
  if (discount.memberOnly && !customer) return 0;

  const rawSubtotal = (items || []).reduce(
    (sum, i) => sum + (Number(i.subtotal) || (Number(i.price) || 0) * (Number(i.qty) || 1)),
    0
  );
  if ((Number(discount.minPurchase) || 0) > rawSubtotal) return 0;

  const eligibleItems = Array.isArray(discount.productIds) && discount.productIds.length > 0
    ? (items || []).filter(i => discount.productIds.includes(i.productId))
    : (items || []);
  const eligibleSubtotal = eligibleItems.reduce(
    (sum, i) => sum + (Number(i.subtotal) || (Number(i.price) || 0) * (Number(i.qty) || 1)),
    0
  );
  if (eligibleSubtotal <= 0) return 0;

  const val = Number(discount.value) || 0;
  if (val <= 0) return 0;
  if (discount.type === 'percent') {
    return Math.min(eligibleSubtotal, Math.round((eligibleSubtotal * val) / 100));
  }
  return Math.min(eligibleSubtotal, Math.round(val));
}

export function evaluateInternalUsagePolicy({
  type,
  shiftId,
  employeeId,
  existingUsages = [],
  staffMealQuota = 1,
  calibrationWarnLimit = 3,
}) {
  const safeQuota = Math.max(1, parseInt(staffMealQuota, 10) || 1);
  const safeCalLimit = Math.max(1, parseInt(calibrationWarnLimit, 10) || 3);
  const shiftUsages = (existingUsages || []).filter(
    u => u.shiftId === shiftId && u.status !== 'voided'
  );

  if (type === 'staff_meal') {
    const usedByEmp = shiftUsages.filter(
      u => u.type === 'staff_meal' && String(u.employeeId) === String(employeeId)
    ).length;
    if (usedByEmp >= safeQuota) {
      return {
        allowed: false,
        flagged: false,
        usedCount: usedByEmp,
        limit: safeQuota,
        reason: `Kuota jatah staf (${safeQuota}x per shift) untuk staf ini sudah terpakai.`,
      };
    }
    return {
      allowed: true,
      flagged: false,
      usedCount: usedByEmp + 1,
      limit: safeQuota,
      reason: null,
    };
  }

  if (type === 'calibration') {
    const usedCal = shiftUsages.filter(u => u.type === 'calibration').length;
    const nextCount = usedCal + 1;
    const flagged = nextCount > safeCalLimit;
    return {
      allowed: true,
      flagged,
      usedCount: nextCount,
      limit: safeCalLimit,
      reason: flagged
        ? `Melebihi batas wajar kalibrasi (${nextCount}/${safeCalLimit} kali dalam 1 shift)`
        : null,
    };
  }

  return { allowed: false, flagged: false, usedCount: 0, limit: 0, reason: 'Jenis pemakaian internal tidak valid.' };
}

export function verifyStaffClockIn({ employee, pin, dutyEmployeeIds = [] }) {
  if (!employee) {
    return { ok: false, reason: 'Data staf tidak ditemukan.' };
  }
  if (employee.status && employee.status !== 'active') {
    return { ok: false, reason: `Akun ${employee.name} sedang nonaktif.` };
  }
  if ((dutyEmployeeIds || []).map(String).includes(String(employee.id))) {
    return { ok: false, reason: `${employee.name} sudah tercatat absen masuk pada shift ini.` };
  }
  const cleanPin = String(pin || '').trim();
  if (!/^\d{4,6}$/.test(cleanPin)) {
    return { ok: false, reason: 'PIN absen harus berupa 4 hingga 6 digit angka.' };
  }
  const expectedPin = String(employee.pin || '').trim();
  if (!expectedPin) {
    return { ok: false, reason: `PIN pribadi untuk ${employee.name} belum diatur.` };
  }
  if (expectedPin !== cleanPin) {
    return { ok: false, reason: 'PIN tidak sesuai. Pastikan staf memasukkan PIN pribadinya sendiri.' };
  }
  return { ok: true, reason: null };
}

export function redeemLoyaltyPoints(balance, total, pointsValue = 1000) {
  const redeemed = Math.min(Math.max(0, balance), pointsValue > 0 ? Math.floor(total / pointsValue) : 0);
  return { redeemed, discount: redeemed * pointsValue, netTotal: Math.max(0, total - redeemed * pointsValue) };
}

export function expectedDrawerCash(orders, openingCash = 0) {
  return openingCash + orders.filter(o => o.status === 'completed').reduce((sum, order) => {
    if (order.paymentMethod === 'Tunai') return sum + order.total;
    return sum;
  }, 0);
}

export function reverseOrder(order, materials, customers, products) {
  const restoredMaterials = materials.map(material => {
    const restore = order.items.reduce((sum, item) => {
      const product = products.find(p => p.id === item.productId);
      if (!product) return sum;
      const variant = item.variant && product.variants ? product.variants.find(v => v.name === item.variant) : null;
      const recipe = applyCustomizationsToRecipe(variant ? variant.recipe : (product.recipe || []), item.customizations);
      return sum + recipe.filter(r => r.rawMaterialId === material.id).reduce((rs, r) => rs + r.qty * item.qty, 0);
    }, 0);
    return { ...material, stock: material.stock + restore };
  });
  const restoredCustomers = customers.map(customer => customer.id !== order.customerId ? customer : {
    ...customer,
    totalSpent: Math.max(0, customer.totalSpent - order.total),
    totalVisits: Math.max(0, customer.totalVisits - 1),
    loyaltyPoints: Math.max(0, customer.loyaltyPoints - (order.pointsEarned || 0) + (order.pointsRedeemed || 0)),
  });
  return { materials: restoredMaterials, customers: restoredCustomers };
}

const GENESIS = '0000000000000000000000000000000000000000000000000000000000000000';

export async function sha256Hex(str) {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  return GENESIS;
}

export async function verifyAuditChain(logs) {
  const sorted = [...logs].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  let prevHash = GENESIS;
  for (const entry of sorted) {
    if ((entry.prevHash || GENESIS) !== prevHash) {
      return { valid: false, checked: sorted.length, failing: entry.id, reason: 'prevHash tidak cocok' };
    }
    const payload = JSON.stringify({
      id: entry.id, actor: entry.actor, role: entry.role,
      event: entry.event, details: entry.details, createdAt: entry.createdAt,
      prevHash: entry.prevHash || GENESIS,
    });
    const recomputed = await sha256Hex(payload);
    if (recomputed !== entry.entryHash) {
      return { valid: false, checked: sorted.length, failing: entry.id, reason: 'entryHash tidak cocok' };
    }
    prevHash = entry.entryHash;
  }
  return { valid: true, checked: logs.length, failing: null, reason: null };
}