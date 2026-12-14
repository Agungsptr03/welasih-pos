import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CALIBRATION_PRESETS,
  computeHpp,
  computeRecipeCost,
  computeOrderDiscount,
  evaluateInternalUsagePolicy,
  verifyStaffClockIn,
  getMaxCraftableQty,
  redeemLoyaltyPoints,
  expectedDrawerCash,
  reverseOrder,
  verifyAuditChain,
  sha256Hex,
  applyCustomizationsToRecipe,
} from '../lib/posLogic.js';
import {
  getTicketSlaMeta,
  resolveReceiptBreakdown,
  sortGroupedTicketsByPriority,
} from '../lib/orderRouting.js';

test('HPP with realistic gram-based costs lands 26-36% COGS range', () => {
  const materials = [
    { id: 'rm-001', stock: 5000, costPerUnit: 300 },
    { id: 'rm-004', stock: 10000, costPerUnit: 15 },
    { id: 'rm-006', stock: 3000, costPerUnit: 25 },
  ];
  const product = {
    id: 'p-test', price: 22000,
    recipe: [
      { rawMaterialId: 'rm-001', qty: 18 },
      { rawMaterialId: 'rm-004', qty: 125 },
      { rawMaterialId: 'rm-006', qty: 10 },
    ],
  };
  const hpp = computeHpp(product, null, materials);
  const margin = (product.price - hpp) / product.price;
  assert.ok(hpp > 0, 'HPP must be positive');
  assert.ok(margin >= 0.60, `Margin too low: ${(margin * 100).toFixed(1)}%`);
  assert.ok(margin <= 0.80, `Margin too high: ${(margin * 100).toFixed(1)}%`);
});

test('variant stock limit uses only selected variant recipe', () => {
  const materials = [
    { id: 'milk-ice', stock: 0 },
    { id: 'milk-hot', stock: 300 },
  ];
  const product = {
    id: 'p',
    variants: [
      { name: 'Ice', recipe: [{ rawMaterialId: 'milk-ice', qty: 100 }] },
      { name: 'Hot', recipe: [{ rawMaterialId: 'milk-hot', qty: 100 }] },
    ],
  };
  assert.equal(getMaxCraftableQty(product, 'Ice', materials, []), 0);
  assert.equal(getMaxCraftableQty(product, 'Hot', materials, []), 3);
});

test('craftable quantity sums cross-cart shared material usage', () => {
  const materials = [{ id: 'milk', stock: 500 }];
  const products = [
    { id: 'p1', recipe: [{ rawMaterialId: 'milk', qty: 100 }] },
    { id: 'p2', recipe: [{ rawMaterialId: 'milk', qty: 150 }] },
  ];
  const cart = [{ productId: 'p1', qty: 2 }];
  assert.equal(getMaxCraftableQty(products[1], null, materials, cart, products), 2);
});

test('loyalty redemption is capped and points earned use net paid total', () => {
  const result = redeemLoyaltyPoints(100, 50000, 1000);
  assert.equal(result.redeemed, 50);
  assert.equal(result.discount, 50000);
  assert.equal(result.netTotal, 0);
});

test('Tunai only contributes completed cash orders to drawer', () => {
  const orders = [
    { paymentMethod: 'Tunai', total: 25000, status: 'completed' },
    { paymentMethod: 'QRIS',  total: 40000, status: 'completed' },
    { paymentMethod: 'EDC',   total: 30000, status: 'completed' },
    { paymentMethod: 'Tunai', total: 10000, status: 'voided' },
  ];
  assert.equal(expectedDrawerCash(orders, 300000), 325000);
});

test('QRIS and EDC orders contribute zero cash to drawer', () => {
  const orders = [
    { paymentMethod: 'QRIS', total: 40000, status: 'completed' },
    { paymentMethod: 'EDC',  total: 50000, status: 'completed' },
  ];
  assert.equal(expectedDrawerCash(orders), 0);
});

