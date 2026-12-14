import {
  CALIBRATION_PRESETS,
  applyCustomizationsToRecipe,
  computeHpp as calcHpp,
  computeRecipeCost,
  computeOrderDiscount,
  evaluateInternalUsagePolicy,
  verifyStaffClockIn,
  getMaxCraftableQty as calcMaxCraftable,
} from './posLogic.js';
import {
  buildProductLookup,
  calculateTakeawayFee,
  getItemStation,
} from './orderRouting.js';

const KEYS = {
  PRODUCTS:        'welasih_products',
  CATEGORIES:      'welasih_categories',
  RAW_MATERIALS:   'welasih_raw_materials',
  ORDERS:          'welasih_orders',
  CUSTOMERS:       'welasih_customers',
  EMPLOYEES:       'welasih_employees',
  DISCOUNTS:       'welasih_discounts',
  SETTINGS:        'welasih_settings',
  SHIFTS:          'welasih_shifts',
  HELD_ORDERS:     'welasih_held_orders',
  AUDIT_LOGS:      'welasih_audit_logs',
  STOCK_MUTATIONS: 'welasih_stock_mutations',
  INTERNAL_USAGES: 'welasih_internal_usages',
  BARISTA_QUEUE:   'welasih_barista_queue',
  SEEDED:          'welasih_seeded_v12',
};

export const POINTS_VALUE = 1000;
export const POINTS_RATE  = 10000;

function safeRead(key, def) {
  if (typeof window === 'undefined') return def;
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : def; } catch { return def; }
}
function safeWrite(key, val) {
  if (typeof window === 'undefined') return;
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}
function genId(prefix) { return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; }

const INITIAL_CATEGORIES = [
  { id: 'cat-signature', name: 'Signature', station: 'bar' },
  { id: 'cat-kopi',      name: 'Kopi',      station: 'bar' },
  { id: 'cat-non-kopi',  name: 'Non-Kopi',  station: 'bar' },
  { id: 'cat-makanan',   name: 'Makanan',   station: 'kitchen' },
  { id: 'cat-snack',     name: 'Snack',     station: 'kitchen' },
];

const INITIAL_RAW_MATERIALS = [
  { id: 'rm-001', name: 'Arabica Argopuro',            unit: 'gram', stock: 5000,  minStock: 500,  category: 'Kopi',    costPerUnit: 300 },
  { id: 'rm-002', name: 'Robusta Hayati',               unit: 'gram', stock: 5000,  minStock: 500,  category: 'Kopi',    costPerUnit: 250 },
  { id: 'rm-003', name: 'Freshmilk Greenfields',        unit: 'ml',   stock: 10000, minStock: 1000, category: 'Susu',    costPerUnit: 20 },
  { id: 'rm-004', name: 'UHT Milk',                     unit: 'ml',   stock: 10000, minStock: 1000, category: 'Susu',    costPerUnit: 15 },
  { id: 'rm-005', name: 'Shineroad Creamer',            unit: 'ml',   stock: 8000,  minStock: 500,  category: 'Susu',    costPerUnit: 20 },
  { id: 'rm-006', name: 'Delifru Syrup Brown Sugar',    unit: 'ml',   stock: 3000,  minStock: 300,  category: 'Sirup',   costPerUnit: 25 },
  { id: 'rm-007', name: 'Delifru Syrup Vanilla',        unit: 'ml',   stock: 3000,  minStock: 300,  category: 'Sirup',   costPerUnit: 25 },
  { id: 'rm-008', name: 'Delifru Syrup Salted Caramel', unit: 'ml',   stock: 3000,  minStock: 300,  category: 'Sirup',   costPerUnit: 25 },
  { id: 'rm-009', name: 'Delifru Syrup Peach',          unit: 'ml',   stock: 3000,  minStock: 300,  category: 'Sirup',   costPerUnit: 25 },
  { id: 'rm-010', name: 'Delifru Syrup Watermelon',     unit: 'ml',   stock: 3000,  minStock: 300,  category: 'Sirup',   costPerUnit: 25 },
  { id: 'rm-011', name: 'Pure Matcha Powder',           unit: 'gram', stock: 160,   minStock: 200,  category: 'Bubuk',   costPerUnit: 500 },
  { id: 'rm-012', name: 'Charcoal Powder',              unit: 'gram', stock: 1000,  minStock: 100,  category: 'Bubuk',   costPerUnit: 100 },
  { id: 'rm-013', name: 'Chocolate Powder Dripp',       unit: 'gram', stock: 2000,  minStock: 200,  category: 'Bubuk',   costPerUnit: 70 },
  { id: 'rm-014', name: 'Earl Grey Tea',                unit: 'gram', stock: 1000,  minStock: 100,  category: 'Teh',     costPerUnit: 60 },
  { id: 'rm-015', name: 'Root Beer',                    unit: 'ml',   stock: 5000,  minStock: 500,  category: 'Minuman', costPerUnit: 8 },
  { id: 'rm-016', name: 'Coconut Water / Hydrococo',    unit: 'ml',   stock: 5000,  minStock: 500,  category: 'Minuman', costPerUnit: 8 },
  { id: 'rm-017', name: 'Dried Lime',                   unit: 'gram', stock: 500,   minStock: 50,   category: 'Garnish', costPerUnit: 150 },
  { id: 'rm-018', name: 'Lemon Zest / Peel',            unit: 'gram', stock: 500,   minStock: 50,   category: 'Garnish', costPerUnit: 100 },
  { id: 'rm-019', name: 'Caramel Sauce',                unit: 'ml',   stock: 2000,  minStock: 200,  category: 'Saus',    costPerUnit: 50 },
  { id: 'rm-020', name: 'Butterscotch Foam',            unit: 'ml',   stock: 2000,  minStock: 200,  category: 'Saus',    costPerUnit: 60 },
  { id: 'rm-021', name: 'Mixberries Pulp',              unit: 'ml',   stock: 2000,  minStock: 200,  category: 'Buah',    costPerUnit: 55 },
  { id: 'rm-022', name: 'Chicken Fillet',               unit: 'gram', stock: 10000, minStock: 1000, category: 'Makanan', costPerUnit: 55 },
  { id: 'rm-023', name: 'Spaghetti',                    unit: 'gram', stock: 5000,  minStock: 500,  category: 'Makanan', costPerUnit: 25 },
  { id: 'rm-024', name: 'French Fries',                 unit: 'gram', stock: 5000,  minStock: 500,  category: 'Makanan', costPerUnit: 20 },
  { id: 'rm-025', name: 'Bread / Bun',                  unit: 'gram', stock: 3000,  minStock: 300,  category: 'Makanan', costPerUnit: 25 },
  { id: 'rm-026', name: 'Rice (Kaylan)',                unit: 'gram', stock: 10000, minStock: 1000, category: 'Makanan', costPerUnit: 12 },
  { id: 'rm-027', name: 'Egg',                          unit: 'pcs',  stock: 200,   minStock: 20,   category: 'Makanan', costPerUnit: 2500 },
  { id: 'rm-028', name: 'Tomato Sauce',                 unit: 'gram', stock: 3000,  minStock: 300,  category: 'Saus',    costPerUnit: 20 },
  { id: 'rm-029', name: 'Olive Oil',                    unit: 'ml',   stock: 1000,  minStock: 100,  category: 'Bumbu',   costPerUnit: 70 },
  { id: 'rm-030', name: 'Cream Sauce',                  unit: 'ml',   stock: 2000,  minStock: 200,  category: 'Saus',    costPerUnit: 45 },
  { id: 'rm-031', name: 'Bagel',                        unit: 'pcs',  stock: 100,   minStock: 10,   category: 'Makanan', costPerUnit: 5000 },
  { id: 'rm-032', name: 'Cream Cheese',                 unit: 'gram', stock: 2000,  minStock: 200,  category: 'Makanan', costPerUnit: 100 },
  { id: 'rm-033', name: 'Pancake Mix',                  unit: 'gram', stock: 3000,  minStock: 300,  category: 'Makanan', costPerUnit: 22 },
  { id: 'rm-034', name: 'Pudding Mix',                  unit: 'gram', stock: 2000,  minStock: 200,  category: 'Makanan', costPerUnit: 25 },
  { id: 'rm-035', name: 'Donat Dough',                  unit: 'gram', stock: 3000,  minStock: 300,  category: 'Makanan', costPerUnit: 20 },
  { id: 'rm-036', name: 'Ice Cream Scoop',              unit: 'pcs',  stock: 100,   minStock: 10,   category: 'Makanan', costPerUnit: 4000 },
  { id: 'rm-037', name: 'Cheese Slice',                 unit: 'gram', stock: 2000,  minStock: 200,  category: 'Makanan', costPerUnit: 80 },
  { id: 'rm-038', name: 'Croissant Dough',              unit: 'pcs',  stock: 8,     minStock: 10,   category: 'Makanan', costPerUnit: 8000 },
  { id: 'rm-039', name: 'Smoked Chicken',               unit: 'gram', stock: 5000,  minStock: 500,  category: 'Makanan', costPerUnit: 60 },
  { id: 'rm-040', name: 'Lemon Juice',                  unit: 'ml',   stock: 1000,  minStock: 100,  category: 'Buah',    costPerUnit: 50 },
  { id: 'rm-041', name: 'Air / Water',                  unit: 'ml',   stock: 50000, minStock: 5000, category: 'Lainnya', costPerUnit: 0.5 },
  { id: 'rm-042', name: 'Garlic / Garlic Sausage',      unit: 'gram', stock: 1000,  minStock: 100,  category: 'Bumbu',   costPerUnit: 25 },
  { id: 'rm-043', name: 'Fresh Vegetables',             unit: 'gram', stock: 3000,  minStock: 300,  category: 'Makanan', costPerUnit: 20 },
  { id: 'rm-044', name: 'Oat Milk',                     unit: 'ml',   stock: 180,   minStock: 500,  category: 'Susu',    costPerUnit: 22 },
];

