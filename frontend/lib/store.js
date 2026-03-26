/**
 * Welasih Cafe — Offline Data Store
 * Pure client-side LocalStorage-based data layer.
 * Replaces all Express/fetch calls.
 */

// ─── INITIAL RAW MATERIALS ───────────────────────────────────────────────────
const INITIAL_RAW_MATERIALS = [
  // Coffee beans
  { id: 'rm-001', name: 'Arabica Argopuro', unit: 'ml', stock: 5000, minStock: 500, category: 'Kopi', costPerUnit: 0.15 },
  { id: 'rm-002', name: 'Robusta Hayati', unit: 'ml', stock: 5000, minStock: 500, category: 'Kopi', costPerUnit: 0.10 },
  // Milk & Cream
  { id: 'rm-003', name: 'Freshmilk Greenfields', unit: 'ml', stock: 10000, minStock: 1000, category: 'Susu', costPerUnit: 0.02 },
  { id: 'rm-004', name: 'UHT Milk', unit: 'ml', stock: 10000, minStock: 1000, category: 'Susu', costPerUnit: 0.015 },
  { id: 'rm-005', name: 'Shineroad Creamer', unit: 'ml', stock: 8000, minStock: 500, category: 'Susu', costPerUnit: 0.02 },
  // Syrups
  { id: 'rm-006', name: 'Delifru Syrup Brown Sugar (Osaka)', unit: 'ml', stock: 3000, minStock: 300, category: 'Sirup', costPerUnit: 0.03 },
  { id: 'rm-007', name: 'Delifru Syrup Vanilla', unit: 'ml', stock: 3000, minStock: 300, category: 'Sirup', costPerUnit: 0.03 },
  { id: 'rm-008', name: 'Delifru Syrup Salted Caramel', unit: 'ml', stock: 3000, minStock: 300, category: 'Sirup', costPerUnit: 0.03 },
  { id: 'rm-009', name: 'Delifru Syrup Peach', unit: 'ml', stock: 3000, minStock: 300, category: 'Sirup', costPerUnit: 0.03 },
  { id: 'rm-010', name: 'Delifru Syrup Watermelon', unit: 'ml', stock: 3000, minStock: 300, category: 'Sirup', costPerUnit: 0.03 },
  // Powder
  { id: 'rm-011', name: 'Matcha Powder', unit: 'gram', stock: 2000, minStock: 200, category: 'Bubuk', costPerUnit: 0.05 },
  { id: 'rm-012', name: 'Charcoal Powder', unit: 'gram', stock: 1000, minStock: 100, category: 'Bubuk', costPerUnit: 0.08 },
  { id: 'rm-013', name: 'Chocolate Powder Dripp', unit: 'gram', stock: 2000, minStock: 200, category: 'Bubuk', costPerUnit: 0.04 },
  // Tea & Beverages
  { id: 'rm-014', name: 'Earl Grey Tea', unit: 'gram', stock: 1000, minStock: 100, category: 'Teh', costPerUnit: 0.06 },
  { id: 'rm-015', name: 'Root Beer', unit: 'ml', stock: 5000, minStock: 500, category: 'Minuman', costPerUnit: 0.01 },
  { id: 'rm-016', name: 'Coconut Water / Hydrococo', unit: 'ml', stock: 5000, minStock: 500, category: 'Minuman', costPerUnit: 0.01 },
  // Garnish
  { id: 'rm-017', name: 'Dried Lime', unit: 'gram', stock: 500, minStock: 50, category: 'Garnish', costPerUnit: 0.10 },
  { id: 'rm-018', name: 'Lemon Zest / Peel', unit: 'gram', stock: 500, minStock: 50, category: 'Garnish', costPerUnit: 0.08 },
  // Sauces & Foam
  { id: 'rm-019', name: 'Caramel Sauce', unit: 'ml', stock: 2000, minStock: 200, category: 'Saus', costPerUnit: 0.04 },
  { id: 'rm-020', name: 'Butterscotch Foam', unit: 'ml', stock: 2000, minStock: 200, category: 'Saus', costPerUnit: 0.05 },
  { id: 'rm-021', name: 'Mixberries Pulp', unit: 'ml', stock: 2000, minStock: 200, category: 'Buah', costPerUnit: 0.04 },
  // Food staples
  { id: 'rm-022', name: 'Chicken Fillet', unit: 'gram', stock: 10000, minStock: 1000, category: 'Makanan', costPerUnit: 0.05 },
  { id: 'rm-023', name: 'Spaghetti', unit: 'gram', stock: 5000, minStock: 500, category: 'Makanan', costPerUnit: 0.02 },
  { id: 'rm-024', name: 'French Fries', unit: 'gram', stock: 5000, minStock: 500, category: 'Makanan', costPerUnit: 0.02 },
  { id: 'rm-025', name: 'Bread / Bun', unit: 'gram', stock: 3000, minStock: 300, category: 'Makanan', costPerUnit: 0.03 },
  { id: 'rm-026', name: 'Rice (Kaylan)', unit: 'gram', stock: 10000, minStock: 1000, category: 'Makanan', costPerUnit: 0.01 },
  { id: 'rm-027', name: 'Egg', unit: 'pcs', stock: 200, minStock: 20, category: 'Makanan', costPerUnit: 3000 },
  { id: 'rm-028', name: 'Tomato Sauce', unit: 'gram', stock: 3000, minStock: 300, category: 'Saus', costPerUnit: 0.02 },
  { id: 'rm-029', name: 'Olive Oil', unit: 'ml', stock: 1000, minStock: 100, category: 'Bumbu', costPerUnit: 0.05 },
  { id: 'rm-030', name: 'Cream Sauce', unit: 'ml', stock: 2000, minStock: 200, category: 'Saus', costPerUnit: 0.04 },
  { id: 'rm-031', name: 'Bagel', unit: 'pcs', stock: 100, minStock: 10, category: 'Makanan', costPerUnit: 5000 },
  { id: 'rm-032', name: 'Cream Cheese', unit: 'gram', stock: 2000, minStock: 200, category: 'Makanan', costPerUnit: 0.1 },
  { id: 'rm-033', name: 'Pancake Mix', unit: 'gram', stock: 3000, minStock: 300, category: 'Makanan', costPerUnit: 0.02 },
  { id: 'rm-034', name: 'Pudding Mix', unit: 'gram', stock: 2000, minStock: 200, category: 'Makanan', costPerUnit: 0.03 },
  { id: 'rm-035', name: 'Donat Dough', unit: 'gram', stock: 3000, minStock: 300, category: 'Makanan', costPerUnit: 0.02 },
  { id: 'rm-036', name: 'Ice Cream Scoop', unit: 'pcs', stock: 100, minStock: 10, category: 'Makanan', costPerUnit: 5000 },
  { id: 'rm-037', name: 'Cheese Slice', unit: 'gram', stock: 2000, minStock: 200, category: 'Makanan', costPerUnit: 0.08 },
  { id: 'rm-038', name: 'Croissant Dough', unit: 'pcs', stock: 50, minStock: 10, category: 'Makanan', costPerUnit: 8000 },
  { id: 'rm-039', name: 'Smoked Chicken', unit: 'gram', stock: 5000, minStock: 500, category: 'Makanan', costPerUnit: 0.06 },
  { id: 'rm-040', name: 'Lemon Juice', unit: 'ml', stock: 1000, minStock: 100, category: 'Buah', costPerUnit: 0.05 },
  { id: 'rm-041', name: 'Air / Water', unit: 'ml', stock: 50000, minStock: 5000, category: 'Lainnya', costPerUnit: 0.001 },
  { id: 'rm-042', name: 'Garlic / Garlic Sausage', unit: 'gram', stock: 1000, minStock: 100, category: 'Bumbu', costPerUnit: 0.02 },
  { id: 'rm-043', name: 'Fresh Vegetables', unit: 'gram', stock: 3000, minStock: 300, category: 'Makanan', costPerUnit: 0.02 },
];

