const rawMaterials = [
  { id: 'rm-001', name: 'Arabica Argopuro',            unit: 'gram', stock: 5000,  minStock: 500,  category: 'Kopi',    costPerUnit: 300 },
  { id: 'rm-002', name: 'Robusta Hayati',              unit: 'gram', stock: 5000,  minStock: 500,  category: 'Kopi',    costPerUnit: 250 },
  { id: 'rm-003', name: 'Freshmilk Greenfields',       unit: 'ml',   stock: 10000, minStock: 1000, category: 'Susu',    costPerUnit: 20 },
  { id: 'rm-004', name: 'UHT Milk',                    unit: 'ml',   stock: 10000, minStock: 1000, category: 'Susu',    costPerUnit: 15 },
  { id: 'rm-005', name: 'Shineroad Creamer',           unit: 'ml',   stock: 8000,  minStock: 500,  category: 'Susu',    costPerUnit: 20 },
  { id: 'rm-006', name: 'Delifru Syrup Brown Sugar',   unit: 'ml',   stock: 3000,  minStock: 300,  category: 'Sirup',   costPerUnit: 25 },
  { id: 'rm-007', name: 'Delifru Syrup Vanilla',       unit: 'ml',   stock: 3000,  minStock: 300,  category: 'Sirup',   costPerUnit: 25 },
  { id: 'rm-008', name: 'Delifru Syrup Salted Caramel',unit: 'ml',   stock: 3000,  minStock: 300,  category: 'Sirup',   costPerUnit: 25 },
  { id: 'rm-009', name: 'Delifru Syrup Peach',         unit: 'ml',   stock: 3000,  minStock: 300,  category: 'Sirup',   costPerUnit: 25 },
  { id: 'rm-010', name: 'Delifru Syrup Watermelon',    unit: 'ml',   stock: 3000,  minStock: 300,  category: 'Sirup',   costPerUnit: 25 },
  { id: 'rm-011', name: 'Pure Matcha Powder',          unit: 'gram', stock: 160,   minStock: 200,  category: 'Bubuk',   costPerUnit: 500 },
  { id: 'rm-012', name: 'Charcoal Powder',             unit: 'gram', stock: 1000,  minStock: 100,  category: 'Bubuk',   costPerUnit: 100 },
  { id: 'rm-013', name: 'Chocolate Powder Dripp',      unit: 'gram', stock: 2000,  minStock: 200,  category: 'Bubuk',   costPerUnit: 70 },
  { id: 'rm-014', name: 'Earl Grey Tea',               unit: 'gram', stock: 1000,  minStock: 100,  category: 'Teh',     costPerUnit: 60 },
  { id: 'rm-015', name: 'Root Beer',                   unit: 'ml',   stock: 5000,  minStock: 500,  category: 'Minuman', costPerUnit: 8 },
  { id: 'rm-016', name: 'Coconut Water / Hydrococo',   unit: 'ml',   stock: 5000,  minStock: 500,  category: 'Minuman', costPerUnit: 8 },
  { id: 'rm-017', name: 'Dried Lime',                  unit: 'gram', stock: 500,   minStock: 50,   category: 'Garnish', costPerUnit: 150 },
  { id: 'rm-018', name: 'Lemon Zest / Peel',           unit: 'gram', stock: 500,   minStock: 50,   category: 'Garnish', costPerUnit: 100 },
  { id: 'rm-019', name: 'Caramel Sauce',               unit: 'ml',   stock: 2000,  minStock: 200,  category: 'Saus',    costPerUnit: 50 },
  { id: 'rm-020', name: 'Butterscotch Foam',           unit: 'ml',   stock: 2000,  minStock: 200,  category: 'Saus',    costPerUnit: 60 },
  { id: 'rm-021', name: 'Mixberries Pulp',             unit: 'ml',   stock: 2000,  minStock: 200,  category: 'Buah',    costPerUnit: 55 },
  { id: 'rm-022', name: 'Chicken Fillet',              unit: 'gram', stock: 10000, minStock: 1000, category: 'Makanan', costPerUnit: 55 },
  { id: 'rm-023', name: 'Spaghetti',                   unit: 'gram', stock: 5000,  minStock: 500,  category: 'Makanan', costPerUnit: 25 },
  { id: 'rm-024', name: 'French Fries',                unit: 'gram', stock: 5000,  minStock: 500,  category: 'Makanan', costPerUnit: 20 },
  { id: 'rm-025', name: 'Bread / Bun',                 unit: 'gram', stock: 3000,  minStock: 300,  category: 'Makanan', costPerUnit: 25 },
  { id: 'rm-026', name: 'Rice (Kaylan)',               unit: 'gram', stock: 10000, minStock: 1000, category: 'Makanan', costPerUnit: 12 },
  { id: 'rm-027', name: 'Egg',                         unit: 'pcs',  stock: 200,   minStock: 20,   category: 'Makanan', costPerUnit: 2500 },
  { id: 'rm-028', name: 'Tomato Sauce',                unit: 'gram', stock: 3000,  minStock: 300,  category: 'Saus',    costPerUnit: 20 },
  { id: 'rm-029', name: 'Olive Oil',                   unit: 'ml',   stock: 1000,  minStock: 100,  category: 'Bumbu',   costPerUnit: 70 },
  { id: 'rm-030', name: 'Cream Sauce',                 unit: 'ml',   stock: 2000,  minStock: 200,  category: 'Saus',    costPerUnit: 45 },
  { id: 'rm-031', name: 'Bagel',                       unit: 'pcs',  stock: 100,   minStock: 10,   category: 'Makanan', costPerUnit: 5000 },
  { id: 'rm-032', name: 'Cream Cheese',                unit: 'gram', stock: 2000,  minStock: 200,  category: 'Makanan', costPerUnit: 100 },
  { id: 'rm-033', name: 'Pancake Mix',                 unit: 'gram', stock: 3000,  minStock: 300,  category: 'Makanan', costPerUnit: 22 },
  { id: 'rm-034', name: 'Pudding Mix',                 unit: 'gram', stock: 2000,  minStock: 200,  category: 'Makanan', costPerUnit: 25 },
  { id: 'rm-035', name: 'Donat Dough',                 unit: 'gram', stock: 3000,  minStock: 300,  category: 'Makanan', costPerUnit: 20 },
  { id: 'rm-036', name: 'Ice Cream Scoop',             unit: 'pcs',  stock: 100,   minStock: 10,   category: 'Makanan', costPerUnit: 4000 },
  { id: 'rm-037', name: 'Cheese Slice',                unit: 'gram', stock: 2000,  minStock: 200,  category: 'Makanan', costPerUnit: 80 },
  { id: 'rm-038', name: 'Croissant Dough',             unit: 'pcs',  stock: 8,     minStock: 10,   category: 'Makanan', costPerUnit: 8000 },
  { id: 'rm-039', name: 'Smoked Chicken',              unit: 'gram', stock: 5000,  minStock: 500,  category: 'Makanan', costPerUnit: 60 },
  { id: 'rm-040', name: 'Lemon Juice',                 unit: 'ml',   stock: 1000,  minStock: 100,  category: 'Buah',    costPerUnit: 50 },
  { id: 'rm-041', name: 'Air / Water',                 unit: 'ml',   stock: 50000, minStock: 5000, category: 'Lainnya', costPerUnit: 0.5 },
  { id: 'rm-042', name: 'Garlic / Garlic Sausage',     unit: 'gram', stock: 1000,  minStock: 100,  category: 'Bumbu',   costPerUnit: 25 },
  { id: 'rm-043', name: 'Fresh Vegetables',            unit: 'gram', stock: 3000,  minStock: 300,  category: 'Makanan', costPerUnit: 20 },
  { id: 'rm-044', name: 'Oat Milk',                    unit: 'ml',   stock: 180,   minStock: 500,  category: 'Susu',    costPerUnit: 22 },
];

function getAll() { return rawMaterials; }
function getRawMaterial(id) { return rawMaterials.find(r => r.id === id) || null; }
function updateRawMaterial(id, data) {
  const idx = rawMaterials.findIndex(r => r.id === id);
  if (idx === -1) return null;
  Object.assign(rawMaterials[idx], data);
  return rawMaterials[idx];
}

module.exports = { getAll, getRawMaterial, updateRawMaterial, rawMaterials };