const INITIAL_PRODUCTS = [
  { id: 'p-001', name: 'Welasih', category: 'Signature', price: 22000, sku: 'SIG-001', description: 'Coffee milk with touch of sweetness', variants: [
    { name: 'Ice', price: 22000, recipe: [{ rawMaterialId: 'rm-002', qty: 18 },{ rawMaterialId: 'rm-004', qty: 125 },{ rawMaterialId: 'rm-006', qty: 10 }] },
    { name: 'Hot', price: 26000, recipe: [{ rawMaterialId: 'rm-002', qty: 18 },{ rawMaterialId: 'rm-003', qty: 125 },{ rawMaterialId: 'rm-006', qty: 10 }] },
  ], recipe: [] },
  { id: 'p-003', name: 'Harum', category: 'Signature', price: 22000, sku: 'SIG-003', description: 'Coconut water serve with creamy foam', variants: [
    { name: 'Ice', price: 22000, recipe: [{ rawMaterialId: 'rm-016', qty: 100 },{ rawMaterialId: 'rm-005', qty: 30 },{ rawMaterialId: 'rm-006', qty: 5 },{ rawMaterialId: 'rm-008', qty: 10 },{ rawMaterialId: 'rm-018', qty: 3 }] },
    { name: 'Hot', price: 26000, recipe: [{ rawMaterialId: 'rm-016', qty: 100 },{ rawMaterialId: 'rm-005', qty: 30 },{ rawMaterialId: 'rm-006', qty: 5 },{ rawMaterialId: 'rm-008', qty: 10 },{ rawMaterialId: 'rm-018', qty: 3 }] },
  ], recipe: [] },
  { id: 'p-005', name: 'Wangi', category: 'Signature', price: 22000, sku: 'SIG-005', description: 'Coconut water mixed with berries and peach', variants: [
    { name: 'Ice', price: 22000, recipe: [{ rawMaterialId: 'rm-016', qty: 100 },{ rawMaterialId: 'rm-021', qty: 10 },{ rawMaterialId: 'rm-009', qty: 10 },{ rawMaterialId: 'rm-018', qty: 3 }] },
    { name: 'Hot', price: 26000, recipe: [{ rawMaterialId: 'rm-016', qty: 100 },{ rawMaterialId: 'rm-021', qty: 10 },{ rawMaterialId: 'rm-009', qty: 10 },{ rawMaterialId: 'rm-018', qty: 3 }] },
  ], recipe: [] },
  { id: 'p-007', name: 'Butter Beer', category: 'Signature', price: 25000, sku: 'SIG-007', description: 'Root beer with butterscotch foam', variants: [
    { name: 'Ice', price: 25000, recipe: [{ rawMaterialId: 'rm-015', qty: 110 },{ rawMaterialId: 'rm-019', qty: 8 },{ rawMaterialId: 'rm-020', qty: 30 }] },
    { name: 'Hot', price: 30000, recipe: [{ rawMaterialId: 'rm-015', qty: 100 },{ rawMaterialId: 'rm-019', qty: 8 },{ rawMaterialId: 'rm-020', qty: 30 }] },
  ], recipe: [] },
  { id: 'p-009', name: 'Magic Coffee', category: 'Kopi', price: 28000, sku: 'COF-001', description: 'Signature magic espresso blend',
    recipe: [{ rawMaterialId: 'rm-001', qty: 30 },{ rawMaterialId: 'rm-004', qty: 100 },{ rawMaterialId: 'rm-005', qty: 20 }] },
  { id: 'p-010', name: 'Split Coffee', category: 'Kopi', price: 28000, sku: 'COF-002', description: 'Split shot coffee',
    recipe: [{ rawMaterialId: 'rm-001', qty: 15 },{ rawMaterialId: 'rm-002', qty: 15 },{ rawMaterialId: 'rm-004', qty: 120 }] },
  { id: 'p-011', name: 'White Coffee', category: 'Kopi', price: 25000, sku: 'COF-003', description: 'White espresso with steamed milk',
    recipe: [{ rawMaterialId: 'rm-001', qty: 18 },{ rawMaterialId: 'rm-003', qty: 150 }] },
  { id: 'p-012', name: 'Black Coffee', category: 'Kopi', price: 20000, sku: 'COF-004', description: 'Classic black espresso',
    recipe: [{ rawMaterialId: 'rm-002', qty: 18 },{ rawMaterialId: 'rm-041', qty: 150 }] },
  { id: 'p-013', name: 'Pitch Black', category: 'Kopi', price: 22000, sku: 'COF-005', description: 'Dark espresso with peach and dried lime',
    recipe: [{ rawMaterialId: 'rm-002', qty: 30 },{ rawMaterialId: 'rm-009', qty: 15 },{ rawMaterialId: 'rm-041', qty: 100 },{ rawMaterialId: 'rm-017', qty: 5 }] },
  { id: 'p-014', name: 'Spanish Latte', category: 'Kopi', price: 22000, sku: 'COF-006', description: 'Espresso with condensed milk', variants: [
    { name: 'Ice', price: 22000, recipe: [{ rawMaterialId: 'rm-001', qty: 18 },{ rawMaterialId: 'rm-004', qty: 100 },{ rawMaterialId: 'rm-005', qty: 30 },{ rawMaterialId: 'rm-006', qty: 10 }] },
    { name: 'Hot', price: 26000, recipe: [{ rawMaterialId: 'rm-001', qty: 18 },{ rawMaterialId: 'rm-003', qty: 120 },{ rawMaterialId: 'rm-006', qty: 10 }] },
  ], recipe: [] },
  { id: 'p-016', name: 'Seasalt Latte', category: 'Kopi', price: 25000, sku: 'COF-008', description: 'Latte with salted caramel', variants: [
    { name: 'Ice', price: 25000, recipe: [{ rawMaterialId: 'rm-001', qty: 18 },{ rawMaterialId: 'rm-004', qty: 120 },{ rawMaterialId: 'rm-008', qty: 15 }] },
    { name: 'Hot', price: 29000, recipe: [{ rawMaterialId: 'rm-001', qty: 18 },{ rawMaterialId: 'rm-003', qty: 150 },{ rawMaterialId: 'rm-008', qty: 15 }] },
  ], recipe: [] },
  { id: 'p-018', name: 'Caramel Macchiato', category: 'Kopi', price: 25000, sku: 'COF-010', description: 'Espresso with caramel sauce and milk', variants: [
    { name: 'Ice', price: 25000, recipe: [{ rawMaterialId: 'rm-001', qty: 18 },{ rawMaterialId: 'rm-004', qty: 120 },{ rawMaterialId: 'rm-019', qty: 15 }] },
    { name: 'Hot', price: 29000, recipe: [{ rawMaterialId: 'rm-001', qty: 18 },{ rawMaterialId: 'rm-003', qty: 150 },{ rawMaterialId: 'rm-019', qty: 15 }] },
  ], recipe: [] },
  { id: 'p-020', name: 'Dirty Latte', category: 'Kopi', price: 28000, sku: 'COF-012', description: 'Espresso dirty poured over milk',
    recipe: [{ rawMaterialId: 'rm-002', qty: 30 },{ rawMaterialId: 'rm-003', qty: 150 }] },
  { id: 'p-021', name: 'Dirty Matcha', category: 'Non-Kopi', price: 30000, sku: 'NCF-001', description: 'Matcha with espresso shot',
    recipe: [{ rawMaterialId: 'rm-011', qty: 8 },{ rawMaterialId: 'rm-004', qty: 150 },{ rawMaterialId: 'rm-002', qty: 18 }] },
  { id: 'p-022', name: 'Matcha Berries', category: 'Non-Kopi', price: 28000, sku: 'NCF-002', description: 'Matcha with berries',
    recipe: [{ rawMaterialId: 'rm-011', qty: 8 },{ rawMaterialId: 'rm-004', qty: 120 },{ rawMaterialId: 'rm-021', qty: 20 }] },
  { id: 'p-023', name: 'Matcha Ice Cream', category: 'Non-Kopi', price: 28000, sku: 'NCF-003', description: 'Matcha with ice cream scoop',
    recipe: [{ rawMaterialId: 'rm-011', qty: 10 },{ rawMaterialId: 'rm-004', qty: 100 },{ rawMaterialId: 'rm-036', qty: 1 }] },
  { id: 'p-024', name: 'Coconut Matcha', category: 'Non-Kopi', price: 28000, sku: 'NCF-004', description: 'Matcha with coconut water',
    recipe: [{ rawMaterialId: 'rm-011', qty: 8 },{ rawMaterialId: 'rm-016', qty: 150 }] },
  { id: 'p-025', name: 'Matcha Latte', category: 'Non-Kopi', price: 25000, sku: 'NCF-005', description: 'Classic matcha latte', variants: [
    { name: 'Ice', price: 25000, recipe: [{ rawMaterialId: 'rm-011', qty: 8 },{ rawMaterialId: 'rm-004', qty: 150 },{ rawMaterialId: 'rm-005', qty: 20 }] },
    { name: 'Hot', price: 29000, recipe: [{ rawMaterialId: 'rm-011', qty: 8 },{ rawMaterialId: 'rm-003', qty: 150 }] },
  ], recipe: [] },
  { id: 'p-027', name: 'Charcoal Latte', category: 'Non-Kopi', price: 25000, sku: 'NCF-007', description: 'Activated charcoal latte', variants: [
    { name: 'Ice', price: 25000, recipe: [{ rawMaterialId: 'rm-012', qty: 5 },{ rawMaterialId: 'rm-004', qty: 150 },{ rawMaterialId: 'rm-005', qty: 20 }] },
    { name: 'Hot', price: 29000, recipe: [{ rawMaterialId: 'rm-012', qty: 5 },{ rawMaterialId: 'rm-003', qty: 150 }] },
  ], recipe: [] },
  { id: 'p-029', name: 'Chocolate Foam', category: 'Non-Kopi', price: 25000, sku: 'NCF-009', description: 'Chocolate with creamy foam', variants: [
    { name: 'Ice', price: 25000, recipe: [{ rawMaterialId: 'rm-013', qty: 20 },{ rawMaterialId: 'rm-004', qty: 120 },{ rawMaterialId: 'rm-005', qty: 30 }] },
    { name: 'Hot', price: 29000, recipe: [{ rawMaterialId: 'rm-013', qty: 20 },{ rawMaterialId: 'rm-003', qty: 150 }] },
  ], recipe: [] },
  { id: 'p-031', name: 'Peach Tea', category: 'Non-Kopi', price: 22000, sku: 'NCF-011', description: 'Earl grey with peach syrup', variants: [
    { name: 'Ice', price: 22000, recipe: [{ rawMaterialId: 'rm-014', qty: 5 },{ rawMaterialId: 'rm-009', qty: 20 },{ rawMaterialId: 'rm-041', qty: 200 }] },
    { name: 'Hot', price: 26000, recipe: [{ rawMaterialId: 'rm-014', qty: 5 },{ rawMaterialId: 'rm-009', qty: 20 },{ rawMaterialId: 'rm-041', qty: 200 }] },
  ], recipe: [] },
  { id: 'p-033', name: 'Watermelon Tea', category: 'Non-Kopi', price: 22000, sku: 'NCF-013', description: 'Earl grey with watermelon syrup', variants: [
    { name: 'Ice', price: 22000, recipe: [{ rawMaterialId: 'rm-014', qty: 5 },{ rawMaterialId: 'rm-010', qty: 20 },{ rawMaterialId: 'rm-041', qty: 200 }] },
    { name: 'Hot', price: 26000, recipe: [{ rawMaterialId: 'rm-014', qty: 5 },{ rawMaterialId: 'rm-010', qty: 20 },{ rawMaterialId: 'rm-041', qty: 200 }] },
  ], recipe: [] },
  { id: 'p-041', name: 'Croissant Butter', category: 'Snack', price: 24000, sku: 'FOD-001', description: 'Buttery flaky croissant',
    recipe: [{ rawMaterialId: 'rm-038', qty: 1 }] },
  { id: 'p-042', name: 'Bagel Cream Cheese', category: 'Snack', price: 32000, sku: 'FOD-002', description: 'Toasted bagel with cream cheese',
    recipe: [{ rawMaterialId: 'rm-031', qty: 1 },{ rawMaterialId: 'rm-032', qty: 50 }] },
  { id: 'p-043', name: 'French Fries', category: 'Snack', price: 25000, sku: 'FOD-003', description: 'Crispy golden fries',
    recipe: [{ rawMaterialId: 'rm-024', qty: 180 }] },
  { id: 'p-044', name: 'Spaghetti Aglio', category: 'Makanan', price: 38000, sku: 'FOD-004', description: 'Spaghetti aglio e olio',
    recipe: [{ rawMaterialId: 'rm-023', qty: 160 },{ rawMaterialId: 'rm-029', qty: 15 },{ rawMaterialId: 'rm-042', qty: 10 },{ rawMaterialId: 'rm-043', qty: 40 }] },
  { id: 'p-045', name: 'Chicken Rice Bowl', category: 'Makanan', price: 42000, sku: 'FOD-005', description: 'Grilled chicken over rice',
    recipe: [{ rawMaterialId: 'rm-022', qty: 150 },{ rawMaterialId: 'rm-026', qty: 200 },{ rawMaterialId: 'rm-043', qty: 50 }] },
  { id: 'p-046', name: 'Pancake Maple', category: 'Snack', price: 30000, sku: 'FOD-006', description: 'Fluffy pancake with maple',
    recipe: [{ rawMaterialId: 'rm-033', qty: 120 },{ rawMaterialId: 'rm-027', qty: 1 }] },
  { id: 'p-047', name: 'Donat Gula', category: 'Snack', price: 15000, sku: 'FOD-007', description: 'Classic sugar donut',
    recipe: [{ rawMaterialId: 'rm-035', qty: 90 }] },
  { id: 'p-048', name: 'Pudding Karamel', category: 'Snack', price: 18000, sku: 'FOD-008', description: 'Soft caramel pudding',
    recipe: [{ rawMaterialId: 'rm-034', qty: 100 },{ rawMaterialId: 'rm-019', qty: 15 }] },
  { id: 'p-049', name: 'Smoked Chicken Croissant', category: 'Makanan', price: 45000, sku: 'FOD-009', description: 'Croissant with smoked chicken',
    recipe: [{ rawMaterialId: 'rm-038', qty: 1 },{ rawMaterialId: 'rm-039', qty: 60 },{ rawMaterialId: 'rm-037', qty: 30 },{ rawMaterialId: 'rm-043', qty: 30 }] },
];