// ─── INITIAL PRODUCTS WITH RECIPES ───────────────────────────────────────────
// Products with Hot/Ice variants are merged: they have a `variants` array.
// Products WITHOUT variants keep a flat `recipe` array.
const INITIAL_PRODUCTS = [
  // ── SIGNATURE ──────────────────────────────────────────────────────────────
  {
    id: 'p-001', name: 'Welasih', category: 'Signature', price: 22000, sku: 'SIG-001',
    description: 'Coffee milk with touch of sweetness',
    variants: [
      { name: 'Ice', price: 22000, recipe: [
        { rawMaterialId: 'rm-002', qty: 18 },
        { rawMaterialId: 'rm-004', qty: 125 },
        { rawMaterialId: 'rm-006', qty: 10 },
      ]},
      { name: 'Hot', price: 26000, recipe: [
        { rawMaterialId: 'rm-002', qty: 18 },
        { rawMaterialId: 'rm-003', qty: 125 },
        { rawMaterialId: 'rm-006', qty: 10 },
      ]},
    ],
    recipe: [],
  },
  {
    id: 'p-003', name: 'Harum', category: 'Signature', price: 22000, sku: 'SIG-003',
    description: 'Coconut water serve with creamy foam',
    variants: [
      { name: 'Ice', price: 22000, recipe: [
        { rawMaterialId: 'rm-016', qty: 100 },
        { rawMaterialId: 'rm-005', qty: 30 },
        { rawMaterialId: 'rm-006', qty: 5 },
        { rawMaterialId: 'rm-008', qty: 10 },
        { rawMaterialId: 'rm-018', qty: 3 },
      ]},
      { name: 'Hot', price: 26000, recipe: [
        { rawMaterialId: 'rm-016', qty: 100 },
        { rawMaterialId: 'rm-005', qty: 30 },
        { rawMaterialId: 'rm-006', qty: 5 },
        { rawMaterialId: 'rm-008', qty: 10 },
        { rawMaterialId: 'rm-018', qty: 3 },
      ]},
    ],
    recipe: [],
  },
  {
    id: 'p-005', name: 'Wangi', category: 'Signature', price: 22000, sku: 'SIG-005',
    description: 'Coconut water mixed with berries and peach',
    variants: [
      { name: 'Ice', price: 22000, recipe: [
        { rawMaterialId: 'rm-016', qty: 100 },
        { rawMaterialId: 'rm-021', qty: 10 },
        { rawMaterialId: 'rm-009', qty: 10 },
        { rawMaterialId: 'rm-018', qty: 3 },
      ]},
      { name: 'Hot', price: 26000, recipe: [
        { rawMaterialId: 'rm-016', qty: 100 },
        { rawMaterialId: 'rm-021', qty: 10 },
        { rawMaterialId: 'rm-009', qty: 10 },
        { rawMaterialId: 'rm-018', qty: 3 },
      ]},
    ],
    recipe: [],
  },
  {
    id: 'p-007', name: 'Butter Beer', category: 'Signature', price: 25000, sku: 'SIG-007',
    description: 'Root beer with butterscotch foam',
    variants: [
      { name: 'Ice', price: 25000, recipe: [
        { rawMaterialId: 'rm-015', qty: 110 },
        { rawMaterialId: 'rm-019', qty: 8 },
        { rawMaterialId: 'rm-020', qty: 30 },
      ]},
      { name: 'Hot', price: 30000, recipe: [
        { rawMaterialId: 'rm-015', qty: 100 },
        { rawMaterialId: 'rm-019', qty: 8 },
        { rawMaterialId: 'rm-020', qty: 30 },
      ]},
    ],
    recipe: [],
  },

  // ── COFFEE ─────────────────────────────────────────────────────────────────
  {
    id: 'p-009', name: 'Magic Coffee', category: 'Kopi', price: 28000, sku: 'COF-001',
    description: 'Signature magic espresso blend',
    recipe: [
      { rawMaterialId: 'rm-001', qty: 30 }, // Arabica 30ml (double shot)
      { rawMaterialId: 'rm-004', qty: 100 },
      { rawMaterialId: 'rm-005', qty: 20 },
    ],
  },
  {
    id: 'p-010', name: 'Split Coffee', category: 'Kopi', price: 28000, sku: 'COF-002',
    description: 'Split shot coffee',
    recipe: [
      { rawMaterialId: 'rm-001', qty: 15 },
      { rawMaterialId: 'rm-002', qty: 15 },
      { rawMaterialId: 'rm-004', qty: 120 },
    ],
  },
  {
    id: 'p-011', name: 'White Coffee', category: 'Kopi', price: 25000, sku: 'COF-003',
    description: 'White espresso with steamed milk',
    recipe: [
      { rawMaterialId: 'rm-001', qty: 18 },
      { rawMaterialId: 'rm-003', qty: 150 },
    ],
  },
  {
    id: 'p-012', name: 'Black Coffee', category: 'Kopi', price: 20000, sku: 'COF-004',
    description: 'Classic black espresso',
    recipe: [
      { rawMaterialId: 'rm-002', qty: 18 },
      { rawMaterialId: 'rm-041', qty: 150 },
    ],
  },
  {
    id: 'p-013', name: 'Pitch Black', category: 'Kopi', price: 22000, sku: 'COF-005',
    description: 'Dark espresso with peach and dried lime',
    recipe: [
      { rawMaterialId: 'rm-002', qty: 30 }, // 2 shot Robusta
      { rawMaterialId: 'rm-009', qty: 15 }, // Peach syrup
      { rawMaterialId: 'rm-041', qty: 100 },
      { rawMaterialId: 'rm-017', qty: 5 },  // Dried lime 5g
    ],
  },
  {
    id: 'p-014', name: 'Spanish Latte', category: 'Kopi', price: 22000, sku: 'COF-006',
    description: 'Espresso with condensed milk',
    variants: [
      { name: 'Ice', price: 22000, recipe: [
        { rawMaterialId: 'rm-001', qty: 18 },
        { rawMaterialId: 'rm-004', qty: 100 },
        { rawMaterialId: 'rm-005', qty: 30 },
        { rawMaterialId: 'rm-006', qty: 10 },
      ]},
      { name: 'Hot', price: 26000, recipe: [
        { rawMaterialId: 'rm-001', qty: 18 },
        { rawMaterialId: 'rm-003', qty: 120 },
        { rawMaterialId: 'rm-006', qty: 10 },
      ]},
    ],
    recipe: [],
  },
  {
    id: 'p-016', name: 'Seasalt Latte', category: 'Kopi', price: 25000, sku: 'COF-008',
    description: 'Latte with salted caramel',
    variants: [
      { name: 'Ice', price: 25000, recipe: [
        { rawMaterialId: 'rm-001', qty: 18 },
        { rawMaterialId: 'rm-004', qty: 120 },
        { rawMaterialId: 'rm-008', qty: 15 },
      ]},
      { name: 'Hot', price: 29000, recipe: [
        { rawMaterialId: 'rm-001', qty: 18 },
        { rawMaterialId: 'rm-003', qty: 150 },
        { rawMaterialId: 'rm-008', qty: 15 },
      ]},
    ],
    recipe: [],
  },
  {
    id: 'p-018', name: 'Caramel Macchiato', category: 'Kopi', price: 25000, sku: 'COF-010',
    description: 'Espresso with caramel sauce and milk',
    variants: [
      { name: 'Ice', price: 25000, recipe: [
        { rawMaterialId: 'rm-001', qty: 18 },
        { rawMaterialId: 'rm-004', qty: 120 },
        { rawMaterialId: 'rm-019', qty: 15 },
      ]},
      { name: 'Hot', price: 29000, recipe: [
        { rawMaterialId: 'rm-001', qty: 18 },
        { rawMaterialId: 'rm-003', qty: 150 },
        { rawMaterialId: 'rm-019', qty: 15 },
      ]},
    ],
    recipe: [],
  },
  {
    id: 'p-020', name: 'Dirty Latte', category: 'Kopi', price: 28000, sku: 'COF-012',
    description: 'Espresso dirty poured over milk',
    recipe: [
      { rawMaterialId: 'rm-002', qty: 30 },
      { rawMaterialId: 'rm-003', qty: 150 },
    ],
  },

  // ── NON COFFEE ─────────────────────────────────────────────────────────────
  {
    id: 'p-021', name: 'Dirty Matcha', category: 'Non-Kopi', price: 30000, sku: 'NCF-001',
    description: 'Matcha with espresso shot',
    recipe: [
      { rawMaterialId: 'rm-011', qty: 8 },  // Matcha powder 8g
      { rawMaterialId: 'rm-004', qty: 150 },
      { rawMaterialId: 'rm-002', qty: 18 },
    ],
  },
  {
    id: 'p-022', name: 'Matcha Berries', category: 'Non-Kopi', price: 28000, sku: 'NCF-002',
    description: 'Matcha with berries',
    recipe: [
      { rawMaterialId: 'rm-011', qty: 8 },
      { rawMaterialId: 'rm-004', qty: 120 },
      { rawMaterialId: 'rm-021', qty: 20 },
    ],
  },
  {
    id: 'p-023', name: 'Matcha Ice Cream', category: 'Non-Kopi', price: 28000, sku: 'NCF-003',
    description: 'Matcha with ice cream scoop',
    recipe: [
      { rawMaterialId: 'rm-011', qty: 10 },
      { rawMaterialId: 'rm-004', qty: 100 },
      { rawMaterialId: 'rm-036', qty: 1 },  // 1 scoop ice cream
    ],
  },
  {
    id: 'p-024', name: 'Coconut Matcha', category: 'Non-Kopi', price: 28000, sku: 'NCF-004',
    description: 'Matcha with coconut water',
    recipe: [
      { rawMaterialId: 'rm-011', qty: 8 },
      { rawMaterialId: 'rm-016', qty: 150 },
    ],
  },
  {
    id: 'p-025', name: 'Matcha Latte', category: 'Non-Kopi', price: 25000, sku: 'NCF-005',
    description: 'Classic matcha latte',
    variants: [
      { name: 'Ice', price: 25000, recipe: [
        { rawMaterialId: 'rm-011', qty: 8 },
        { rawMaterialId: 'rm-004', qty: 150 },
        { rawMaterialId: 'rm-005', qty: 20 },
      ]},
      { name: 'Hot', price: 29000, recipe: [
        { rawMaterialId: 'rm-011', qty: 8 },
        { rawMaterialId: 'rm-003', qty: 150 },
      ]},
    ],
    recipe: [],
  },
  {
    id: 'p-027', name: 'Charcoal Latte', category: 'Non-Kopi', price: 25000, sku: 'NCF-007',
    description: 'Activated charcoal latte',
    variants: [
      { name: 'Ice', price: 25000, recipe: [
        { rawMaterialId: 'rm-012', qty: 5 },
        { rawMaterialId: 'rm-004', qty: 150 },
        { rawMaterialId: 'rm-005', qty: 20 },
      ]},
      { name: 'Hot', price: 29000, recipe: [
        { rawMaterialId: 'rm-012', qty: 5 },
        { rawMaterialId: 'rm-003', qty: 150 },
      ]},
    ],
    recipe: [],
  },
  {
    id: 'p-029', name: 'Chocolate Foam', category: 'Non-Kopi', price: 25000, sku: 'NCF-009',
    description: 'Chocolate with creamy foam',
    variants: [
      { name: 'Ice', price: 25000, recipe: [
        { rawMaterialId: 'rm-013', qty: 20 },
        { rawMaterialId: 'rm-004', qty: 120 },
        { rawMaterialId: 'rm-005', qty: 30 },
      ]},
      { name: 'Hot', price: 29000, recipe: [
        { rawMaterialId: 'rm-013', qty: 20 },
        { rawMaterialId: 'rm-003', qty: 150 },
      ]},
    ],
    recipe: [],
  },
  {
    id: 'p-031', name: 'Peach Tea', category: 'Non-Kopi', price: 22000, sku: 'NCF-011',
    description: 'Earl grey with peach syrup',
    variants: [
      { name: 'Ice', price: 22000, recipe: [
        { rawMaterialId: 'rm-014', qty: 5 },
        { rawMaterialId: 'rm-009', qty: 20 },
        { rawMaterialId: 'rm-041', qty: 200 },
      ]},
      { name: 'Hot', price: 26000, recipe: [
        { rawMaterialId: 'rm-014', qty: 5 },
        { rawMaterialId: 'rm-009', qty: 20 },
        { rawMaterialId: 'rm-041', qty: 200 },
      ]},
    ],
    recipe: [],
  },
  {
    id: 'p-033', name: 'Watermelon Tea', category: 'Non-Kopi', price: 22000, sku: 'NCF-013',
    description: 'Earl grey with watermelon syrup',
    variants: [
      { name: 'Ice', price: 22000, recipe: [
        { rawMaterialId: 'rm-014', qty: 5 },
        { rawMaterialId: 'rm-010', qty: 20 },
        { rawMaterialId: 'rm-041', qty: 200 },
      ]},
      { name: 'Hot', price: 26000, recipe: [
        { rawMaterialId: 'rm-014', qty: 5 },
        { rawMaterialId: 'rm-010', qty: 20 },
        { rawMaterialId: 'rm-041', qty: 200 },
      ]},
    ],
    recipe: [],
  },

  // ── SNACK & PASTRY ─────────────────────────────────────────────────────────
  {
    id: 'p-035', name: 'Platter', category: 'Snack', price: 30000, sku: 'SNK-001',
    description: 'Mixed pastry platter',
    recipe: [
      { rawMaterialId: 'rm-025', qty: 80 },
      { rawMaterialId: 'rm-037', qty: 30 },
      { rawMaterialId: 'rm-043', qty: 50 },
    ],
  },
  {
    id: 'p-036', name: 'Welasih Sandwich', category: 'Snack', price: 25000, sku: 'SNK-002',
    description: 'Welasih signature sandwich',
    recipe: [
      { rawMaterialId: 'rm-025', qty: 100 },
      { rawMaterialId: 'rm-022', qty: 80 },
      { rawMaterialId: 'rm-037', qty: 20 },
      { rawMaterialId: 'rm-043', qty: 30 },
    ],
  },
  {
    id: 'p-037', name: 'Croissant', category: 'Snack', price: 25000, sku: 'SNK-003',
    description: 'Buttery croissant',
    recipe: [
      { rawMaterialId: 'rm-038', qty: 1 }, // 1 croissant
    ],
  },
  {
    id: 'p-038', name: 'Salt Bread', category: 'Snack', price: 25000, sku: 'SNK-004',
    description: 'Japanese style salt bread',
    recipe: [
      { rawMaterialId: 'rm-025', qty: 80 },
    ],
  },
  {
    id: 'p-039', name: 'Cheese Fries', category: 'Snack', price: 25000, sku: 'SNK-005',
    description: 'Crispy fries with cheese sauce',
    recipe: [
      { rawMaterialId: 'rm-024', qty: 150 },
      { rawMaterialId: 'rm-037', qty: 30 },
    ],
  },
  {
    id: 'p-040', name: 'Pancake', category: 'Snack', price: 20000, sku: 'SNK-006',
    description: 'Fluffy pancakes',
    recipe: [
      { rawMaterialId: 'rm-033', qty: 100 },
    ],
  },
  {
    id: 'p-041', name: 'Crinkle Fries', category: 'Snack', price: 20000, sku: 'SNK-007',
    description: 'Crinkle cut fries',
    recipe: [
      { rawMaterialId: 'rm-024', qty: 150 },
    ],
  },
  {
    id: 'p-042', name: 'Bagel Cream Cheese', category: 'Snack', price: 22000, sku: 'SNK-008',
    description: 'Bagel with cream cheese',
    recipe: [
      { rawMaterialId: 'rm-031', qty: 1 },  // 1 bagel
      { rawMaterialId: 'rm-032', qty: 40 },
    ],
  },
  {
    id: 'p-043', name: 'Pudding', category: 'Snack', price: 13000, sku: 'SNK-009',
    description: 'Homemade pudding',
    recipe: [
      { rawMaterialId: 'rm-034', qty: 100 },
    ],
  },
  {
    id: 'p-044', name: 'Donat', category: 'Snack', price: 6000, sku: 'SNK-010',
    description: 'Classic glazed donat',
    recipe: [
      { rawMaterialId: 'rm-035', qty: 60 },
    ],
  },

  // ── FOOD ───────────────────────────────────────────────────────────────────
  {
    id: 'p-045', name: 'Welasih Dinerise', category: 'Makanan', price: 30000, sku: 'FD-001',
    description: 'Scrambled eggs, grilled chicken, toasted bread, and vegetables',
    recipe: [
      { rawMaterialId: 'rm-027', qty: 2 },  // 2 eggs
      { rawMaterialId: 'rm-022', qty: 100 },
      { rawMaterialId: 'rm-025', qty: 60 },
      { rawMaterialId: 'rm-043', qty: 50 },
    ],
  },
  {
    id: 'p-046', name: 'Spaghetti Aglio Olio', category: 'Makanan', price: 30000, sku: 'FD-002',
    description: 'Spaghetti tossed in olive oil, garlic, chili flakes and smoked chicken',
    recipe: [
      { rawMaterialId: 'rm-023', qty: 120 },
      { rawMaterialId: 'rm-029', qty: 20 }, // Olive oil 20ml
      { rawMaterialId: 'rm-042', qty: 10 }, // Garlic 10g
      { rawMaterialId: 'rm-039', qty: 80 }, // Smoked chicken 80g
    ],
  },
  {
    id: 'p-047', name: 'Spaghetti Bolognese', category: 'Makanan', price: 30000, sku: 'FD-003',
    description: 'Spaghetti with slow-cooked beef in tomato sauce and smoked chicken',
    recipe: [
      { rawMaterialId: 'rm-023', qty: 120 },
      { rawMaterialId: 'rm-028', qty: 60 }, // Tomato sauce 60g
      { rawMaterialId: 'rm-039', qty: 80 },
    ],
  },
  {
    id: 'p-048', name: 'Spaghetti Alfredo', category: 'Makanan', price: 30000, sku: 'FD-004',
    description: 'Spaghetti with cream sauce and grilled chicken',
    recipe: [
      { rawMaterialId: 'rm-023', qty: 120 },
      { rawMaterialId: 'rm-030', qty: 60 }, // Cream sauce 60ml
      { rawMaterialId: 'rm-022', qty: 80 },
    ],
  },
  {
    id: 'p-049', name: 'Welasih Chicken Rice', category: 'Makanan', price: 28000, sku: 'FD-005',
    description: 'Smoked chicken served with kaylan rice',
    recipe: [
      { rawMaterialId: 'rm-039', qty: 120 },
      { rawMaterialId: 'rm-026', qty: 200 }, // Rice 200g
      { rawMaterialId: 'rm-043', qty: 30 },
    ],
  },
  {
    id: 'p-050', name: 'Garlic Chicken Rice', category: 'Makanan', price: 28000, sku: 'FD-006',
    description: 'Chicken with garlic sausage and rice',
    recipe: [
      { rawMaterialId: 'rm-022', qty: 100 },
      { rawMaterialId: 'rm-042', qty: 20 }, // Garlic/Sausage 20g
      { rawMaterialId: 'rm-026', qty: 200 },
    ],
  },
  {
    id: 'p-051', name: 'Chicken Chili and Salt', category: 'Makanan', price: 28000, sku: 'FD-007',
    description: 'Crispy chicken with chili salt seasoning',
    recipe: [
      { rawMaterialId: 'rm-022', qty: 150 },
      { rawMaterialId: 'rm-024', qty: 80 },
    ],
  },
  {
    id: 'p-052', name: 'Chicken Honey Lemon', category: 'Makanan', price: 30000, sku: 'FD-008',
    description: 'Chicken with honey lemon glaze',
    recipe: [
      { rawMaterialId: 'rm-022', qty: 150 },
      { rawMaterialId: 'rm-040', qty: 20 }, // Lemon juice 20ml
      { rawMaterialId: 'rm-026', qty: 150 },
    ],
  },

  // ── ADDITIONAL ─────────────────────────────────────────────────────────────
  {
    id: 'p-053', name: 'Espresso Shot', category: 'Tambahan', price: 5000, sku: 'ADD-001',
    description: 'Single espresso shot',
    recipe: [
      { rawMaterialId: 'rm-001', qty: 15 },
    ],
  },
  {
    id: 'p-054', name: 'Nasi / Rice', category: 'Tambahan', price: 5000, sku: 'ADD-002',
    description: 'Steamed rice',
    recipe: [
      { rawMaterialId: 'rm-026', qty: 150 },
    ],
  },
  {
    id: 'p-055', name: 'Telur / Egg', category: 'Tambahan', price: 4000, sku: 'ADD-003',
    description: 'Cooked egg',
    recipe: [
      { rawMaterialId: 'rm-027', qty: 1 },
    ],
  },
];