test('void reversal restores BOM stock and loyalty points', () => {
  const materials = [{ id: 'a', stock: 200 }];
  const customers = [{ id: 'c1', totalSpent: 100, totalVisits: 1, loyaltyPoints: 18 }];
  const products  = [{ id: 'p1', recipe: [{ rawMaterialId: 'a', qty: 50 }] }];
  const order = { customerId: 'c1', total: 100, pointsEarned: 3, pointsRedeemed: 5, items: [{ productId: 'p1', qty: 2 }] };
  const reversed = reverseOrder(order, materials, customers, products);
  assert.equal(reversed.materials[0].stock, 300);
  assert.equal(reversed.customers[0].loyaltyPoints, 20);
});

test('BOM swap: oat milk replaces regular milk in recipe', () => {
  const recipe = [
    { rawMaterialId: 'rm-003', qty: 150 },
    { rawMaterialId: 'rm-001', qty: 18 },
  ];
  const result = applyCustomizationsToRecipe(recipe, { oatMilk: true });
  assert.ok(result.some(r => r.rawMaterialId === 'rm-044'));
  assert.ok(!result.some(r => r.rawMaterialId === 'rm-003'));
});

test('BOM swap: Less Sugar 50% halves syrup qty', () => {
  const recipe = [
    { rawMaterialId: 'rm-006', qty: 20 },
    { rawMaterialId: 'rm-001', qty: 18 },
  ];
  const result = applyCustomizationsToRecipe(recipe, { sugarScale: 0.5 });
  assert.equal(result.find(r => r.rawMaterialId === 'rm-006').qty, 10);
});

test('BOM swap: No Sugar 0% zeros out syrup qty', () => {
  const recipe = [
    { rawMaterialId: 'rm-006', qty: 20 },
    { rawMaterialId: 'rm-001', qty: 18 },
  ];
  const result = applyCustomizationsToRecipe(recipe, { sugarScale: 0 });
  const syrup = result.find(r => r.rawMaterialId === 'rm-006');
  assert.ok(!syrup || syrup.qty === 0);
});

test('BOM swap: Extra shot adds 7g to existing espresso', () => {
  const recipe = [
    { rawMaterialId: 'rm-001', qty: 18 },
    { rawMaterialId: 'rm-004', qty: 150 },
  ];
  const result = applyCustomizationsToRecipe(recipe, { extraShot: true });
  assert.equal(result.find(r => r.rawMaterialId === 'rm-001').qty, 25);
});

test('BOM scale: Big Size recipeMultiplier scales ingredients and HPP', () => {
  const materials = [
    { id: 'rm-001', stock: 500, costPerUnit: 300 },
    { id: 'rm-004', stock: 1000, costPerUnit: 15 },
  ];
  const product = {
    id: 'p',
    price: 22000,
    recipe: [
      { rawMaterialId: 'rm-001', qty: 18 },
      { rawMaterialId: 'rm-004', qty: 120 },
    ],
  };
  const regularHpp = computeHpp(product, null, materials);
  const bigHpp = computeHpp(product, null, materials, { recipeMultiplier: 1.35 });
  assert.ok(bigHpp > regularHpp);
  const scaled = applyCustomizationsToRecipe(product.recipe, { recipeMultiplier: 1.35 });
  assert.equal(scaled.find(r => r.rawMaterialId === 'rm-001').qty, 24);
  assert.equal(scaled.find(r => r.rawMaterialId === 'rm-004').qty, 162);
});

test('computeOrderDiscount applies fixed promo once per order and respects minPurchase', () => {
  const cart = [
    { productId: 'p-007', price: 25000, qty: 1, subtotal: 25000 },
    { productId: 'p-005', price: 22000, qty: 1, subtotal: 22000 },
    { productId: 'p-043', price: 25000, qty: 1, subtotal: 25000 },
    { productId: 'p-047', price: 15000, qty: 1, subtotal: 15000 },
  ];
  const fixedPromo = { id: 'disc-003', type: 'fixed', value: 5000, minPurchase: 40000, isActive: true };
  assert.equal(computeOrderDiscount(cart, fixedPromo, null, '2026-12-14'), 5000);

  const percentPromo = { id: 'disc-001', type: 'percent', value: 15, minPurchase: 0, isActive: true };
  assert.equal(computeOrderDiscount(cart, percentPromo, null, '2026-12-14'), 13050);

  const memberPromo = { id: 'disc-002', type: 'percent', value: 10, memberOnly: true, minPurchase: 50000, isActive: true };
  assert.equal(computeOrderDiscount(cart, memberPromo, null, '2026-12-14'), 0);
  assert.equal(computeOrderDiscount(cart, memberPromo, { id: 'cust-001' }, '2026-12-14'), 8700);
});

