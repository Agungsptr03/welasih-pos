// In-memory data store with seed data
let nextId = {
  products: 100,
  orders: 1,
  customers: 10,
  employees: 5,
  discounts: 10,
};

const users = [
  { id: 1, username: 'admin',  password: 'password123', name: 'Administrator', role: 'admin' },
  { id: 2, username: 'kasir1', password: 'kasir123',    name: 'Kasir 1',       role: 'cashier' },
];

const categories = ['Makanan', 'Minuman', 'Snack', 'Dessert', 'Paket'];

const products = [
  { id: 1, name: 'Nasi Goreng Spesial', category: 'Makanan', price: 35000, stock: 50, sku: 'MKN-001', description: 'Nasi goreng dengan topping lengkap', image: null },
  { id: 2, name: 'Mie Ayam Bakso', category: 'Makanan', price: 28000, stock: 40, sku: 'MKN-002', description: 'Mie ayam dengan bakso sapi', image: null },
  { id: 3, name: 'Ayam Bakar', category: 'Makanan', price: 42000, stock: 30, sku: 'MKN-003', description: 'Ayam bakar bumbu kecap', image: null },
  { id: 4, name: 'Soto Ayam', category: 'Makanan', price: 25000, stock: 35, sku: 'MKN-004', description: 'Soto ayam kuah bening', image: null },
  { id: 5, name: 'Gado-Gado', category: 'Makanan', price: 22000, stock: 25, sku: 'MKN-005', description: 'Gado-gado saus kacang', image: null },
  { id: 6, name: 'Es Teh Manis', category: 'Minuman', price: 8000, stock: 100, sku: 'MNM-001', description: 'Teh manis dingin segar', image: null },
  { id: 7, name: 'Jus Alpukat', category: 'Minuman', price: 22000, stock: 40, sku: 'MNM-002', description: 'Jus alpukat segar dengan susu', image: null },
  { id: 8, name: 'Es Jeruk', category: 'Minuman', price: 10000, stock: 80, sku: 'MNM-003', description: 'Jeruk peras segar dingin', image: null },
  { id: 9, name: 'Kopi Hitam', category: 'Minuman', price: 12000, stock: 60, sku: 'MNM-004', description: 'Kopi hitam arabika', image: null },
  { id: 10, name: 'Teh Tarik', category: 'Minuman', price: 15000, stock: 50, sku: 'MNM-005', description: 'Teh tarik khas Malaysia', image: null },
  { id: 11, name: 'Keripik Singkong', category: 'Snack', price: 12000, stock: 60, sku: 'SNK-001', description: 'Keripik singkong renyah', image: null },
  { id: 12, name: 'Pisang Goreng', category: 'Snack', price: 15000, stock: 45, sku: 'SNK-002', description: 'Pisang goreng crispy', image: null },
  { id: 13, name: 'Es Krim Coklat', category: 'Dessert', price: 18000, stock: 30, sku: 'DES-001', description: 'Es krim coklat premium', image: null },
  { id: 14, name: 'Pudding Mangga', category: 'Dessert', price: 15000, stock: 25, sku: 'DES-002', description: 'Pudding mangga segar', image: null },
  { id: 15, name: 'Paket Hemat A', category: 'Paket', price: 45000, stock: 20, sku: 'PKT-001', description: 'Nasi Goreng + Es Teh', image: null },
];