// ─── INITIAL SETTINGS ─────────────────────────────────────────────────────────
const INITIAL_SETTINGS = {
  businessName: 'Welasih Cafe',
  phone: '',
  address: '',
  taxRate: 11,
  currency: 'IDR',
  receiptFooter: 'Terima kasih telah berkunjung!\nWelasih Cafe',
};

// ─── CONSTANTS ────────────────────────────────────────────────────────────────
const KEYS = {
  RAW_MATERIALS: 'welasih_raw_materials',
  PRODUCTS: 'welasih_products',
  ORDERS: 'welasih_orders',
  CUSTOMERS: 'welasih_customers',
  EMPLOYEES: 'welasih_employees',
  DISCOUNTS: 'welasih_discounts',
  SETTINGS: 'welasih_settings',
  INITIALIZED: 'welasih_initialized_v3',
};

// ─── HELPERS ──────────────────────────────────────────────────────────────────
function safeRead(key, fallback) {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
}

function safeWrite(key, value) {
  if (typeof window === 'undefined') return;
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { console.error('localStorage write failed', e); }
}

function genId(prefix = 'id') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

// ─── INITIALIZATION ───────────────────────────────────────────────────────────
export function initStore() {
  if (typeof window === 'undefined') return;
  if (localStorage.getItem(KEYS.INITIALIZED)) return;

  safeWrite(KEYS.RAW_MATERIALS, INITIAL_RAW_MATERIALS);
  safeWrite(KEYS.PRODUCTS, INITIAL_PRODUCTS);
  safeWrite(KEYS.ORDERS, []);
  safeWrite(KEYS.CUSTOMERS, []);
  safeWrite(KEYS.EMPLOYEES, [
    { id: 'emp-001', name: 'Admin Owner', username: 'admin', role: 'admin', phone: '', email: '', status: 'active', joinDate: new Date().toISOString(), passwordHash: 'password123' },
    { id: 'emp-002', name: 'Kasir 1', username: 'kasir1', role: 'cashier', phone: '', email: '', status: 'active', joinDate: new Date().toISOString(), passwordHash: 'kasir123' },
  ]);
  safeWrite(KEYS.DISCOUNTS, []);
  safeWrite(KEYS.SETTINGS, INITIAL_SETTINGS);
  localStorage.setItem(KEYS.INITIALIZED, '1');
}