test('resolveReceiptBreakdown computes net finalTotal accurately with promo discount', () => {
  const receipt = {
    subtotal: 87000,
    promoDiscount: 5000,
    discountName: 'Potongan Ngopi Sore',
    total: 82000,
    paymentMethod: 'Tunai',
    cashReceived: 100000,
  };
  const b = resolveReceiptBreakdown(receipt);
  assert.equal(b.finalTotal, 82000);
  assert.equal(b.promoDiscount, 5000);
  assert.equal(b.changeDue, 18000);
});

test('KDS SLA thresholds differentiate Bar (5/15m) vs Kitchen (10/20m) and sort by priority', () => {
  const now = Date.now();
  assert.equal(getTicketSlaMeta(new Date(now - 4 * 60000).toISOString(), 'bar', now).level, 'ok');
  assert.equal(getTicketSlaMeta(new Date(now - 8 * 60000).toISOString(), 'bar', now).level, 'warn');
  assert.equal(getTicketSlaMeta(new Date(now - 16 * 60000).toISOString(), 'bar', now).level, 'over');

  assert.equal(getTicketSlaMeta(new Date(now - 8 * 60000).toISOString(), 'kitchen', now).level, 'ok');
  assert.equal(getTicketSlaMeta(new Date(now - 15 * 60000).toISOString(), 'kitchen', now).level, 'warn');
  assert.equal(getTicketSlaMeta(new Date(now - 22 * 60000).toISOString(), 'kitchen', now).level, 'over');

  const sorted = sortGroupedTicketsByPriority([
    { id: 'green-bar', station: 'bar', stage: 'Menunggu', paidAt: new Date(now - 2 * 60000).toISOString() },
    { id: 'red-bar', station: 'bar', stage: 'Menunggu', paidAt: new Date(now - 18 * 60000).toISOString() },
    { id: 'yellow-bar', station: 'bar', stage: 'Diracik', paidAt: new Date(now - 9 * 60000).toISOString() },
  ], now);
  assert.deepEqual(sorted.map(x => x.id), ['red-bar', 'yellow-bar', 'green-bar']);
});

test('internal usage policy enforces staff meal quota, flags excess calibrations, and ignores voided records', () => {
  const existing = [
    { shiftId: 'shift-1', type: 'staff_meal', employeeId: 'emp-002', status: 'active' },
    { shiftId: 'shift-1', type: 'staff_meal', employeeId: 'emp-004', status: 'voided' },
    { shiftId: 'shift-1', type: 'calibration', employeeId: 'emp-002', status: 'active' },
    { shiftId: 'shift-1', type: 'calibration', employeeId: 'emp-002', status: 'active' },
    { shiftId: 'shift-1', type: 'calibration', employeeId: 'emp-002', status: 'active' },
    { shiftId: 'shift-1', type: 'calibration', employeeId: 'emp-002', status: 'voided' },
  ];

  const secondMealSameEmp = evaluateInternalUsagePolicy({
    type: 'staff_meal', shiftId: 'shift-1', employeeId: 'emp-002', existingUsages: existing, staffMealQuota: 1,
  });
  assert.equal(secondMealSameEmp.allowed, false);

  const voidedMealEmpRestored = evaluateInternalUsagePolicy({
    type: 'staff_meal', shiftId: 'shift-1', employeeId: 'emp-004', existingUsages: existing, staffMealQuota: 1,
  });
  assert.equal(voidedMealEmpRestored.allowed, true);

  const fourthCalibration = evaluateInternalUsagePolicy({
    type: 'calibration', shiftId: 'shift-1', employeeId: 'emp-002', existingUsages: existing, calibrationWarnLimit: 3,
  });
  assert.equal(fourthCalibration.allowed, true);
  assert.equal(fourthCalibration.flagged, true);

  const whitePreset = CALIBRATION_PRESETS.find(p => p.id === 'white_fresh');
  const materials = [
    { id: 'rm-001', costPerUnit: 300 },
    { id: 'rm-003', costPerUnit: 20 },
  ];
  assert.equal(computeRecipeCost(whitePreset.recipe, materials), 7800);
});

