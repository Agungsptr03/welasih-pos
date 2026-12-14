const crypto = require('crypto');
const { hashPassword } = require('../middleware/crypto');

const GENESIS_HASH = '0000000000000000000000000000000000000000000000000000000000000000';
const POINTS_VALUE = 1000;
const POINTS_RATE  = 10000;

const employees = [
  {
    id: 'emp-001', name: 'Bowo Susanto', username: 'admin',
    passwordHash: hashPassword('admin123'),
    role: 'admin', phone: '08111000001', email: 'bowo@welasih.id',
    status: 'active', joinDate: '2022-06-01',
  },
  {
    id: 'emp-002', name: 'Ratna Dewi', username: 'ratna',
    passwordHash: hashPassword('kasir123'),
    role: 'cashier', phone: '08111000002', email: 'ratna@welasih.id',
    status: 'active', joinDate: '2022-08-15',
  },
  {
    id: 'emp-003', name: 'Fajar Nugroho', username: 'fajar',
    passwordHash: hashPassword('kasir123'),
    role: 'cashier', phone: '08111000003', email: 'fajar@welasih.id',
    status: 'active', joinDate: '2023-01-10',
  },
];

const customers = [
  { id: 'cust-001', name: 'Hendra Wijaya',   phone: '08211100001', email: 'hendra@email.com', totalVisits: 24, totalSpent: 876000,  loyaltyPoints: 87,  joinDate: '2022-09-01' },
  { id: 'cust-002', name: 'Sari Puspita',    phone: '08211100002', email: 'sari@email.com',   totalVisits: 18, totalSpent: 612000,  loyaltyPoints: 61,  joinDate: '2022-11-15' },
  { id: 'cust-003', name: 'Dimas Prakoso',   phone: '08211100003', email: 'dimas@email.com',  totalVisits: 31, totalSpent: 1143000, loyaltyPoints: 114, joinDate: '2022-07-20' },
  { id: 'cust-004', name: 'Novia Rahayu',    phone: '08211100004', email: 'novia@email.com',  totalVisits: 9,  totalSpent: 288000,  loyaltyPoints: 28,  joinDate: '2023-03-10' },
  { id: 'cust-005', name: 'Galih Santosa',   phone: '08211100005', email: 'galih@email.com',  totalVisits: 42, totalSpent: 1764000, loyaltyPoints: 176, joinDate: '2022-05-05' },
  { id: 'cust-006', name: 'Putri Handayani', phone: '08211100006', email: 'putri@email.com',  totalVisits: 15, totalSpent: 495000,  loyaltyPoints: 49,  joinDate: '2023-02-28' },
  { id: 'cust-007', name: 'Rizky Firmansyah',phone: '08211100007', email: 'rizky@email.com',  totalVisits: 7,  totalSpent: 196000,  loyaltyPoints: 19,  joinDate: '2023-06-01' },
];

const discounts = [
  {
    id: 'disc-001', name: 'Happy Hour Siang', type: 'percent', value: 15, memberOnly: false,
    minPurchase: 0, productIds: [],
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
    isActive: true, createdAt: new Date().toISOString(), createdBy: 'admin',
  },
  {
    id: 'disc-002', name: 'Member Setia', type: 'percent', value: 10, memberOnly: true,
    minPurchase: 50000, productIds: [],
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
    isActive: true, createdAt: new Date().toISOString(), createdBy: 'admin',
  },
  {
    id: 'disc-003', code: 'SORE5K', name: 'Potongan Ngopi Sore', type: 'fixed', value: 5000, memberOnly: false,
    minPurchase: 40000, productIds: [],
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date(Date.now() + 60 * 86400000).toISOString().split('T')[0],
    isActive: true, createdAt: new Date().toISOString(), createdBy: 'admin'
  },
];

const settings = {
  businessName: 'Welasih Coffee',
  address: 'Jl. Raya Welasih No. 12, Sidoarjo, Jawa Timur',
  phone: '0318-123456',
  taxRate: 0,
  serviceCharge: 0,
  gofoodMarkup: 15,
  currency: 'IDR',
  enableTableNumber: false,
  receiptFooter: 'Terima kasih sudah mampir ke Welasih Coffee. Sampai jumpa lagi!',
  pointsValue: POINTS_VALUE,
  pointsRate: POINTS_RATE,
};

const nextIds = { order: 0, auditLog: 1 };
const orders = [];
const auditLogs = [];
const stockMutations = [];

function computeHpp(product, variant) {
  try {
    const { getRawMaterial } = require('./rawMaterials');
    const recipe = variant ? variant.recipe : (product.recipe || []);
    return recipe.reduce((s, r) => {
      const rm = getRawMaterial(r.rawMaterialId);
      return s + (rm ? rm.costPerUnit * r.qty : 0);
    }, 0);
  } catch {
    return 0;
  }
}