// ─── RAW MATERIALS API ────────────────────────────────────────────────────────
export const rawMaterialsStore = {
  getAll: () => safeRead(KEYS.RAW_MATERIALS, INITIAL_RAW_MATERIALS),
  getById: (id) => rawMaterialsStore.getAll().find(m => m.id === id) || null,
  update: (id, data) => {
    const all = rawMaterialsStore.getAll();
    const idx = all.findIndex(m => m.id === id);
    if (idx === -1) throw new Error('Bahan baku tidak ditemukan');
    all[idx] = { ...all[idx], ...data, id };
    safeWrite(KEYS.RAW_MATERIALS, all);
    return all[idx];
  },
  add: (data) => {
    const all = rawMaterialsStore.getAll();
    const item = { ...data, id: genId('rm') };
    all.push(item);
    safeWrite(KEYS.RAW_MATERIALS, all);
    return item;
  },
  delete: (id) => {
    const all = rawMaterialsStore.getAll().filter(m => m.id !== id);
    safeWrite(KEYS.RAW_MATERIALS, all);
  },
  /**
   * Check if enough raw materials exist for a product recipe (qty = number of servings)
   * Returns { ok: boolean, missing: [{name, required, available, unit}] }
   */
  checkRecipe: (recipe, qty = 1) => {
    const missing = [];
    const materials = rawMaterialsStore.getAll();
    for (const step of recipe) {
      const mat = materials.find(m => m.id === step.rawMaterialId);
      if (!mat) { missing.push({ name: step.rawMaterialId, required: step.qty * qty, available: 0, unit: '' }); continue; }
      const required = step.qty * qty;
      if (mat.stock < required) {
        missing.push({ name: mat.name, required, available: mat.stock, unit: mat.unit });
      }
    }
    return { ok: missing.length === 0, missing };
  },
  /**
   * Deduct raw material stock based on recipe × qty served
   */
  deductRecipe: (recipe, qty = 1) => {
    const all = rawMaterialsStore.getAll();
    for (const step of recipe) {
      const idx = all.findIndex(m => m.id === step.rawMaterialId);
      if (idx !== -1) {
        all[idx] = { ...all[idx], stock: Math.max(0, all[idx].stock - step.qty * qty) };
      }
    }
    safeWrite(KEYS.RAW_MATERIALS, all);
  },
};