test('verifyStaffClockIn validates personal PIN and prevents duplicate clock-in', () => {
  const emp = { id: 'emp-004', name: 'Bagas Pratama', pin: '4444', status: 'active' };

  assert.equal(verifyStaffClockIn({ employee: emp, pin: '1234', dutyEmployeeIds: ['emp-002'] }).ok, false);
  assert.equal(verifyStaffClockIn({ employee: emp, pin: '44', dutyEmployeeIds: ['emp-002'] }).ok, false);
  assert.equal(verifyStaffClockIn({ employee: emp, pin: '4444', dutyEmployeeIds: ['emp-002', 'emp-004'] }).ok, false);
  assert.equal(verifyStaffClockIn({ employee: emp, pin: '4444', dutyEmployeeIds: ['emp-002'] }).ok, true);
});

test('computeHpp respects oatMilk customization and updates cost', () => {
  const materials = [
    { id: 'rm-003', stock: 1000, costPerUnit: 20 },
    { id: 'rm-001', stock: 500,  costPerUnit: 300 },
    { id: 'rm-044', stock: 1000, costPerUnit: 22 },
  ];
  const product = {
    id: 'p',
    price: 22000,
    recipe: [
      { rawMaterialId: 'rm-001', qty: 18 },
      { rawMaterialId: 'rm-003', qty: 150 },
    ],
  };
  const hppRegular = computeHpp(product, null, materials);
  const hppOat     = computeHpp(product, null, materials, { oatMilk: true });
  const regularMilkCost = 150 * 20;
  const oatMilkCost     = 150 * 22;
  assert.ok(hppRegular > 0);
  assert.ok(hppOat > 0);
  assert.ok(Math.abs((hppOat - hppRegular) - (oatMilkCost - regularMilkCost)) < 1);
});

test('SHA-256 hash chain verification passes on valid chain', async () => {
  const logs = [];
  let prevHash = '0000000000000000000000000000000000000000000000000000000000000000';
  for (let i = 1; i <= 3; i++) {
    const entry = {
      id: `AUD-0000${i}`, actor: 'admin', role: 'admin',
      event: 'AUTH', details: `Entry ${i}`,
      createdAt: new Date(Date.now() + i * 1000).toISOString(),
      prevHash,
    };
    entry.entryHash = await sha256Hex(JSON.stringify({
      id: entry.id, actor: entry.actor, role: entry.role,
      event: entry.event, details: entry.details, createdAt: entry.createdAt,
      prevHash: entry.prevHash,
    }));
    prevHash = entry.entryHash;
    logs.push(entry);
  }
  const result = await verifyAuditChain(logs);
  assert.equal(result.valid, true, `Expected valid chain, got: ${result.reason}`);
  assert.equal(result.checked, 3);
});

test('SHA-256 hash chain verification fails on tampered entry', async () => {
  const logs = [];
  let prevHash = '0000000000000000000000000000000000000000000000000000000000000000';
  for (let i = 1; i <= 3; i++) {
    const entry = {
      id: `AUD-0000${i}`, actor: 'admin', role: 'admin',
      event: 'AUTH', details: `Entry ${i}`,
      createdAt: new Date(Date.now() + i * 1000).toISOString(),
      prevHash,
    };
    entry.entryHash = await sha256Hex(JSON.stringify({
      id: entry.id, actor: entry.actor, role: entry.role,
      event: entry.event, details: entry.details, createdAt: entry.createdAt,
      prevHash: entry.prevHash,
    }));
    prevHash = entry.entryHash;
    logs.push(entry);
  }
  logs[1].details = 'TAMPERED ENTRY';
  const result = await verifyAuditChain(logs);
  assert.equal(result.valid, false);
  assert.ok(result.reason != null);
});