const INITIAL_EMPLOYEES = [
  { id: 'emp-001', name: 'Bowo Susanto',  username: 'admin', passwordHash: 'demo:admin123', pin: '1111', role: 'admin',   division: 'Manager / Owner', phone: '08111000001', email: 'bowo@welasih.id',  status: 'active', joinDate: '2022-06-01' },
  { id: 'emp-002', name: 'Ratna Dewi',    username: 'ratna', passwordHash: 'demo:kasir123', pin: '2222', role: 'cashier', division: 'Bar & Kasir',     phone: '08111000002', email: 'ratna@welasih.id', status: 'active', joinDate: '2022-08-15' },
  { id: 'emp-003', name: 'Fajar Nugroho', username: 'fajar', passwordHash: 'demo:kasir123', pin: '3333', role: 'cashier', division: 'Barista',         phone: '08111000003', email: 'fajar@welasih.id', status: 'active', joinDate: '2023-01-10' },
  { id: 'emp-004', name: 'Bagas Pratama', username: 'bagas', passwordHash: 'demo:kasir123', pin: '4444', role: 'cashier', division: 'Kitchen',         phone: '08111000004', email: 'bagas@welasih.id', status: 'active', joinDate: '2023-04-05' },
];

const INITIAL_CUSTOMERS = [
  { id: 'cust-001', name: 'Hendra Wijaya',    phone: '08211100001', email: 'hendra@email.com', totalVisits: 24, totalSpent: 876000,  loyaltyPoints: 87,  joinDate: '2022-09-01' },
  { id: 'cust-002', name: 'Sari Puspita',     phone: '08211100002', email: 'sari@email.com',   totalVisits: 18, totalSpent: 612000,  loyaltyPoints: 61,  joinDate: '2022-11-15' },
  { id: 'cust-003', name: 'Dimas Prakoso',    phone: '08211100003', email: 'dimas@email.com',  totalVisits: 31, totalSpent: 1143000, loyaltyPoints: 114, joinDate: '2022-07-20' },
  { id: 'cust-004', name: 'Novia Rahayu',     phone: '08211100004', email: 'novia@email.com',  totalVisits: 9,  totalSpent: 288000,  loyaltyPoints: 28,  joinDate: '2023-03-10' },
  { id: 'cust-005', name: 'Galih Santosa',    phone: '08211100005', email: 'galih@email.com',  totalVisits: 42, totalSpent: 1764000, loyaltyPoints: 176, joinDate: '2022-05-05' },
  { id: 'cust-006', name: 'Putri Handayani',  phone: '08211100006', email: 'putri@email.com',  totalVisits: 15, totalSpent: 495000,  loyaltyPoints: 49,  joinDate: '2023-02-28' },
  { id: 'cust-007', name: 'Rizky Firmansyah', phone: '08211100007', email: 'rizky@email.com',  totalVisits: 7,  totalSpent: 196000,  loyaltyPoints: 19,  joinDate: '2023-06-01' },
];

const INITIAL_DISCOUNTS = [
  { id: 'disc-001', code: 'HAPPY15',  name: 'Happy Hour Siang',    type: 'percent', value: 15,   memberOnly: false, minPurchase: 0,     productIds: [], startDate: todayStr(), endDate: futureDateStr(14), isActive: true, createdAt: new Date().toISOString(), createdBy: 'admin' },
  { id: 'disc-002', code: 'MEMBER10', name: 'Diskon Member Setia', type: 'percent', value: 10,   memberOnly: true,  minPurchase: 50000, productIds: [], startDate: todayStr(), endDate: futureDateStr(30), isActive: true, createdAt: new Date().toISOString(), createdBy: 'admin' },
  { id: 'disc-003', code: 'SORE5K',   name: 'Potongan Ngopi Sore', type: 'fixed',   value: 5000, memberOnly: false, minPurchase: 40000, productIds: [], startDate: todayStr(), endDate: futureDateStr(60), isActive: true, createdAt: new Date().toISOString(), createdBy: 'admin' },
];

const INITIAL_SETTINGS = {
  businessName: 'Welasih Coffee',
  address: 'Jl. Raya Welasih No. 12, Sidoarjo, Jawa Timur',
  phone: '0318-123456',
  taxRate: 0,
  serviceCharge: 0,
  currency: 'IDR',
  enableTableNumber: false,
  takeawayPackagingFee: 2000,
  staffMealQuotaPerShift: 1,
  calibrationLimitPerShift: 3,
  pointsValue: POINTS_VALUE,
  pointsRate: POINTS_RATE,
  receiptFooter: 'Terima kasih sudah mampir ke Welasih Coffee. Sampai jumpa lagi!',
};

function todayStr() { return new Date().toISOString().split('T')[0]; }
function futureDateStr(days) { return new Date(Date.now() + days * 86400000).toISOString().split('T')[0]; }

export function computeHpp(product, variantName, rawMaterials, customizations = {}) {
  return calcHpp(product, variantName, rawMaterials, customizations);
}

export function getMaxCraftableQty(product, variantName, rawMaterials, currentCart = [], allProducts = null, customizations = {}) {
  const catalog = allProducts && allProducts.length ? allProducts : productsStore.getAll();
  return calcMaxCraftable(product, variantName, rawMaterials, currentCart, catalog, customizations);
}

function generateSeedOrders(products, customers, rawMaterials) {
  const orders = [];
  const cashiers = [
    { id: 'emp-001', name: 'Bowo Susanto' },
    { id: 'emp-002', name: 'Ratna Dewi' },
    { id: 'emp-003', name: 'Fajar Nugroho' },
  ];
  const orderTypes = ['Dine-in', 'Takeaway', 'Dine-in', 'Takeaway', 'Dine-in', 'Dine-in'];
  const payMethods = ['Tunai', 'QRIS', 'EDC', 'Tunai', 'QRIS', 'EDC'];
  const edcBanks   = ['BCA', 'Mandiri', 'BRI', 'BNI'];
  const custIds    = [null, 'cust-001', null, 'cust-002', 'cust-003', null, 'cust-004', 'cust-005', null];
  const now = new Date();
  let orderSeq = 1;

  function seededRand(seed) {
    let s = (seed + 0x9e3779b9) | 0;
    s = Math.imul(s ^ (s >>> 16), 0x45d9f3b);
    s = Math.imul(s ^ (s >>> 16), 0x45d9f3b);
    return (s ^ (s >>> 16)) >>> 0;
  }

  for (let d = 29; d >= 0; d--) {
    const date = new Date(now);
    date.setDate(date.getDate() - d);
    const dow = date.getDay();
    const isWeekend = dow === 0 || dow === 5 || dow === 6;
    const baseCount = isWeekend ? 11 : 6;
    const dayCount = baseCount + (seededRand(d * 7) % 4);

    for (let o = 0; o < dayCount; o++) {
      const rng1       = seededRand(d * 100 + o * 13 + 1);
      const rng2       = seededRand(d * 100 + o * 13 + 2);
      const rng3       = seededRand(d * 100 + o * 13 + 3);
      const cashier    = cashiers[o % cashiers.length];
      const orderType  = orderTypes[rng1 % orderTypes.length];
      const todayCycle = ['Tunai', 'QRIS', 'EDC', 'Tunai', 'QRIS', 'EDC'];
      const payMethod  = d === 0 ? todayCycle[o % todayCycle.length] : payMethods[rng2 % payMethods.length];
      const edcBank    = edcBanks[rng3 % edcBanks.length];
      const edcApproval = payMethod === 'EDC' ? String(100000 + (rng3 % 900000)) : null;
      const customerId = custIds[(d + o) % custIds.length];
      const customer   = customerId ? customers.find(c => c.id === customerId) : null;
      const numItems   = 1 + (seededRand(d * 50 + o) % 3);
      const items      = [];

      for (let i = 0; i < numItems; i++) {
        const rngP  = seededRand(d * 1000 + o * 20 + i * 7 + 3);
        const rngQ  = seededRand(d * 1000 + o * 20 + i * 7 + 5);
        const prod  = products[rngP % products.length];
        const variant = prod.variants ? prod.variants[i % prod.variants.length] : null;
        const price = variant ? variant.price : prod.price;
        const qty   = 1 + (rngQ % 3);
        const hpp   = computeHpp(prod, variant ? variant.name : null, rawMaterials);
        items.push({
          productId: prod.id,
          name: prod.name,
          category: prod.category,
          variant: variant ? variant.name : null,
          price, qty, subtotal: price * qty, discountAmount: 0, hpp,
        });
      }

      const subtotal = items.reduce((s, i) => s + i.subtotal, 0);
      const total    = subtotal;
      const totalHpp = items.reduce((s, i) => s + i.hpp * i.qty, 0);

      const orderDate = new Date(date);
      if (d === 0) {
        const shiftFloor = new Date(now);
        shiftFloor.setHours(Math.min(8, now.getHours()), 0, 0, 0);
        const spanMs = Math.max(15 * 60000, now.getTime() - shiftFloor.getTime() - 60000);
        const stepMs = Math.floor(spanMs / (dayCount + 1));
        orderDate.setTime(shiftFloor.getTime() + stepMs * (o + 1));
      } else {
        orderDate.setHours(8 + ((o * 2) % 12), (seededRand(o * 7) % 60), 0, 0);
      }

      const cashAmount = payMethod === 'Tunai' ? total : 0;
      const qrisAmount = payMethod === 'QRIS' ? total : 0;

      const id = `ORD-${String(orderSeq++).padStart(5, '0')}`;
      orders.push({
        id, items, subtotal, markup: 0, discount: 0, promoDiscount: 0, discountName: null, tax: 0, total, totalHpp,
        paymentMethod: payMethod, cashAmount, qrisAmount,
        edcBank: payMethod === 'EDC' ? edcBank : null,
        edcApproval,
        orderType,
        cashierId: cashier.id, cashierName: cashier.name,
        customerId, customerName: customer ? customer.name : null,
        pointsRedeemed: 0, pointsEarned: customer ? Math.floor(total / POINTS_RATE) : 0,
        createdAt: orderDate.toISOString(), status: 'completed', receiptNo: id,
      });
    }
  }
  return orders;
}