// ─── PRODUCTS API ─────────────────────────────────────────────────────────────
export const productsStore = {
  getAll: (params = {}) => {
    let all = safeRead(KEYS.PRODUCTS, INITIAL_PRODUCTS);
    if (params.category) all = all.filter(p => p.category === params.category);
    if (params.search) all = all.filter(p => p.name.toLowerCase().includes(params.search.toLowerCase()));
    return all;
  },
  getById: (id) => productsStore.getAll().find(p => p.id === id) || null,
  getCategories: () => {
    const cats = [...new Set(safeRead(KEYS.PRODUCTS, INITIAL_PRODUCTS).map(p => p.category))];
    return cats;
  },
  update: (id, data) => {
    const all = productsStore.getAll();
    const idx = all.findIndex(p => p.id === id);
    if (idx === -1) throw new Error('Produk tidak ditemukan');
    all[idx] = { ...all[idx], ...data, id };
    safeWrite(KEYS.PRODUCTS, all);
    return all[idx];
  },
  add: (data) => {
    const all = productsStore.getAll();
    const product = { ...data, id: genId('p'), recipe: data.recipe || [] };
    all.push(product);
    safeWrite(KEYS.PRODUCTS, all);
    return product;
  },
  delete: (id) => {
    const all = productsStore.getAll().filter(p => p.id !== id);
    safeWrite(KEYS.PRODUCTS, all);
  },
};