function addAuditLog(actor, role, event, details) {
  const id = `AUD-${String(nextIds.auditLog++).padStart(5, '0')}`;
  const createdAt = new Date().toISOString();
  const prevHash = auditLogs.length ? auditLogs[auditLogs.length - 1].entryHash : GENESIS_HASH;
  const payload = JSON.stringify({ id, actor, role, event, details, createdAt, prevHash });
  const entryHash = crypto.createHash('sha256').update(payload).digest('hex');
  const entry = { id, actor, role, event, details, createdAt, prevHash, entryHash };
  auditLogs.push(entry);
  return entry;
}

function addStockMutation(rawMaterialId, rawMaterialName, before, after, delta, reason, notes, actor) {
  const mutation = {
    id: `MUT-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    rawMaterialId,
    rawMaterialName,
    before,
    after,
    delta,
    reason,
    notes,
    actor,
    createdAt: new Date().toISOString(),
  };
  stockMutations.push(mutation);
  return mutation;
}

function seedOrders() {
  if (orders.length > 0) return;
  const productList = require('./products').getAll();
  const cashiers = [
    { id: 'emp-001', name: 'Bowo Susanto' },
    { id: 'emp-002', name: 'Ratna Dewi' },
    { id: 'emp-003', name: 'Fajar Nugroho' },
  ];
  const orderTypes = ['Dine-in', 'Takeaway', 'Dine-in', 'Takeaway', 'Dine-in', 'Dine-in'];
  const payMethods = ['Tunai', 'QRIS', 'EDC', 'Tunai', 'QRIS', 'Tunai+QRIS'];
  const edcBanks   = ['BCA', 'Mandiri', 'BRI', 'BNI'];
  const custIds    = [null, 'cust-001', null, 'cust-002', 'cust-003', null, 'cust-004', 'cust-005', null];
  const now = new Date();

  for (let d = 13; d >= 0; d--) {
    const date = new Date(now);
    date.setDate(date.getDate() - d);
    const dayCount = 6 + (d % 3);

    for (let o = 0; o < dayCount; o++) {
      const cashier    = cashiers[o % cashiers.length];
      const orderType  = orderTypes[o % orderTypes.length];
      const payMethod  = payMethods[o % payMethods.length];
      const customerId = custIds[(d + o) % custIds.length];
      const customer   = customerId ? customers.find(c => c.id === customerId) : null;
      const numItems   = 1 + (o % 3);
      const items      = [];

      for (let i = 0; i < numItems; i++) {
        const prod = productList[(d * 5 + o * 3 + i * 7) % productList.length];
        const variant = prod.variants ? prod.variants[i % prod.variants.length] : null;
        const price = variant ? variant.price : prod.price;
        const qty = 1 + (i % 2);
        items.push({
          productId: prod.id,
          name: prod.name,
          variant: variant ? variant.name : null,
          price,
          qty,
          subtotal: price * qty,
          discountAmount: 0,
          hpp: computeHpp(prod, variant),
        });
      }

      const subtotal = items.reduce((s, i) => s + i.subtotal, 0);
      const markup   = orderType === 'GoFood' ? Math.round((subtotal * settings.gofoodMarkup) / 100) : 0;
      const tax      = Math.round(((subtotal + markup) * settings.taxRate) / 100);
      const total    = subtotal + markup + tax;
      const totalHpp = items.reduce((s, i) => s + i.hpp * i.qty, 0);

      const orderDate = new Date(date);
      orderDate.setHours(8 + ((o * 2) % 10), (o * 17) % 60, 0, 0);

      let cashAmount = total;
      let qrisAmount = 0;
      if (payMethod === 'QRIS') { cashAmount = 0; qrisAmount = total; }
      else if (payMethod === 'EDC') { cashAmount = 0; }
      else if (payMethod === 'Tunai+QRIS') { qrisAmount = Math.round(total / 2); cashAmount = total - qrisAmount; }

      const id = `ORD-${String(++nextIds.order).padStart(5, '0')}`;
      orders.push({
        id,
        items,
        subtotal,
        markup,
        discount: 0,
        tax,
        total,
        totalHpp,
        paymentMethod: payMethod,
        cashAmount,
        qrisAmount,
        edcBank: payMethod === 'EDC' ? edcBanks[o % edcBanks.length] : null,
        edcApproval: payMethod === 'EDC' ? String(410000 + o * 137) : null,
        orderType,
        cashierId: cashier.id,
        cashierName: cashier.name,
        customerId,
        customerName: customer ? customer.name : null,
        pointsRedeemed: 0,
        pointsEarned: customer ? Math.floor(total / POINTS_RATE) : 0,
        createdAt: orderDate.toISOString(),
        status: 'completed',
        receiptNo: id,
      });
    }
  }

  if (auditLogs.length === 0) {
    addAuditLog('admin', 'admin', 'AUTH', 'Inisialisasi server Welasih POS API');
  }
}

module.exports = {
  employees,
  customers,
  discounts,
  settings,
  orders,
  auditLogs,
  stockMutations,
  nextIds,
  POINTS_VALUE,
  POINTS_RATE,
  seedOrders,
  computeHpp,
  addAuditLog,
  addStockMutation,
};