function seedDemoData() {
  const products      = INITIAL_PRODUCTS;
  const rawMaterials  = JSON.parse(JSON.stringify(INITIAL_RAW_MATERIALS));
  const customers     = JSON.parse(JSON.stringify(INITIAL_CUSTOMERS));
  const orders        = generateSeedOrders(products, customers, rawMaterials);
  const shiftStart    = (() => { const st = new Date(); st.setHours(Math.min(8, st.getHours()), 0, 0, 0); return st; })();
  const fajarClockIn  = new Date(shiftStart.getTime() + 2 * 60000).toISOString();
  const cal1Time      = new Date(shiftStart.getTime() + 5 * 60000).toISOString();
  const cal2Time      = new Date(shiftStart.getTime() + 12 * 60000).toISOString();

  const internalUsages = [
    {
      id: 'INT-00001',
      shiftId: 'shift-001',
      type: 'calibration',
      presetId: 'black_arabica',
      itemLabel: 'Kalibrasi Black (Arabica)',
      employeeId: 'emp-002',
      employeeName: 'Ratna Dewi',
      actor: 'ratna',
      actorRole: 'cashier',
      hppCost: 5430,
      ingredients: [
        { rawMaterialId: 'rm-001', name: 'Arabica Argopuro', qty: 18, unit: 'gram' },
        { rawMaterialId: 'rm-041', name: 'Air / Water', qty: 60, unit: 'ml' },
      ],
      notes: 'Dial-in pagi mesin espresso (28 detik)',
      status: 'active',
      flagged: false,
      flagReason: null,
      verified: false,
      verifiedBy: null,
      verifiedAt: null,
      verifiedNote: null,
      voidReason: null,
      voidedBy: null,
      voidedAt: null,
      createdAt: cal1Time,
    },
    {
      id: 'INT-00002',
      shiftId: 'shift-001',
      type: 'calibration',
      presetId: 'white_fresh',
      itemLabel: 'Kalibrasi White (Freshmilk)',
      employeeId: 'emp-003',
      employeeName: 'Fajar Nugroho',
      actor: 'ratna',
      actorRole: 'cashier',
      hppCost: 7800,
      ingredients: [
        { rawMaterialId: 'rm-001', name: 'Arabica Argopuro', qty: 18, unit: 'gram' },
        { rawMaterialId: 'rm-003', name: 'Freshmilk Greenfields', qty: 120, unit: 'ml' },
      ],
      notes: 'Cek ekstraksi dan tekstur steaming susu pagi',
      status: 'active',
      flagged: false,
      flagReason: null,
      verified: false,
      verifiedBy: null,
      verifiedAt: null,
      verifiedNote: null,
      voidReason: null,
      voidedBy: null,
      voidedAt: null,
      createdAt: cal2Time,
    },
  ];

  const auditLogs = [
    { id: 'AUD-00001', actor: 'admin',  role: 'admin',   event: 'AUTH',           details: 'Login pertama ke sistem', createdAt: new Date(Date.now() - 14 * 86400000).toISOString() },
    { id: 'AUD-00002', actor: 'ratna',  role: 'cashier', event: 'AUTH',           details: 'Login shift pagi',        createdAt: new Date(Date.now() - 7 * 86400000).toISOString() },
    { id: 'AUD-00003', actor: 'admin',  role: 'admin',   event: 'DISCOUNT',       details: 'Diskon "Happy Hour Siang" ditambahkan', createdAt: new Date(Date.now() - 3 * 86400000).toISOString() },
    { id: 'AUD-00004', actor: 'admin',  role: 'admin',   event: 'STOCK_OPNAME',   details: 'Stok "Arabica Argopuro" +500 gram (restock supplier)', createdAt: new Date(Date.now() - 86400000).toISOString() },
    { id: 'AUD-00005', actor: 'fajar',  role: 'cashier', event: 'STAFF_CLOCK_IN', details: 'Fajar Nugroho (Barista) absen masuk via PIN pada shift-001', createdAt: fajarClockIn },
    { id: 'AUD-00006', actor: 'ratna',  role: 'cashier', event: 'CALIBRATION',    details: 'INT-00001 Kalibrasi Black (Arabica) untuk Ratna Dewi (HPP Rp 5.430)', createdAt: cal1Time },
    { id: 'AUD-00007', actor: 'ratna',  role: 'cashier', event: 'CALIBRATION',    details: 'INT-00002 Kalibrasi White (Freshmilk) untuk Fajar Nugroho (HPP Rp 7.800)', createdAt: cal2Time },
  ];
  const stockMutations = [
    { id: 'MUT-001', rawMaterialId: 'rm-001', rawMaterialName: 'Arabica Argopuro', before: 4500, after: 5000, delta: 500, reason: 'Restock Supplier', notes: 'Order mingguan', actor: 'admin', createdAt: new Date(Date.now() - 86400000).toISOString() },
    { id: 'MUT-002', rawMaterialId: 'rm-011', rawMaterialName: 'Matcha Powder', before: 1800, after: 2000, delta: 200, reason: 'Restock Supplier', notes: 'Restock Matcha', actor: 'admin', createdAt: new Date(Date.now() - 2 * 86400000).toISOString() },
    { id: 'MUT-003', rawMaterialId: 'rm-001', rawMaterialName: 'Arabica Argopuro', before: 5036, after: 5018, delta: -18, reason: 'Kalibrasi Espresso', notes: 'INT-00001 - Kalibrasi Black (Arabica)', actor: 'ratna', createdAt: cal1Time },
    { id: 'MUT-004', rawMaterialId: 'rm-003', rawMaterialName: 'Freshmilk Greenfields', before: 10120, after: 10000, delta: -120, reason: 'Kalibrasi Espresso', notes: 'INT-00002 - Kalibrasi White (Freshmilk)', actor: 'ratna', createdAt: cal2Time },
  ];

  safeWrite(KEYS.CATEGORIES,      INITIAL_CATEGORIES);
  safeWrite(KEYS.PRODUCTS,        products);
  safeWrite(KEYS.RAW_MATERIALS,   rawMaterials);
  safeWrite(KEYS.EMPLOYEES,       INITIAL_EMPLOYEES);
  safeWrite(KEYS.CUSTOMERS,       customers);
  safeWrite(KEYS.DISCOUNTS,       INITIAL_DISCOUNTS);
  safeWrite(KEYS.SETTINGS,        INITIAL_SETTINGS);
  safeWrite(KEYS.ORDERS,          orders);
  safeWrite(KEYS.SHIFTS,          [{
    id: 'shift-001',
    cashierId: 'emp-002',
    cashierName: 'Ratna Dewi',
    dutyEmployeeIds: ['emp-002', 'emp-003'],
    clockIns: [
      { employeeId: 'emp-002', employeeName: 'Ratna Dewi', time: shiftStart.toISOString(), method: 'shift_open' },
      { employeeId: 'emp-003', employeeName: 'Fajar Nugroho', time: fajarClockIn, method: 'pin' },
    ],
    openingCash: 300000,
    status: 'active',
    startTime: shiftStart.toISOString(),
    notes: 'Shift pagi',
  }]);
  safeWrite(KEYS.INTERNAL_USAGES, internalUsages);
  safeWrite(KEYS.AUDIT_LOGS,      auditLogs);
  safeWrite(KEYS.STOCK_MUTATIONS, stockMutations);

  const todayOrders = orders.filter(o => o.createdAt.startsWith(todayStr()));
  const productLookup = buildProductLookup(products);
  const queueSeed = [];
  const stages = ['Menunggu', 'Diracik', 'Menunggu', 'Siap Diambil'];
  const waitOffsetsSec = [1080, 540, 210, 110];
  todayOrders.slice(0, 4).forEach((o, oi) => {
    const paidIso = new Date(Date.now() - (waitOffsetsSec[oi] || 180) * 1000).toISOString();
    o.items.slice(0, 2).forEach((item, ii) => {
      const station = getItemStation(item, productLookup, INITIAL_CATEGORIES);
      queueSeed.push({
        id: `${o.id}-T${ii + 1}`,
        orderId: o.id,
        productId: item.productId,
        category: item.category || null,
        station,
        tableTag: o.orderType === 'Dine-in' ? `Meja ${String(oi + 1).padStart(2, '0')}` : 'Antrean',
        orderType: o.orderType,
        fulfillmentType: o.orderType,
        customerName: o.customerName,
        itemName: `${item.name}${item.variant ? ' (' + item.variant + ')' : ''}`,
        variant: item.variant || null,
        qty: item.qty,
        cupSize: station === 'bar' ? 'regular' : '',
        mods: station === 'bar' ? (ii === 0 ? ['ICE', 'LESS SUGAR'] : ii === 1 ? ['OAT MILK'] : null) : null,
        stage: stages[oi % stages.length],
        paidAt: paidIso,
        stageTimes: { Menunggu: paidIso },
      });
    });
  });
  safeWrite(KEYS.BARISTA_QUEUE, queueSeed);
  safeWrite(KEYS.SEEDED,          true);
}

export async function rechainAuditLogs() {
  const all = safeRead(KEYS.AUDIT_LOGS, []).slice().sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  let prevHash = GENESIS_HASH;
  for (const entry of all) {
    entry.prevHash = prevHash;
    entry.entryHash = await computeEntryHash(entry);
    prevHash = entry.entryHash;
  }
  safeWrite(KEYS.AUDIT_LOGS, all);
}