// ─── ORDERS API ───────────────────────────────────────────────────────────────
export const ordersStore = {
  getAll: (params = {}) => {
    let all = safeRead(KEYS.ORDERS, []);
    all = all.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    if (params.limit) all = all.slice(0, parseInt(params.limit));
    return all;
  },
  create: (orderData) => {
    const all = safeRead(KEYS.ORDERS, []);
    const now = new Date();
    const receiptNo = `WLS-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(all.length + 1).padStart(4, '0')}`;

    const subtotalItems = orderData.items.reduce((s, i) => s + i.subtotal, 0);
    const goFoodSurcharge = orderData.goFoodSurcharge || 0;
    const subtotal = subtotalItems + goFoodSurcharge;
    const tax = Math.round(subtotal * 0.11);
    const itemDiscount = orderData.items.reduce((s, i) => s + (i.discountAmount || 0) * i.qty, 0);
    const pointsDiscount = (orderData.pointsRedeemed || 0) * 1000;
    const total = Math.max(0, subtotal + tax - pointsDiscount);
    const pointsEarned = Math.floor(total / 10000);

    const order = {
      id: genId('ord'),
      receiptNo,
      createdAt: now.toISOString(),
      items: orderData.items,
      paymentMethod: orderData.paymentMethod,
      splitPayments: orderData.splitPayments || null,
      orderType: orderData.orderType || 'Dine-in',
      cashierId: orderData.cashierId,
      cashierName: orderData.cashierName,
      customerId: orderData.customerId || null,
      customerName: orderData.customerName || null,
      subtotal,
      goFoodSurcharge,
      itemDiscount,
      pointsRedeemed: orderData.pointsRedeemed || 0,
      pointsDiscount,
      tax,
      total,
      change: orderData.change || 0,
      pointsEarned,
    };
    all.push(order);
    safeWrite(KEYS.ORDERS, all);

    // Deduct raw materials for each cart item
    // Prefer recipe embedded in the cart item (supports variant recipes),
    // otherwise fall back to product's base recipe.
    const products = productsStore.getAll();
    for (const cartItem of orderData.items) {
      let recipe = cartItem.recipe; // from cart item (variant-aware)
      if (!recipe || recipe.length === 0) {
        const prod = products.find(p => p.id === cartItem.productId);
        recipe = prod?.recipe || [];
      }
      if (recipe && recipe.length > 0) {
        rawMaterialsStore.deductRecipe(recipe, cartItem.qty);
      }
    }

    // Update customer loyalty points
    if (orderData.customerId) {
      const allCustomers = safeRead(KEYS.CUSTOMERS, []);
      const ci = allCustomers.findIndex(c => c.id === orderData.customerId);
      if (ci !== -1) {
        allCustomers[ci] = {
          ...allCustomers[ci],
          totalVisits: (allCustomers[ci].totalVisits || 0) + 1,
          totalSpent: (allCustomers[ci].totalSpent || 0) + total,
          loyaltyPoints: Math.max(0, (allCustomers[ci].loyaltyPoints || 0) - (orderData.pointsRedeemed || 0) + pointsEarned),
        };
        safeWrite(KEYS.CUSTOMERS, allCustomers);
      }
    }

    return order;
  },
};

