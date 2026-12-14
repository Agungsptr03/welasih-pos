const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeCupSize, scaleRecipeForCupSize } = require('../data/cupSizeConfig');
const { signToken, verifyToken } = require('../middleware/crypto');

test('normalizeCupSize returns applicable:false for Makanan/Snack', () => {
  const r = normalizeCupSize('big', 'Makanan', {});
  assert.equal(r.applicable, false);
  assert.equal(r.id, 'regular');
  assert.equal(r.priceDelta, 0);
  assert.equal(r.recipeMultiplier, 1);
});

test('normalizeCupSize returns applicable:false for Snack', () => {
  const r = normalizeCupSize('big', 'Snack', {});
  assert.equal(r.applicable, false);
  assert.equal(r.priceDelta, 0);
});

test('normalizeCupSize Regular drink has priceDelta 0', () => {
  const r = normalizeCupSize('regular', 'Kopi', {});
  assert.equal(r.applicable, true);
  assert.equal(r.id, 'regular');
  assert.equal(r.priceDelta, 0);
  assert.equal(r.recipeMultiplier, 1);
});

test('normalizeCupSize Big Size drink uses default 5000 delta', () => {
  const r = normalizeCupSize('big', 'Signature', {});
  assert.equal(r.applicable, true);
  assert.equal(r.id, 'big');
  assert.equal(r.priceDelta, 5000);
  assert.equal(r.recipeMultiplier, 1.35);
});

test('normalizeCupSize Big Size uses product override', () => {
  const r = normalizeCupSize('big', 'Kopi', { bigSizePriceDelta: 7000, bigSizeRecipeMultiplier: 1.5 });
  assert.equal(r.priceDelta, 7000);
  assert.equal(r.recipeMultiplier, 1.5);
});

test('normalizeCupSize rejects out-of-range overrides and falls back', () => {
  const r1 = normalizeCupSize('big', 'Kopi', { bigSizePriceDelta: 200000 });
  assert.equal(r1.priceDelta, 5000);
  const r2 = normalizeCupSize('big', 'Kopi', { bigSizeRecipeMultiplier: 10 });
  assert.equal(r2.recipeMultiplier, 1.35);
});

test('scaleRecipeForCupSize multiplies qty by recipeMultiplier', () => {
  const recipe = [{ rawMaterialId: 'rm-001', qty: 18 }, { rawMaterialId: 'rm-004', qty: 100 }];
  const meta = { recipeMultiplier: 1.35 };
  const scaled = scaleRecipeForCupSize(recipe, meta);
  assert.equal(scaled[0].qty, Math.round(18 * 1.35 * 100) / 100);
  assert.equal(scaled[1].qty, Math.round(100 * 1.35 * 100) / 100);
});

test('scaleRecipeForCupSize Regular (multiplier 1) leaves qty unchanged', () => {
  const recipe = [{ rawMaterialId: 'rm-001', qty: 18 }];
  const meta = { recipeMultiplier: 1 };
  const scaled = scaleRecipeForCupSize(recipe, meta);
  assert.equal(scaled[0].qty, 18);
});

test('scaleRecipeForCupSize returns empty for non-array input', () => {
  assert.deepEqual(scaleRecipeForCupSize(null, { recipeMultiplier: 1.35 }), []);
  assert.deepEqual(scaleRecipeForCupSize(undefined, { recipeMultiplier: 1.35 }), []);
});

test('verifyToken rejects token with alg !== HS256', () => {
  const secret = 'test-secret';
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify({ sub: 'u1', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
  const crypto = require('node:crypto');
  const sig = crypto.createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  const token = `${header}.${body}.${sig}`;
  assert.equal(verifyToken(token, secret), null);
});

test('verifyToken rejects token with malformed header JSON', () => {
  const secret = 'test-secret';
  const badHeader = Buffer.from('not-json').toString('base64url');
  const body = Buffer.from(JSON.stringify({ sub: 'u1', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
  const crypto = require('node:crypto');
  const sig = crypto.createHmac('sha256', secret).update(`${badHeader}.${body}`).digest('base64url');
  assert.equal(verifyToken(`${badHeader}.${body}.${sig}`, secret), null);
});

test('verifyToken rejects token with malformed body JSON', () => {
  const secret = 'test-secret';
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const badBody = Buffer.from('not-json').toString('base64url');
  const crypto = require('node:crypto');
  const sig = crypto.createHmac('sha256', secret).update(`${header}.${badBody}`).digest('base64url');
  assert.equal(verifyToken(`${header}.${badBody}.${sig}`, secret), null);
});

test('verifyToken rejects token where exp is not a number', () => {
  const secret = 'test-secret';
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify({ sub: 'u1', exp: 'not-a-number' })).toString('base64url');
  const crypto = require('node:crypto');
  const sig = crypto.createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  assert.equal(verifyToken(`${header}.${body}.${sig}`, secret), null);
});

test('server-side order rejects inflated price from client', async () => {
  const app = require('../server');
  const srv = app.listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const loginRes = await fetch(`${base}/api/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'ratna', password: 'kasir123' }),
    });
    const { token } = await loginRes.json();
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

    const orderRes = await fetch(`${base}/api/orders`, {
      method: 'POST', headers,
      body: JSON.stringify({
        items: [{ productId: 'p-012', variant: null, qty: 1, price: 999999, cupSize: 'regular' }],
        paymentMethod: 'Tunai', orderType: 'Dine-in',
      }),
    });
    assert.equal(orderRes.status, 201);
    const order = await orderRes.json();
    assert.equal(order.items[0].price, 20000, 'Server must use product price, not client-submitted price');
    assert.equal(order.total, 20000);
  } finally {
    await new Promise(resolve => srv.close(resolve));
  }
});

test('server-side order adds Big Size delta to price for drink', async () => {
  const app = require('../server');
  const srv = app.listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const { token } = await (await fetch(`${base}/api/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'ratna', password: 'kasir123' }),
    })).json();
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

    const orderRes = await fetch(`${base}/api/orders`, {
      method: 'POST', headers,
      body: JSON.stringify({
        items: [{ productId: 'p-012', variant: null, qty: 1, price: 1, cupSize: 'big' }],
        paymentMethod: 'Tunai', orderType: 'Dine-in',
      }),
    });
    assert.equal(orderRes.status, 201);
    const order = await orderRes.json();
    assert.equal(order.items[0].price, 20000 + 5000, 'Big Size should add 5000 to base price');
  } finally {
    await new Promise(resolve => srv.close(resolve));
  }
});