export function initStore() {
  if (typeof window === 'undefined') return;
  if (!safeRead(KEYS.SEEDED, false)) { seedDemoData(); rechainAuditLogs(); }
}

export async function resetDemoData() {
  if (typeof window === 'undefined') return;
  Object.values(KEYS).forEach(k => { try { localStorage.removeItem(k); } catch {} });
  seedDemoData();
  await rechainAuditLogs();
}

export const categoriesStore = {
  getAll: () => {
    const stored = safeRead(KEYS.CATEGORIES, null);
    if (Array.isArray(stored) && stored.length > 0) return stored;
    safeWrite(KEYS.CATEGORIES, INITIAL_CATEGORIES);
    return INITIAL_CATEGORIES;
  },
  add: ({ name, station = 'bar' }) => {
    const cleanName = String(name || '').trim().slice(0, 40);
    if (!cleanName) throw new Error('Nama kategori wajib diisi');
    const all = categoriesStore.getAll();
    if (all.some(c => c.name.toLowerCase() === cleanName.toLowerCase())) {
      throw new Error(`Kategori "${cleanName}" sudah ada`);
    }
    const entry = {
      id: genId('cat'),
      name: cleanName,
      station: station === 'kitchen' ? 'kitchen' : 'bar',
    };
    const next = [...all, entry];
    safeWrite(KEYS.CATEGORIES, next);
    return entry;
  },
  update: (id, { name, station }) => {
    const all = categoriesStore.getAll();
    const idx = all.findIndex(c => c.id === id);
    if (idx === -1) throw new Error('Kategori tidak ditemukan');
    const oldName = all[idx].name;
    const cleanName = name !== undefined ? String(name).trim().slice(0, 40) : oldName;
    if (!cleanName) throw new Error('Nama kategori tidak boleh kosong');
    if (all.some(c => c.id !== id && c.name.toLowerCase() === cleanName.toLowerCase())) {
      throw new Error(`Kategori "${cleanName}" sudah digunakan`);
    }
    const nextStation = station === 'kitchen' || station === 'bar' ? station : all[idx].station;
    const updated = { ...all[idx], name: cleanName, station: nextStation };
    const next = all.map(c => (c.id === id ? updated : c));
    safeWrite(KEYS.CATEGORIES, next);

    if (cleanName !== oldName) {
      const products = safeRead(KEYS.PRODUCTS, []);
      const migrated = products.map(p => (p.category === oldName ? { ...p, category: cleanName } : p));
      safeWrite(KEYS.PRODUCTS, migrated);
    }
    return updated;
  },
  delete: (id) => {
    const all = categoriesStore.getAll();
    const target = all.find(c => c.id === id);
    if (!target) throw new Error('Kategori tidak ditemukan');
    const products = safeRead(KEYS.PRODUCTS, []);
    const usedCount = products.filter(p => p.category === target.name).length;
    if (usedCount > 0) {
      throw new Error(`Kategori "${target.name}" masih dipakai oleh ${usedCount} menu. Pindahkan menu terlebih dahulu.`);
    }
    safeWrite(KEYS.CATEGORIES, all.filter(c => c.id !== id));
    return { success: true };
  },
};

export const productsStore = {
  getAll: (params = {}) => {
    let all = safeRead(KEYS.PRODUCTS, []);
    if (params.category) all = all.filter(p => p.category === params.category);
    if (params.search)   all = all.filter(p => p.name.toLowerCase().includes(params.search.toLowerCase()));
    return all;
  },
  getCategories: () => categoriesStore.getAll().map(c => c.name),
  getById: (id) => safeRead(KEYS.PRODUCTS, []).find(p => p.id === id) || null,
  add: (data) => {
    const all = safeRead(KEYS.PRODUCTS, []);
    const p = { ...data, id: genId('p') };
    all.push(p);
    safeWrite(KEYS.PRODUCTS, all);
    return p;
  },
  update: (id, data) => {
    const all = safeRead(KEYS.PRODUCTS, []);
    const idx = all.findIndex(p => p.id === id);
    if (idx === -1) throw new Error('Produk tidak ditemukan');
    all[idx] = { ...all[idx], ...data, id };
    safeWrite(KEYS.PRODUCTS, all);
    return all[idx];
  },
  delete: (id) => {
    safeWrite(KEYS.PRODUCTS, safeRead(KEYS.PRODUCTS, []).filter(p => p.id !== id));
  },
};

export const rawMaterialsStore = {
  getAll: () => safeRead(KEYS.RAW_MATERIALS, []),
  getById: (id) => safeRead(KEYS.RAW_MATERIALS, []).find(r => r.id === id) || null,
  update: (id, data) => {
    const all = safeRead(KEYS.RAW_MATERIALS, []);
    const idx = all.findIndex(r => r.id === id);
    if (idx === -1) throw new Error('Bahan baku tidak ditemukan');
    all[idx] = { ...all[idx], ...data, id };
    safeWrite(KEYS.RAW_MATERIALS, all);
    return all[idx];
  },
  add: (data) => {
    const all = safeRead(KEYS.RAW_MATERIALS, []);
    const r = { ...data, id: genId('rm') };
    all.push(r);
    safeWrite(KEYS.RAW_MATERIALS, all);
    return r;
  },
  delete: (id) => {
    safeWrite(KEYS.RAW_MATERIALS, safeRead(KEYS.RAW_MATERIALS, []).filter(r => r.id !== id));
  },
};

export const internalUsagesStore = {
  getAll: (params = {}) => {
    let all = safeRead(KEYS.INTERNAL_USAGES, []);
    if (params.shiftId)  all = all.filter(u => u.shiftId === params.shiftId);
    if (params.type)     all = all.filter(u => u.type === params.type);
    if (params.dateFrom) all = all.filter(u => u.createdAt.split('T')[0] >= params.dateFrom);
    if (params.dateTo)   all = all.filter(u => u.createdAt.split('T')[0] <= params.dateTo);
    return all.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  },
  record: (data) => {
    const shiftId = data.shiftId;
    if (!shiftId) throw new Error('Shift aktif wajib dibuka sebelum mencatat pemakaian internal');

    const type = data.type;
    if (!['staff_meal', 'calibration'].includes(type)) {
      throw new Error('Jenis pemakaian internal harus Staff Meal atau Kalibrasi Espresso');
    }

    const settings     = settingsStore.get();
    const allUsages    = safeRead(KEYS.INTERNAL_USAGES, []);
    const rawMaterials = safeRead(KEYS.RAW_MATERIALS, []);
    const products     = safeRead(KEYS.PRODUCTS, []);
    const shifts       = safeRead(KEYS.SHIFTS, []);
    const shift        = shifts.find(s => s.id === shiftId) || null;

    const employeeId   = data.employeeId || data.actor || 'staff';
    const employeeName = String(data.employeeName || data.actor || 'Staf').trim();
    const actor        = data.actor || employeeName;
    const actorRole    = data.actorRole || 'cashier';

    if (
      type === 'staff_meal' &&
      actorRole !== 'admin' &&
      shift &&
      Array.isArray(shift.dutyEmployeeIds) &&
      shift.dutyEmployeeIds.length > 0 &&
      !shift.dutyEmployeeIds.includes(employeeId)
    ) {
      throw new Error(`${employeeName} belum absen masuk di shift ini. Minta staf tersebut absen masuk via PIN terlebih dahulu.`);
    }

    const policy = evaluateInternalUsagePolicy({
      type,
      shiftId,
      employeeId,
      existingUsages: allUsages,
      staffMealQuota: settings.staffMealQuotaPerShift ?? 1,
      calibrationWarnLimit: settings.calibrationLimitPerShift ?? 3,
    });

    let flagged = policy.flagged;
    let flagReason = policy.reason;

    if (!policy.allowed) {
      const canOverride = actorRole === 'admin' && data.adminOverride && String(data.overrideReason || '').trim();
      if (!canOverride) {
        throw new Error(policy.reason || 'Kuota pemakaian internal untuk shift ini sudah tercapai');
      }
      flagged = true;
      flagReason = `Override Admin: ${String(data.overrideReason).trim().slice(0, 120)}`;
    }

    let recipe = [];
    let itemLabel = '';
    let productId = null;
    let variantName = null;
    let presetId = null;

    if (type === 'staff_meal') {
      const prod = products.find(p => p.id === data.productId);
      if (!prod) throw new Error('Pilih menu jatah staf terlebih dahulu');
      productId = prod.id;
      const variant = data.variant && prod.variants
        ? prod.variants.find(v => v.name === data.variant)
        : (prod.variants?.length ? prod.variants[0] : null);
      variantName = variant ? variant.name : null;
      recipe = (variant ? variant.recipe : (prod.recipe || [])).map(r => ({ ...r }));
      itemLabel = `${prod.name}${variantName ? ` (${variantName})` : ''}`;
    } else {
      const preset = CALIBRATION_PRESETS.find(p => p.id === data.presetId) || CALIBRATION_PRESETS[0];
      presetId = preset.id;
      recipe = preset.recipe.map(r => ({ ...r }));
      itemLabel = preset.label;
    }

    if (!recipe.length) throw new Error('Resep BOM tidak ditemukan untuk item ini');

    for (const r of recipe) {
      const mat = rawMaterials.find(m => m.id === r.rawMaterialId);
      if (!mat) continue;
      if (mat.stock < r.qty) {
        throw new Error(`Stok ${mat.name} tidak mencukupi (tersedia ${mat.stock} ${mat.unit}, butuh ${r.qty} ${mat.unit})`);
      }
    }

    const id = `INT-${String(allUsages.length + 1).padStart(5, '0')}`;
    const createdAt = new Date().toISOString();
    const hppCost = Math.round(computeRecipeCost(recipe, rawMaterials));
    const cleanNotes = String(data.notes || '').trim().slice(0, 140);
    const reasonLabel = type === 'staff_meal' ? 'Staff Meal' : 'Kalibrasi Espresso';

    const deductedIngredients = [];
    recipe.forEach(r => {
      const idx = rawMaterials.findIndex(m => m.id === r.rawMaterialId);
      if (idx === -1) return;
      const before = rawMaterials[idx].stock;
      const after = Math.max(0, before - r.qty);
      rawMaterials[idx].stock = after;
      deductedIngredients.push({
        rawMaterialId: rawMaterials[idx].id,
        name: rawMaterials[idx].name,
        qty: r.qty,
        unit: rawMaterials[idx].unit,
      });
      stockMutationsStore.add({
        rawMaterialId: rawMaterials[idx].id,
        rawMaterialName: rawMaterials[idx].name,
        before,
        after,
        delta: -r.qty,
        reason: reasonLabel,
        notes: `${id} - ${itemLabel}${cleanNotes ? ` (${cleanNotes})` : ''}`,
        actor,
      });
    });
    safeWrite(KEYS.RAW_MATERIALS, rawMaterials);

    const record = {
      id,
      shiftId,
      type,
      productId,
      variant: variantName,
      presetId,
      itemLabel,
      employeeId,
      employeeName,
      actor,
      actorRole,
      hppCost,
      ingredients: deductedIngredients,
      notes: cleanNotes,
      status: 'active',
      flagged,
      flagReason: flagged ? flagReason : null,
      verified: false,
      verifiedBy: null,
      verifiedAt: null,
      verifiedNote: null,
      voidReason: null,
      voidedBy: null,
      voidedAt: null,
      createdAt,
    };

    allUsages.push(record);
    safeWrite(KEYS.INTERNAL_USAGES, allUsages);

    const auditEvent = flagged
      ? 'INTERNAL_ANOMALY'
      : (type === 'staff_meal' ? 'STAFF_MEAL' : 'CALIBRATION');
    const auditDetail = `${id} ${itemLabel} untuk ${employeeName} (dicatat oleh ${actor}, HPP Rp ${hppCost.toLocaleString('id-ID')})${flagged && flagReason ? ` [ANOMALI: ${flagReason}]` : ''}`;
    auditLogsStore.add(auditEvent, auditDetail, actor, actorRole);

    return record;
  },
  updateNote: (id, notes, actor = 'admin', actorRole = 'admin') => {
    const all = safeRead(KEYS.INTERNAL_USAGES, []);
    const idx = all.findIndex(u => u.id === id);
    if (idx === -1) throw new Error('Catatan pemakaian internal tidak ditemukan');
    if (all[idx].status === 'voided') throw new Error('Catatan yang sudah divoid tidak dapat diedit');
    const cleanNotes = String(notes || '').trim().slice(0, 140);
    all[idx] = {
      ...all[idx],
      notes: cleanNotes,
      updatedAt: new Date().toISOString(),
      updatedBy: actor,
    };
    safeWrite(KEYS.INTERNAL_USAGES, all);
    auditLogsStore.add(
      'INTERNAL_UPDATE',
      `Catatan ${id} (${all[idx].itemLabel}) diperbarui: "${cleanNotes || '-'}"`,
      actor,
      actorRole
    );
    return all[idx];
  },
  verifyAnomaly: (id, verifiedNote, actor = 'admin', actorRole = 'admin') => {
    const all = safeRead(KEYS.INTERNAL_USAGES, []);
    const idx = all.findIndex(u => u.id === id);
    if (idx === -1) throw new Error('Catatan pemakaian internal tidak ditemukan');
    if (all[idx].status === 'voided') throw new Error('Catatan sudah divoid');
    if (!all[idx].flagged) throw new Error('Catatan ini berstatus normal (tidak perlu verifikasi anomali)');
    const cleanNote = String(verifiedNote || '').trim().slice(0, 140);
    if (!cleanNote) throw new Error('Catatan peninjauan wajib diisi');
    all[idx] = {
      ...all[idx],
      verified: true,
      verifiedBy: actor,
      verifiedAt: new Date().toISOString(),
      verifiedNote: cleanNote,
    };
    safeWrite(KEYS.INTERNAL_USAGES, all);
    auditLogsStore.add(
      'INTERNAL_VERIFY',
      `Anomali ${id} (${all[idx].itemLabel}) diverifikasi oleh ${actor}. Catatan: ${cleanNote}`,
      actor,
      actorRole
    );
    return all[idx];
  },
  void: (id, reason, actor = 'admin', actorRole = 'admin') => {
    const all = safeRead(KEYS.INTERNAL_USAGES, []);
    const idx = all.findIndex(u => u.id === id);
    if (idx === -1) throw new Error('Catatan pemakaian internal tidak ditemukan');
    if (all[idx].status === 'voided') throw new Error('Catatan pemakaian internal sudah divoid');
    const cleanReason = String(reason || '').trim().slice(0, 160);
    if (!cleanReason) throw new Error('Alasan pembatalan (void) wajib diisi');

    const rawMaterials = safeRead(KEYS.RAW_MATERIALS, []);
    const rec = all[idx];
    const restoreReason = rec.type === 'staff_meal' ? 'Void Staff Meal' : 'Void Kalibrasi';

    (rec.ingredients || []).forEach(ing => {
      const ri = rawMaterials.findIndex(m => m.id === ing.rawMaterialId);
      if (ri === -1) return;
      const before = rawMaterials[ri].stock;
      const after = before + (Number(ing.qty) || 0);
      rawMaterials[ri].stock = after;
      stockMutationsStore.add({
        rawMaterialId: rawMaterials[ri].id,
        rawMaterialName: rawMaterials[ri].name,
        before,
        after,
        delta: Number(ing.qty) || 0,
        reason: restoreReason,
        notes: `${id} dibatalkan - ${cleanReason}`,
        actor,
      });
    });
    safeWrite(KEYS.RAW_MATERIALS, rawMaterials);

    all[idx] = {
      ...rec,
      status: 'voided',
      voidReason: cleanReason,
      voidedBy: actor,
      voidedAt: new Date().toISOString(),
    };
    safeWrite(KEYS.INTERNAL_USAGES, all);
    auditLogsStore.add(
      'INTERNAL_VOID',
      `${id} (${rec.itemLabel} untuk ${rec.employeeName}) dibatalkan & stok BOM dikembalikan. Alasan: ${cleanReason}`,
      actor,
      actorRole
    );
    return all[idx];
  },
};