// ─── CUSTOMERS API ────────────────────────────────────────────────────────────
export const customersStore = {
  getAll: () => safeRead(KEYS.CUSTOMERS, []),
  add: (data) => {
    const all = customersStore.getAll();
    const c = { ...data, id: genId('cus'), loyaltyPoints: 0, totalVisits: 0, totalSpent: 0, joinDate: new Date().toISOString() };
    all.push(c);
    safeWrite(KEYS.CUSTOMERS, all);
    return c;
  },
  update: (id, data) => {
    const all = customersStore.getAll();
    const idx = all.findIndex(c => c.id === id);
    if (idx === -1) throw new Error('Pelanggan tidak ditemukan');
    all[idx] = { ...all[idx], ...data, id };
    safeWrite(KEYS.CUSTOMERS, all);
    return all[idx];
  },
  delete: (id) => {
    safeWrite(KEYS.CUSTOMERS, customersStore.getAll().filter(c => c.id !== id));
  },
};

// ─── EMPLOYEES API ────────────────────────────────────────────────────────────
export const employeesStore = {
  getAll: () => safeRead(KEYS.EMPLOYEES, []),
  add: (data) => {
    const all = employeesStore.getAll();
    const e = { ...data, id: genId('emp'), status: 'active', joinDate: new Date().toISOString(), passwordHash: 'password123' };
    all.push(e);
    safeWrite(KEYS.EMPLOYEES, all);
    return e;
  },
  update: (id, data) => {
    const all = employeesStore.getAll();
    const idx = all.findIndex(e => e.id === id);
    if (idx === -1) throw new Error('Karyawan tidak ditemukan');
    all[idx] = { ...all[idx], ...data, id };
    safeWrite(KEYS.EMPLOYEES, all);
    return all[idx];
  },
  delete: (id) => {
    safeWrite(KEYS.EMPLOYEES, employeesStore.getAll().filter(e => e.id !== id));
  },
  authenticate: (username, password) => {
    const emp = employeesStore.getAll().find(e => e.username === username && e.passwordHash === password && e.status === 'active');
    if (!emp) throw new Error('Username atau password salah');
    return emp;
  },
};