const orders = generateSeedOrders();
const customers = [
  { id: 1, name: 'Budi Santoso', phone: '08123456789', email: 'budi@email.com', address: 'Jl. Merdeka No. 1', totalVisits: 12, totalSpent: 450000, loyaltyPoints: 45, joinDate: '2024-01-15' },
  { id: 2, name: 'Siti Rahayu', phone: '08234567890', email: 'siti@email.com', address: 'Jl. Sudirman No. 5', totalVisits: 8, totalSpent: 280000, loyaltyPoints: 28, joinDate: '2024-02-20' },
  { id: 3, name: 'Ahmad Fauzi', phone: '08345678901', email: 'ahmad@email.com', address: 'Jl. Diponegoro No. 10', totalVisits: 15, totalSpent: 625000, loyaltyPoints: 62, joinDate: '2023-11-10' },
  { id: 4, name: 'Dewi Lestari', phone: '08456789012', email: 'dewi@email.com', address: 'Jl. Gatot Subroto No. 3', totalVisits: 5, totalSpent: 175000, loyaltyPoints: 17, joinDate: '2024-03-01' },
  { id: 5, name: 'Riko Pratama', phone: '08567890123', email: 'riko@email.com', address: 'Jl. Pemuda No. 7', totalVisits: 20, totalSpent: 780000, loyaltyPoints: 78, joinDate: '2023-09-05' },
];

const employees = [
  { id: 1, name: 'Administrator', username: 'admin',  role: 'admin',   phone: '08111111111', email: 'admin@welasih.pos',  status: 'active', joinDate: '2023-01-01' },
  { id: 2, name: 'Kasir Pertama',  username: 'kasir1', role: 'cashier', phone: '08222222222', email: 'kasir1@welasih.pos', status: 'active', joinDate: '2023-03-15' },
  { id: 3, name: 'Kasir Kedua',    username: 'kasir2', role: 'cashier', phone: '08333333333', email: 'kasir2@welasih.pos', status: 'active', joinDate: '2023-06-01' },
];

const discounts = [
  {
    id: 1, name: 'Happy Hour Minuman', type: 'percent', value: 15, memberOnly: false,
    productIds: [6, 7, 8, 9, 10],
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
    isActive: true, createdAt: new Date().toISOString(),
  },
  {
    id: 2, name: 'Diskon Loyalitas Member', type: 'percent', value: 10, memberOnly: true,
    productIds: [], // berlaku semua produk
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
    isActive: true, createdAt: new Date().toISOString(),
  },
];

const settings = {
  businessName: 'Welasih Cafe',
  address: 'Jl. Pahlawan No. 23, Jakarta Pusat',
  phone: '021-1234567',
  taxRate: 11,
  currency: 'IDR',
  receiptFooter: 'Terima kasih telah berkunjung di Welasih!',
};

function generateSeedOrders() {
  const orders = [];
  const now = new Date();
  let id = 1;

  for (let d = 29; d >= 0; d--) {
    const date = new Date(now);
    date.setDate(date.getDate() - d);
    const dayOrders = Math.floor(Math.random() * 8) + 3;

    for (let o = 0; o < dayOrders; o++) {
      const items = [];
      const numItems = Math.floor(Math.random() * 3) + 1;
      for (let i = 0; i < numItems; i++) {
        const prod = products[Math.floor(Math.random() * products.length)];
        const qty = Math.floor(Math.random() * 3) + 1;
        items.push({ productId: prod.id, name: prod.name, price: prod.price, qty, subtotal: prod.price * qty });
      }
      const subtotal = items.reduce((s, i) => s + i.subtotal, 0);
      const tax = Math.round(subtotal * 0.11);
      const total = subtotal + tax;
      const methods = ['Tunai', 'Kartu', 'QRIS'];
      const orderDate = new Date(date);
      orderDate.setHours(8 + Math.floor(Math.random() * 12), Math.floor(Math.random() * 60));

      orders.push({
        id: id++,
        items,
        subtotal,
        discount: 0,
        tax,
        total,
        paymentMethod: methods[Math.floor(Math.random() * methods.length)],
        cashierId: Math.random() > 0.5 ? 1 : 2,
        cashierName: Math.random() > 0.5 ? 'admin' : 'kasir1',
        createdAt: orderDate.toISOString(),
        status: 'completed',
        receiptNo: `TRX-${String(id).padStart(5, '0')}`,
      });
    }
  }
  return orders;
}

module.exports = { users, products, categories, orders, customers, employees, discounts, settings, nextId };