export const ordersStore = {
  getAll: (params = {}) => {
    let all = safeRead(KEYS.ORDERS, []);
    if (params.date)     all = all.filter(o => o.createdAt.startsWith(params.date));
    if (params.dateFrom) all = all.filter(o => o.createdAt.split('T')[0] >= params.dateFrom);
    if (params.dateTo)   all = all.filter(o => o.createdAt.split('T')[0] <= params.dateTo);
    all.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    if (params.limit) all = all.slice(0, parseInt(params.limit, 10));
    return all;
  },
  create: (data) => {
    const all = safeRead(KEYS.ORDERS, []);
    const existing = all.filter(o => o.id.startsWith('ORD-'));
    const nextNum = existing.length + 1;
    const id = `ORD-${String(nextNum).padStart(5, '0')}`;

    const settings     = { ...INITIAL_SETTINGS, ...safeRead(KEYS.SETTINGS, INITIAL_SETTINGS) };
    const rawMaterials = safeRead(KEYS.RAW_MATERIALS, []);
    const products     = safeRead(KEYS.PRODUCTS, []);
    const categories   = categoriesStore.getAll();
    const customers    = safeRead(KEYS.CUSTOMERS, []);
    const discounts    = safeRead(KEYS.DISCOUNTS, []);
    const items        = Array.isArray(data.items) ? data.items : [];
    const productLookup = buildProductLookup(products);

    const customer = data.customerId ? customers.find(c => c.id === data.customerId) : null;
    const appliedDiscount = data.discountId ? discounts.find(d => d.id === data.discountId) : null;

    const subtotal = items.reduce((s, i) => s + (Number(i.subtotal) || (Number(i.price) || 0) * (Number(i.qty) || 1)), 0);
    const itemDiscountFallback = items.reduce((s, i) => s + ((Number(i.discountAmount) || 0) * (Number(i.qty) || 1)), 0);
    const promoDiscount = appliedDiscount
      ? computeOrderDiscount(items, appliedDiscount, customer, todayStr())
      : (itemDiscountFallback + (parseFloat(data.discount) || 0));

    const ptVal = settings.pointsValue || POINTS_VALUE;
    const requestedPts = Math.max(0, parseInt(data.pointsRedeemed, 10) || 0);
    const maxPtsByBalance = customer ? Math.max(0, customer.loyaltyPoints || 0) : requestedPts;
    const maxPtsByTotal = ptVal > 0 ? Math.floor(Math.max(0, subtotal - promoDiscount) / ptVal) : 0;
    const ptsRedeemed = Math.min(requestedPts, maxPtsByBalance, maxPtsByTotal);
    const pointsDiscount = ptsRedeemed * ptVal;

    const packaging = calculateTakeawayFee(
      items,
      data.orderType || 'Dine-in',
      settings.takeawayPackagingFee ?? 2000,
      productLookup,
      categories
    );

    const tax       = Math.round(subtotal * ((settings.taxRate || 0) / 100));
    const total     = Math.max(0, subtotal + tax + packaging.total - promoDiscount - pointsDiscount);
    const totalHpp  = items.reduce((s, i) => s + ((Number(i.hpp) || 0) * (Number(i.qty) || 1)), 0);

    const method = ['Tunai', 'QRIS', 'EDC'].includes(data.paymentMethod) ? data.paymentMethod : 'Tunai';
    const cashAmount = method === 'Tunai' ? total : 0;
    const qrisAmount = method === 'QRIS' ? total : 0;

    const order = {
      id,
      items,
      subtotal,
      markup: 0,
      discountId: appliedDiscount ? appliedDiscount.id : null,
      discountName: appliedDiscount ? appliedDiscount.name : null,
      promoDiscount,
      discountAmount: promoDiscount,
      itemDiscount: promoDiscount,
      pointsRedeemed: ptsRedeemed,
      pointsDiscount,
      discount: promoDiscount + pointsDiscount,
      packagingFee: packaging.total,
      packagingQty: packaging.totalQty,
      packagingFeePerUnit: packaging.unitFee,
      takeawayBarQty: packaging.barQty,
      takeawayKitchenQty: packaging.kitchenQty,
      tax,
      total,
      totalHpp,
      paymentMethod: method,
      cashAmount,
      qrisAmount,
      edcBank: method === 'EDC' ? (data.edcBank || null) : null,
      edcApproval: method === 'EDC' ? (data.edcApproval || null) : null,
      tableTag: data.tableTag || null,
      guestName: data.guestName || null,
      orderType: data.orderType || 'Dine-in',
      cashierId: data.cashierId,
      cashierName: data.cashierName,
      customerId: data.customerId || null,
      customerName: data.customerName || customer?.name || null,
      pointsEarned: 0,
      createdAt: new Date().toISOString(),
      status: 'completed',
      receiptNo: id,
    };

    order.items.forEach(item => {
      const prod = products.find(p => p.id === item.productId);
      if (!prod) return;
      const variant = item.variant && prod.variants ? prod.variants.find(v => v.name === item.variant) : null;
      const recipe = applyCustomizationsToRecipe(variant ? variant.recipe : (prod.recipe || []), item.customizations);
      recipe.forEach(r => {
        const idx = rawMaterials.findIndex(m => m.id === r.rawMaterialId);
        if (idx !== -1) rawMaterials[idx].stock = Math.max(0, rawMaterials[idx].stock - r.qty * item.qty);
      });
    });
    safeWrite(KEYS.RAW_MATERIALS, rawMaterials);

    if (data.customerId) {
      const ci = customers.findIndex(c => c.id === data.customerId);
      if (ci !== -1) {
        customers[ci].totalVisits++;
        customers[ci].totalSpent += total;
        order.pointsEarned = Math.floor(total / (settings.pointsRate || POINTS_RATE));
        customers[ci].loyaltyPoints = Math.max(0, customers[ci].loyaltyPoints - ptsRedeemed) + order.pointsEarned;
        safeWrite(KEYS.CUSTOMERS, customers);
      }
    }

    all.push(order);
    safeWrite(KEYS.ORDERS, all);

    baristaQueueStore.enqueue(order, products, categories);
    auditLogsStore.add('ORDER_CREATED', `Order ${id} dibuat oleh ${data.cashierName || 'unknown'} (${order.paymentMethod})`, data.cashierName || 'system', data.cashierRole || 'cashier');
    return order;
  },
  void: (id, reason, actor) => {
    const all = safeRead(KEYS.ORDERS, []);
    const idx = all.findIndex(o => o.id === id);
    if (idx === -1) throw new Error('Order tidak ditemukan');
    if (all[idx].status === 'voided') throw new Error('Order sudah divoid');
    all[idx].status    = 'voided';
    all[idx].voidReason = reason;
    all[idx].voidedAt  = new Date().toISOString();
    all[idx].voidedBy  = actor;

    const rawMaterials = safeRead(KEYS.RAW_MATERIALS, []);
    const products     = safeRead(KEYS.PRODUCTS, []);
    all[idx].items.forEach(item => {
      const prod = products.find(p => p.id === item.productId);
      if (!prod) return;
      const variant = item.variant && prod.variants ? prod.variants.find(v => v.name === item.variant) : null;
      const recipe = applyCustomizationsToRecipe(variant ? variant.recipe : (prod.recipe || []), item.customizations);
      recipe.forEach(r => {
        const ri = rawMaterials.findIndex(m => m.id === r.rawMaterialId);
        if (ri !== -1) rawMaterials[ri].stock += r.qty * item.qty;
      });
    });
    safeWrite(KEYS.RAW_MATERIALS, rawMaterials);

    if (all[idx].customerId) {
      const customers = safeRead(KEYS.CUSTOMERS, []);
      const ci = customers.findIndex(c => c.id === all[idx].customerId);
      if (ci !== -1) {
        customers[ci].totalSpent    = Math.max(0, customers[ci].totalSpent    - all[idx].total);
        customers[ci].totalVisits   = Math.max(0, customers[ci].totalVisits   - 1);
        customers[ci].loyaltyPoints = Math.max(0, customers[ci].loyaltyPoints - all[idx].pointsEarned + all[idx].pointsRedeemed);
        safeWrite(KEYS.CUSTOMERS, customers);
      }
    }

    safeWrite(KEYS.ORDERS, all);
    baristaQueueStore.removeByOrder(id);
    auditLogsStore.add('ORDER_VOID', `Order ${id} divoid. Alasan: ${reason}`, actor, 'admin');
    return all[idx];
  },
};