// ─── DISCOUNTS API ────────────────────────────────────────────────────────────
export const discountsStore = {
  getAll: () => safeRead(KEYS.DISCOUNTS, []),
  getActive: () => {
    const today = new Date().toISOString().split('T')[0];
    return discountsStore.getAll().filter(d => d.isActive && d.startDate <= today && d.endDate >= today);
  },
  add: (data) => {
    const all = discountsStore.getAll();
    const d = { ...data, id: genId('disc') };
    all.push(d);
    safeWrite(KEYS.DISCOUNTS, all);
    return d;
  },
  update: (id, data) => {
    const all = discountsStore.getAll();
    const idx = all.findIndex(d => d.id === id);
    if (idx === -1) throw new Error('Diskon tidak ditemukan');
    all[idx] = { ...all[idx], ...data, id };
    safeWrite(KEYS.DISCOUNTS, all);
    return all[idx];
  },
  delete: (id) => {
    safeWrite(KEYS.DISCOUNTS, discountsStore.getAll().filter(d => d.id !== id));
  },
};

// ─── SETTINGS API ─────────────────────────────────────────────────────────────
export const settingsStore = {
  get: () => safeRead(KEYS.SETTINGS, INITIAL_SETTINGS),
  update: (data) => {
    const s = { ...settingsStore.get(), ...data };
    safeWrite(KEYS.SETTINGS, s);
    return s;
  },
};

// ─── REPORTS / SUMMARY ────────────────────────────────────────────────────────
export const reportsStore = {
  getSummary: () => {
    const orders = ordersStore.getAll();
    const products = productsStore.getAll();
    const customers = customersStore.getAll();
    const today = new Date().toISOString().split('T')[0];

    const todayOrders = orders.filter(o => o.createdAt.startsWith(today));
    const todayRevenue = todayOrders.reduce((s, o) => s + o.total, 0);
    const totalRevenue = orders.reduce((s, o) => s + o.total, 0);
    const avgOrderValue = orders.length ? Math.round(totalRevenue / orders.length) : 0;

    // top products
    const sales = {};
    orders.forEach(o => o.items.forEach(i => {
      if (!sales[i.name]) sales[i.name] = { name: i.name, qty: 0, revenue: 0 };
      sales[i.name].qty += i.qty;
      sales[i.name].revenue += i.subtotal;
    }));
    const topProducts = Object.values(sales).sort((a, b) => b.qty - a.qty).slice(0, 5);

    // payment breakdown
    const paymentBreakdown = {};
    orders.forEach(o => {
      paymentBreakdown[o.paymentMethod] = (paymentBreakdown[o.paymentMethod] || 0) + o.total;
    });

    const rawMaterials = rawMaterialsStore.getAll();
    const lowStockMaterials = rawMaterials.filter(m => m.stock > 0 && m.stock < m.minStock).length;
    const outOfStockMaterials = rawMaterials.filter(m => m.stock <= 0).length;

    return {
      todayRevenue,
      todayTransactions: todayOrders.length,
      totalRevenue,
      totalTransactions: orders.length,
      avgOrderValue,
      totalCustomers: customers.length,
      totalProducts: products.length,
      lowStockProducts: lowStockMaterials,
      outOfStockProducts: outOfStockMaterials,
      topProducts,
      paymentBreakdown,
    };
  },

  getDailyReport: (days = 7) => {
    const orders = ordersStore.getAll();
    const result = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const label = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
      const dayOrders = orders.filter(o => o.createdAt.startsWith(dateStr));
      result.push({
        date: dateStr,
        label,
        revenue: dayOrders.reduce((s, o) => s + o.total, 0),
        transactions: dayOrders.length,
      });
    }
    return result;
  },
};

// ─── AUTH ─────────────────────────────────────────────────────────────────────
export function loginOffline(username, password) {
  const user = employeesStore.authenticate(username, password);
  const token = `offline-${user.id}-${Date.now()}`;
  return { user: { id: user.id, name: user.name, role: user.role, username: user.username }, token };
}

// ─── HELD ORDERS API ─────────────────────────────────────────────────────────
const HELD_ORDERS_KEY = 'welasih_held_orders';
export const heldOrdersStore = {
  getAll: () => { try { return JSON.parse(localStorage.getItem(HELD_ORDERS_KEY)||'[]'); } catch { return []; } },
  save: (held) => { try { localStorage.setItem(HELD_ORDERS_KEY, JSON.stringify(held)); } catch {} },
};
