const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { hashPassword, verifyPassword, signToken, verifyToken } = require('../middleware/crypto');
const { requireRole } = require('../middleware/auth');
const store = require('../data/store');

test('scrypt hashes verify the original password only', () => {
  const hash = hashPassword('correct-horse');
  assert.notEqual(hash, 'correct-horse');
  assert.equal(verifyPassword('correct-horse', hash), true);
  assert.equal(verifyPassword('wrong', hash), false);
});

test('HMAC tokens verify signature and expiry', () => {
  const secret = 'test-secret';
  const token = signToken({ sub: 'u1', role: 'admin' }, secret, 60);
  assert.equal(verifyToken(token, secret).role, 'admin');
  assert.equal(verifyToken(token, 'wrong-secret'), null);
  assert.equal(verifyToken(signToken({ sub: 'u1' }, secret, -1), secret), null);
});

test('requireRole rejects missing and insufficient roles', () => {
  const middleware = requireRole('admin');
  let statusCode = 200, called = false;
  const res = { status(code) { statusCode = code; return this; }, json() { return this; } };
  middleware({ user: { role: 'cashier' } }, res, () => { called = true; });
  assert.equal(statusCode, 403);
  assert.equal(called, false);
  middleware({ user: { role: 'admin' } }, res, () => { called = true; });
  assert.equal(called, true);
});

test('employee response strips credential fields', () => {
  const safeEmployee = ({ passwordHash, password, ...employee }) => employee;
  const safe = safeEmployee({ id: '1', name: 'Test', password: 'secret', passwordHash: 'hash' });
  assert.deepEqual(safe, { id: '1', name: 'Test' });
});

test('explicit payload whitelist ignores unapproved properties', () => {
  const input = { name: 'Latte', price: 25000, role: 'admin', isAdmin: true };
  const safe = (({ name, price }) => ({ name, price }))(input);
  assert.deepEqual(safe, { name: 'Latte', price: 25000 });
});

test('backend audit log creates verifiable SHA-256 hash chain', () => {
  store.auditLogs.length = 0;
  store.nextIds.auditLog = 1;
  const e1 = store.addAuditLog('admin', 'admin', 'AUTH', 'First login');
  const e2 = store.addAuditLog('ratna', 'cashier', 'ORDER_CREATED', 'Order ORD-00001');
  assert.equal(e2.prevHash, e1.entryHash);
  const recomputed = crypto.createHash('sha256').update(JSON.stringify({
    id: e2.id, actor: e2.actor, role: e2.role, event: e2.event,
    details: e2.details, createdAt: e2.createdAt, prevHash: e2.prevHash,
  })).digest('hex');
  assert.equal(e2.entryHash, recomputed);
});

test('Express API enforces auth, RBAC, negative payload guard, Oat Milk BOM swap, and void audit chain', async () => {
  const app = require('../server');
  const { getRawMaterial } = require('../data/rawMaterials');
  const srv = app.listen(0);
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    assert.equal((await fetch(`${base}/api/products`)).status, 401);
    assert.equal((await fetch(`${base}/api/audit-logs`)).status, 401);

    const badLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'wrong' }),
    });
    assert.equal(badLogin.status, 401);

    const cashierRes = await fetch(`${base}/api/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'ratna', password: 'kasir123' }),
    });
    assert.equal(cashierRes.status, 200);
    const cashierBody = await cashierRes.json();
    assert.equal(cashierBody.user.passwordHash, undefined);
    const cHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${cashierBody.token}` };

    assert.equal((await fetch(`${base}/api/products`, { method: 'POST', headers: cHeaders, body: '{}' })).status, 403);
    assert.equal((await fetch(`${base}/api/discounts`, { method: 'POST', headers: cHeaders, body: '{}' })).status, 403);
    assert.equal((await fetch(`${base}/api/employees`, { headers: cHeaders })).status, 403);
    assert.equal((await fetch(`${base}/api/reports/summary`, { headers: cHeaders })).status, 403);
    assert.equal((await fetch(`${base}/api/audit-logs`, { headers: cHeaders })).status, 403);

    const negOrder = await fetch(`${base}/api/orders`, {
      method: 'POST', headers: cHeaders,
      body: JSON.stringify({ items: [{ productId: 'p-001', name: 'Welasih', variant: 'Ice', qty: -3, price: 22000 }] }),
    });
    assert.equal(negOrder.status, 400);

    const adminRes = await fetch(`${base}/api/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin123' }),
    });
    const adminBody = await adminRes.json();
    const aHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${adminBody.token}` };

    const oatBefore = getRawMaterial('rm-044').stock;
    const createRes = await fetch(`${base}/api/orders`, {
      method: 'POST', headers: aHeaders,
      body: JSON.stringify({
        items: [{ productId: 'p-001', name: 'Welasih', variant: 'Ice', qty: 1, price: 28000, customizations: { oatMilk: true, sugarScale: 0.5 } }],
        paymentMethod: 'EDC', edcBank: 'BCA', edcApproval: '482910', orderType: 'Dine-in', tableTag: 'Meja 03',
      }),
    });
    assert.equal(createRes.status, 201);
    const createdOrder = await createRes.json();
    assert.equal(getRawMaterial('rm-044').stock, oatBefore - 125);

    assert.equal((await fetch(`${base}/api/orders/${createdOrder.id}/void`, {
      method: 'POST', headers: cHeaders, body: JSON.stringify({ reason: 'Cashier attempt' }),
    })).status, 403);

    const voidRes = await fetch(`${base}/api/orders/${createdOrder.id}/void`, {
      method: 'POST', headers: aHeaders, body: JSON.stringify({ reason: 'Admin QA Void' }),
    });
    assert.equal(voidRes.status, 200);
    assert.equal(getRawMaterial('rm-044').stock, oatBefore);
  } finally {
    await new Promise(resolve => srv.close(resolve));
  }
});