ordersStore.updateTable = (id, newTableTag) => {
  const all = safeRead(KEYS.ORDERS, []);
  const idx = all.findIndex(o => o.id === id);
  if (idx !== -1) {
    all[idx].tableTag = newTableTag;
    safeWrite(KEYS.ORDERS, all);
  }
  baristaQueueStore.updateTable(id, newTableTag);
  return idx !== -1 ? all[idx] : null;
};

export const customersStore = {
  getAll: () => safeRead(KEYS.CUSTOMERS, []),
  getById: (id) => safeRead(KEYS.CUSTOMERS, []).find(c => c.id === id) || null,
  add: (data) => {
    const all = safeRead(KEYS.CUSTOMERS, []);
    const cleanName = String(data.name || '').trim();
    const cleanPhone = String(data.phone || '').trim();
    if (!cleanName) throw new Error('Nama pelanggan wajib diisi');
    if (!cleanPhone) throw new Error('Nomor HP wajib diisi');
    const digits = cleanPhone.replace(/\D/g, '');
    if (digits.length < 9) throw new Error('Nomor HP minimal 9 digit');
    if (all.some(x => x.phone && x.phone.replace(/\D/g, '') === digits)) {
      throw new Error('Nomor HP tersebut sudah terdaftar sebagai member');
    }
    const c = {
      id: genId('cust'),
      name: cleanName,
      phone: cleanPhone,
      email: String(data.email || '').trim(),
      totalVisits: 0,
      totalSpent: 0,
      loyaltyPoints: 0,
      joinDate: todayStr(),
    };
    all.push(c);
    safeWrite(KEYS.CUSTOMERS, all);
    auditLogsStore.add('MEMBER_REGISTER', `Member baru "${cleanName}" (${cleanPhone}) didaftarkan`, data.actor || 'kasir', data.actorRole || 'cashier');
    return c;
  },
  update: (id, data) => {
    const all = safeRead(KEYS.CUSTOMERS, []);
    const idx = all.findIndex(c => c.id === id);
    if (idx === -1) throw new Error('Pelanggan tidak ditemukan');
    all[idx] = { ...all[idx], ...data, id };
    safeWrite(KEYS.CUSTOMERS, all);
    return all[idx];
  },
  delete: (id) => {
    safeWrite(KEYS.CUSTOMERS, safeRead(KEYS.CUSTOMERS, []).filter(c => c.id !== id));
  },
};

function sanitizeEmployee(emp) {
  const safe = { ...emp, hasPin: !!emp.pin };
  delete safe.passwordHash;
  delete safe.pin;
  return safe;
}

export const employeesStore = {
  getAll: () => safeRead(KEYS.EMPLOYEES, []).map(sanitizeEmployee),
  getRoster: () => safeRead(KEYS.EMPLOYEES, [])
    .filter(e => e.status === 'active')
    .map(e => ({
      id: e.id,
      name: e.name,
      role: e.role,
      division: e.division || (e.role === 'admin' ? 'Manager / Owner' : 'Bar & Kasir'),
      hasPin: !!e.pin,
    })),
  add: (data) => {
    const all = safeRead(KEYS.EMPLOYEES, []);
    if (all.find(e => e.username === data.username)) throw new Error('Username sudah digunakan');
    const cleanPin = String(data.pin || '').replace(/\D/g, '').slice(0, 6);
    const e = {
      ...data,
      id: genId('emp'),
      division: data.division || (data.role === 'admin' ? 'Manager / Owner' : 'Bar & Kasir'),
      passwordHash: `demo:${data.password || 'kasir123'}`,
      pin: cleanPin.length >= 4 ? cleanPin : String(1000 + ((all.length + 1) * 1111) % 9000),
      status: 'active',
      joinDate: todayStr(),
    };
    all.push(e);
    safeWrite(KEYS.EMPLOYEES, all);
    return sanitizeEmployee(e);
  },
  update: (id, data) => {
    const all = safeRead(KEYS.EMPLOYEES, []);
    const idx = all.findIndex(e => e.id === id);
    if (idx === -1) throw new Error('Karyawan tidak ditemukan');
    const next = { ...all[idx], ...data, id };
    if (data.pin !== undefined) {
      const cleanPin = String(data.pin).replace(/\D/g, '').slice(0, 6);
      if (cleanPin.length >= 4) next.pin = cleanPin;
      else next.pin = all[idx].pin;
    }
    all[idx] = next;
    safeWrite(KEYS.EMPLOYEES, all);
    return sanitizeEmployee(all[idx]);
  },
  delete: (id) => {
    safeWrite(KEYS.EMPLOYEES, safeRead(KEYS.EMPLOYEES, []).filter(e => e.id !== id));
  },
  authenticate: (username, password) => {
    const all = safeRead(KEYS.EMPLOYEES, []);
    const emp = all.find(e => e.username === username && e.status === 'active');
    if (!emp) throw new Error('Username atau password salah');
    const stored = emp.passwordHash || '';
    const valid = stored.startsWith('demo:') ? stored.slice(5) === password : stored === password;
    if (!valid) throw new Error('Username atau password salah');
    return emp;
  },
};

export const discountsStore = {
  getAll: () => safeRead(KEYS.DISCOUNTS, []),
  getActive: () => {
    const today = todayStr();
    return discountsStore.getAll().filter(d => d.isActive && d.startDate <= today && d.endDate >= today);
  },
  add: (data) => {
    const all = safeRead(KEYS.DISCOUNTS, []);
    const d = { ...data, id: genId('disc'), isActive: data.isActive !== false, createdAt: new Date().toISOString() };
    all.push(d);
    safeWrite(KEYS.DISCOUNTS, all);
    return d;
  },
  update: (id, data) => {
    const all = safeRead(KEYS.DISCOUNTS, []);
    const idx = all.findIndex(d => d.id === id);
    if (idx === -1) throw new Error('Diskon tidak ditemukan');
    all[idx] = { ...all[idx], ...data, id };
    safeWrite(KEYS.DISCOUNTS, all);
    return all[idx];
  },
  delete: (id) => {
    safeWrite(KEYS.DISCOUNTS, safeRead(KEYS.DISCOUNTS, []).filter(d => d.id !== id));
  },
};

export const settingsStore = {
  get: () => ({ ...INITIAL_SETTINGS, ...safeRead(KEYS.SETTINGS, INITIAL_SETTINGS) }),
  update: (data) => {
    const s = { ...settingsStore.get(), ...data };
    safeWrite(KEYS.SETTINGS, s);
    return s;
  },
};