test('Big Size void restores scaled BOM stock', async () => {
  const app = require('../server');
  const { getRawMaterial } = require('../data/rawMaterials');
  const srv = app.listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const { token } = await (await fetch(`${base}/api/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin123' }),
    })).json();
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

    const beforeStock = getRawMaterial('rm-001').stock;

    const createRes = await fetch(`${base}/api/orders`, {
      method: 'POST', headers,
      body: JSON.stringify({
        items: [{ productId: 'p-009', variant: null, qty: 1, price: 1, cupSize: 'big' }],
        paymentMethod: 'Tunai', orderType: 'Dine-in',
      }),
    });
    const order = await createRes.json();
    const afterCreate = getRawMaterial('rm-001').stock;
    const expectedDeduction = Math.round(30 * 1.35 * 100) / 100;
    assert.ok(beforeStock - afterCreate >= expectedDeduction - 0.01, 'Big Size should deduct scaled qty');

    await fetch(`${base}/api/orders/${order.id}/void`, {
      method: 'POST', headers,
      body: JSON.stringify({ reason: 'Test void Big Size' }),
    });
    const afterVoid = getRawMaterial('rm-001').stock;
    assert.equal(afterVoid, beforeStock, 'Void must restore stock fully');
  } finally {
    await new Promise(resolve => srv.close(resolve));
  }
});

test('enableTableNumber is persisted via settings endpoint', async () => {
  const app = require('../server');
  const srv = app.listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const { token } = await (await fetch(`${base}/api/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin123' }),
    })).json();
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

    const before = await (await fetch(`${base}/api/settings`, { headers })).json();
    const wasEnabled = !!before.enableTableNumber;

    await fetch(`${base}/api/settings`, {
      method: 'PUT', headers,
      body: JSON.stringify({ enableTableNumber: !wasEnabled }),
    });
    const after = await (await fetch(`${base}/api/settings`, { headers })).json();
    assert.equal(after.enableTableNumber, !wasEnabled);

    await fetch(`${base}/api/settings`, {
      method: 'PUT', headers,
      body: JSON.stringify({ enableTableNumber: wasEnabled }),
    });
  } finally {
    await new Promise(resolve => srv.close(resolve));
  }
});

test('discountId single source: server resolves discount, no double counting', async () => {
  const app = require('../server');
  const store = require('../data/store');
  const srv = app.listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const { token } = await (await fetch(`${base}/api/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'ratna', password: 'kasir123' }),
    })).json();
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

    const discId = store.discounts.find(d => d.isActive && d.type === 'percent')?.id;
    if (!discId) return;

    const orderRes = await fetch(`${base}/api/orders`, {
      method: 'POST', headers,
      body: JSON.stringify({
        items: [{ productId: 'p-043', variant: null, qty: 2, price: 1, cupSize: 'regular' }],
        paymentMethod: 'Tunai', orderType: 'Dine-in',
        discountId: discId,
      }),
    });
    const order = await orderRes.json();
    const disc = store.discounts.find(d => d.id === discId);
    const expectedSubtotal = 25000 * 2;
    const expectedPromoDiscount = Math.round(expectedSubtotal * disc.value / 100);
    assert.equal(order.subtotal, expectedSubtotal);
    assert.equal(order.promoDiscount, expectedPromoDiscount);
    assert.equal(order.discount, expectedPromoDiscount);
  } finally {
    await new Promise(resolve => srv.close(resolve));
  }
});
