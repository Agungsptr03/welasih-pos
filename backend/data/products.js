const products = [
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
  {
    id: 'p-009', name: 'Magic Coffee', category: 'Kopi', price: 28000, sku: 'COF-001',
    description: 'Signature magic espresso blend',
    recipe: [
      { rawMaterialId: 'rm-001', qty: 30 },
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
      { rawMaterialId: 'rm-002', qty: 30 },
      { rawMaterialId: 'rm-009', qty: 15 },
      { rawMaterialId: 'rm-041', qty: 100 },
      { rawMaterialId: 'rm-017', qty: 5 },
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
  {
    id: 'p-021', name: 'Dirty Matcha', category: 'Non-Kopi', price: 30000, sku: 'NCF-001',
    description: 'Matcha with espresso shot',
    recipe: [
      { rawMaterialId: 'rm-011', qty: 8 },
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
      { rawMaterialId: 'rm-036', qty: 1 },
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
  {
    id: 'p-041', name: 'Croissant Butter', category: 'Snack', price: 24000, sku: 'FOD-001',
    description: 'Buttery flaky croissant',
    recipe: [
      { rawMaterialId: 'rm-038', qty: 1 },
    ],
  },
  {
    id: 'p-042', name: 'Bagel Cream Cheese', category: 'Snack', price: 32000, sku: 'FOD-002',
    description: 'Toasted bagel with cream cheese',
    recipe: [
      { rawMaterialId: 'rm-031', qty: 1 },
      { rawMaterialId: 'rm-032', qty: 50 },
    ],
  },
  {
    id: 'p-043', name: 'French Fries', category: 'Snack', price: 25000, sku: 'FOD-003',
    description: 'Crispy golden fries',
    recipe: [
      { rawMaterialId: 'rm-024', qty: 180 },
    ],
  },
  {
    id: 'p-044', name: 'Spaghetti Aglio', category: 'Makanan', price: 38000, sku: 'FOD-004',
    description: 'Spaghetti aglio e olio',
    recipe: [
      { rawMaterialId: 'rm-023', qty: 160 },
      { rawMaterialId: 'rm-029', qty: 15 },
      { rawMaterialId: 'rm-042', qty: 10 },
      { rawMaterialId: 'rm-043', qty: 40 },
    ],
  },
  {
    id: 'p-045', name: 'Chicken Rice Bowl', category: 'Makanan', price: 42000, sku: 'FOD-005',
    description: 'Grilled chicken over rice',
    recipe: [
      { rawMaterialId: 'rm-022', qty: 150 },
      { rawMaterialId: 'rm-026', qty: 200 },
      { rawMaterialId: 'rm-043', qty: 50 },
    ],
  },
  {
    id: 'p-046', name: 'Pancake Maple', category: 'Snack', price: 30000, sku: 'FOD-006',
    description: 'Fluffy pancake with maple',
    recipe: [
      { rawMaterialId: 'rm-033', qty: 120 },
      { rawMaterialId: 'rm-027', qty: 1 },
    ],
  },
  {
    id: 'p-047', name: 'Donat Gula', category: 'Snack', price: 15000, sku: 'FOD-007',
    description: 'Classic sugar donut',
    recipe: [
      { rawMaterialId: 'rm-035', qty: 90 },
    ],
  },
  {
    id: 'p-048', name: 'Pudding Karamel', category: 'Snack', price: 18000, sku: 'FOD-008',
    description: 'Soft caramel pudding',
    recipe: [
      { rawMaterialId: 'rm-034', qty: 100 },
      { rawMaterialId: 'rm-019', qty: 15 },
    ],
  },
  {
    id: 'p-049', name: 'Smoked Chicken Croissant', category: 'Makanan', price: 45000, sku: 'FOD-009',
    description: 'Croissant with smoked chicken',
    recipe: [
      { rawMaterialId: 'rm-038', qty: 1 },
      { rawMaterialId: 'rm-039', qty: 60 },
      { rawMaterialId: 'rm-037', qty: 30 },
      { rawMaterialId: 'rm-043', qty: 30 },
    ],
  },
];

const categories = ['Signature', 'Kopi', 'Non-Kopi', 'Makanan', 'Snack'];

let nextProductId = 100;

function getAll() { return products; }
function getById(id) { return products.find(p => p.id === id) || null; }
function getCategories() { return categories; }
function addProduct(data) {
  const id = `p-${nextProductId++}`;
  products.push({ ...data, id });
  return products[products.length - 1];
}
function updateProduct(id, data) {
  const p = getById(id);
  if (!p) return null;
  Object.assign(p, data);
  return p;
}
function deleteProduct(id) {
  const idx = products.findIndex(p => p.id === id);
  if (idx === -1) return false;
  products.splice(idx, 1);
  return true;
}

module.exports = { getAll, getById, getCategories, addProduct, updateProduct, deleteProduct, products, categories };