export const shiftsStore = {
  getAll: () => safeRead(KEYS.SHIFTS, []),
  getActive: () => safeRead(KEYS.SHIFTS, []).find(s => s.status === 'active') || null,
  open: (data) => {
    const all = safeRead(KEYS.SHIFTS, []);
    const nowIso = new Date().toISOString();
    const defaultDuty = Array.isArray(data.dutyEmployeeIds) && data.dutyEmployeeIds.length > 0
      ? data.dutyEmployeeIds
      : (data.cashierId ? [data.cashierId] : []);
    const shift = {
      ...data,
      id: genId('shift'),
      dutyEmployeeIds: defaultDuty,
      clockIns: data.cashierId
        ? [{ employeeId: data.cashierId, employeeName: data.cashierName || 'Kasir', time: nowIso, method: 'shift_open' }]
        : [],
      status: 'active',
      startTime: nowIso,
    };
    all.push(shift);
    safeWrite(KEYS.SHIFTS, all);
    return shift;
  },
  clockInWithPin: (shiftId, employeeId, pin, actor = 'kasir', actorRole = 'cashier') => {
    const all = safeRead(KEYS.SHIFTS, []);
    const idx = all.findIndex(s => s.id === shiftId && s.status === 'active');
    if (idx === -1) throw new Error('Shift aktif tidak ditemukan');

    const employees = safeRead(KEYS.EMPLOYEES, []);
    const emp = employees.find(e => String(e.id) === String(employeeId));
    const currentDuty = Array.isArray(all[idx].dutyEmployeeIds) ? all[idx].dutyEmployeeIds : [];

    const check = verifyStaffClockIn({
      employee: emp,
      pin,
      dutyEmployeeIds: currentDuty,
    });
    if (!check.ok) throw new Error(check.reason);

    const nowIso = new Date().toISOString();
    const nextDuty = [...new Set([...currentDuty, emp.id])];
    const nextClockIns = [
      ...(Array.isArray(all[idx].clockIns) ? all[idx].clockIns : []),
      {
        employeeId: emp.id,
        employeeName: emp.name,
        time: nowIso,
        method: 'pin',
      },
    ];

    all[idx] = {
      ...all[idx],
      dutyEmployeeIds: nextDuty,
      clockIns: nextClockIns,
    };
    safeWrite(KEYS.SHIFTS, all);

    auditLogsStore.add(
      'STAFF_CLOCK_IN',
      `${emp.name} (${emp.division || emp.role}) absen masuk via PIN pada ${shiftId} (terminal: ${actor})`,
      emp.username || emp.name,
      emp.role || actorRole
    );

    return {
      shift: all[idx],
      employee: {
        id: emp.id,
        name: emp.name,
        division: emp.division || 'Kru',
      },
      clockedInAt: nowIso,
    };
  },
  updateDutyStaff: (shiftId, employeeIds, actor = 'admin', actorRole = 'admin') => {
    if (actorRole !== 'admin') {
      throw new Error('Hanya Admin / Manager yang dapat mengubah daftar kru shift');
    }
    const all = safeRead(KEYS.SHIFTS, []);
    const idx = all.findIndex(s => s.id === shiftId);
    if (idx === -1) throw new Error('Shift tidak ditemukan');
    const cleanIds = [...new Set((employeeIds || []).map(String).filter(Boolean))];
    if (!cleanIds.length) throw new Error('Minimal 1 kru harus dipilih dalam shift aktif');
    all[idx] = { ...all[idx], dutyEmployeeIds: cleanIds };
    safeWrite(KEYS.SHIFTS, all);
    const roster = employeesStore.getRoster();
    const names = cleanIds
      .map(id => roster.find(r => r.id === id)?.name || id)
      .join(', ');
    auditLogsStore.add(
      'SHIFT_ROSTER',
      `Kru bertugas ${shiftId} diperbarui manual oleh Admin (${cleanIds.length} staf): ${names}`,
      actor,
      actorRole
    );
    return all[idx];
  },
  close: (id, data) => {
    const all = safeRead(KEYS.SHIFTS, []);
    const idx = all.findIndex(s => s.id === id);
    if (idx === -1) throw new Error('Shift tidak ditemukan');
    all[idx] = { ...all[idx], ...data, status: 'closed', endTime: new Date().toISOString() };
    safeWrite(KEYS.SHIFTS, all);
    return all[idx];
  },
};

const GENESIS_HASH = '0000000000000000000000000000000000000000000000000000000000000000';

function sha256HexBrowser(str) {
  return 'browser-sha256-' + str;
}

async function sha256Hex(str) {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  return sha256HexBrowser(str);
}

export async function computeEntryHash(entry) {
  const payload = JSON.stringify({
    id: entry.id, actor: entry.actor, role: entry.role,
    event: entry.event, details: entry.details, createdAt: entry.createdAt,
    prevHash: entry.prevHash || GENESIS_HASH,
  });
  return sha256Hex(payload);
}

export async function verifyAuditChain(logs) {
  let prevHash = GENESIS_HASH;
  for (const entry of logs) {
    if ((entry.prevHash || GENESIS_HASH) !== prevHash) return { valid: false, checked: entry.id, reason: 'prevHash mismatch at ' + entry.id };
    const recomputed = await computeEntryHash(entry);
    if (recomputed !== entry.entryHash) return { valid: false, checked: entry.id, reason: 'entryHash mismatch at ' + entry.id };
    prevHash = entry.entryHash;
  }
  return { valid: true, checked: logs.length, reason: null };
}

export const auditLogsStore = {
  getAll: () => safeRead(KEYS.AUDIT_LOGS, []),
  getChained: () => safeRead(KEYS.AUDIT_LOGS, []).slice().sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)),
  add: async (event, details, actor, role) => {
    const all = safeRead(KEYS.AUDIT_LOGS, []).slice().sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    let runningPrev = GENESIS_HASH;
    for (const item of all) {
      if (!item.entryHash || item.prevHash !== runningPrev) {
        item.prevHash = runningPrev;
        item.entryHash = await computeEntryHash(item);
      }
      runningPrev = item.entryHash;
    }
    const id = `AUD-${String(all.length + 1).padStart(5, '0')}`;
    const base = { id, actor: actor || 'system', role: role || 'system', event, details, createdAt: new Date().toISOString(), prevHash: runningPrev };
    base.entryHash = await computeEntryHash(base);
    all.push(base);
    safeWrite(KEYS.AUDIT_LOGS, all);
    return base;
  },
};

export const baristaQueueStore = {
  getAll: () => safeRead(KEYS.BARISTA_QUEUE, []).sort((a, b) => new Date(a.paidAt) - new Date(b.paidAt)),
  getActive: () => safeRead(KEYS.BARISTA_QUEUE, []).filter(t => t.stage !== 'Selesai'),
  enqueue: (order, catalog = null, categoryList = null) => {
    const all = safeRead(KEYS.BARISTA_QUEUE, []);
    const products = catalog || safeRead(KEYS.PRODUCTS, []);
    const categories = categoryList || categoriesStore.getAll();
    const productLookup = buildProductLookup(products);
    order.items.forEach((item, idx) => {
      const station = getItemStation(item, productLookup, categories);
      all.push({
        id: `${order.id}-T${idx + 1}`,
        orderId: order.id,
        productId: item.productId || null,
        category: item.category || null,
        station,
        tableTag: order.orderType === 'Dine-in' ? (order.tableTag || null) : null,
        orderType: order.orderType,
        fulfillmentType: item.fulfillmentType || order.orderType,
        customerName: order.customerName || order.guestName || null,
        itemName: `${item.name}${item.variant ? ' (' + item.variant + ')' : ''}`,
        variant: item.variant || null,
        qty: item.qty,
        cupSize: station === 'bar' ? (item.cupSize || 'regular') : '',
        mods: item.mods || null,
        note: item.note || null,
        stage: 'Menunggu',
        paidAt: order.createdAt,
        stageTimes: { Menunggu: order.createdAt },
      });
    });
    safeWrite(KEYS.BARISTA_QUEUE, all);
  },
  advance: (ticketId, toStage) => {
    const all = safeRead(KEYS.BARISTA_QUEUE, []);
    const idx = all.findIndex(t => t.id === ticketId);
    if (idx === -1) throw new Error('Tiket tidak ditemukan');
    const STAGES = ['Menunggu', 'Diracik', 'Siap Diambil', 'Selesai'];
    const next = toStage || STAGES[Math.min(STAGES.length - 1, STAGES.indexOf(all[idx].stage) + 1)];
    all[idx].stage = next;
    all[idx].stageTimes[next] = new Date().toISOString();
    safeWrite(KEYS.BARISTA_QUEUE, all);
    return all[idx];
  },
  removeByOrder: (orderId) => {
    const filtered = safeRead(KEYS.BARISTA_QUEUE, []).filter(t => t.orderId !== orderId);
    safeWrite(KEYS.BARISTA_QUEUE, filtered);
  },
  updateTable: (orderId, newTableTag) => {
    const all = safeRead(KEYS.BARISTA_QUEUE, []).map(t =>
      t.orderId === orderId ? { ...t, tableTag: newTableTag } : t
    );
    safeWrite(KEYS.BARISTA_QUEUE, all);
  },
};

export const stockMutationsStore = {
  getAll: () => safeRead(KEYS.STOCK_MUTATIONS, []).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
  add: (data) => {
    const all = safeRead(KEYS.STOCK_MUTATIONS, []);
    const m = { ...data, id: genId('MUT'), createdAt: new Date().toISOString() };
    all.push(m);
    safeWrite(KEYS.STOCK_MUTATIONS, all);
    return m;
  },
};

export const heldOrdersStore = {
  getAll: () => safeRead(KEYS.HELD_ORDERS, []),
  save: (held) => safeWrite(KEYS.HELD_ORDERS, held),
};

export const reportsStore = {
  getSummary: () => {
    const orders     = ordersStore.getAll().filter(o => o.status === 'completed');
    const products   = productsStore.getAll();
    const customers  = customersStore.getAll();
    const rawMats    = rawMaterialsStore.getAll();
    const today      = todayStr();

    const todayOrders   = orders.filter(o => o.createdAt.startsWith(today));
    const todayRevenue  = todayOrders.reduce((s, o) => s + o.total, 0);
    const totalRevenue  = orders.reduce((s, o) => s + o.total, 0);
    const totalHpp      = orders.reduce((s, o) => s + (o.totalHpp || 0), 0);
    const todayHpp      = todayOrders.reduce((s, o) => s + (o.totalHpp || 0), 0);

    const sales = {};
    orders.forEach(o => o.items.forEach(i => {
      const key = i.variant ? `${i.name} (${i.variant})` : i.name;
      if (!sales[key]) sales[key] = { name: key, qty: 0, revenue: 0 };
      sales[key].qty += i.qty;
      sales[key].revenue += i.subtotal;
    }));

    const paymentBreakdown = {};
    orders.forEach(o => { paymentBreakdown[o.paymentMethod] = (paymentBreakdown[o.paymentMethod] || 0) + o.total; });

    const grossProfit = totalRevenue - totalHpp;
    const margin      = totalRevenue ? Math.round(grossProfit / totalRevenue * 100) : 0;

    return {
      todayRevenue, todayTransactions: todayOrders.length, todayHpp, todayGrossProfit: todayRevenue - todayHpp,
      totalRevenue, totalTransactions: orders.length, totalHpp, grossProfit, margin,
      avgOrderValue: orders.length ? Math.round(totalRevenue / orders.length) : 0,
      totalCustomers: customers.length, totalProducts: products.length,
      lowStockMaterials: rawMats.filter(m => m.stock > 0 && m.stock < m.minStock).length,
      outOfStockMaterials: rawMats.filter(m => m.stock <= 0).length,
      topProducts: Object.values(sales).sort((a, b) => b.qty - a.qty).slice(0, 5),
      paymentBreakdown,
    };
  },
  getDailyReport: (days = 7) => {
    const orders = ordersStore.getAll().filter(o => o.status === 'completed');
    const result = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const label   = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
      const dayOrders = orders.filter(o => o.createdAt.startsWith(dateStr));
      const revenue   = dayOrders.reduce((s, o) => s + o.total, 0);
      const hpp       = dayOrders.reduce((s, o) => s + (o.totalHpp || 0), 0);
      result.push({ date: dateStr, label, revenue, hpp, grossProfit: revenue - hpp, transactions: dayOrders.length });
    }
    return result;
  },
};

export function loginOffline(username, password) {
  const user = employeesStore.authenticate(username, password);
  const token = `offline-${user.id}-${Date.now()}`;
  auditLogsStore.add('AUTH', `Login berhasil: ${username}`, username, user.role);
  return { user: { id: user.id, name: user.name, role: user.role, username: user.username }, token };
}