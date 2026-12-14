const express = require('express');
const router = express.Router();
const { authenticateToken, requireRole } = require('../middleware/auth');
const productsData = require('../data/products');
const { addAuditLog } = require('../data/store');
const { getRawMaterial } = require('../data/rawMaterials');

function computeHpp(product, variantName) {
  const variant = variantName && product.variants ? product.variants.find(v => v.name === variantName) : null;
  const recipe = variant ? variant.recipe : (product.recipe || []);
  return recipe.reduce((s, r) => {
    const rm = getRawMaterial(r.rawMaterialId);
    return s + (rm ? rm.costPerUnit * r.qty : 0);
  }, 0);
}

router.get('/', authenticateToken, (req, res) => {
  const { category, search } = req.query;
  let result = productsData.getAll();
  if (category) result = result.filter(p => p.category === category);
  if (search) result = result.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));
  res.json(result);
});

router.get('/categories', authenticateToken, (req, res) => {
  res.json(productsData.getCategories());
});

router.get('/:id', authenticateToken, (req, res) => {
  const p = productsData.getById(req.params.id);
  if (!p) return res.status(404).json({ error: 'Produk tidak ditemukan' });
  res.json(p);
});

router.post('/', authenticateToken, requireRole('admin'), (req, res) => {
  const { name, category, price, sku, description, variants, recipe, bigSizePriceDelta, bigSizeRecipeMultiplier } = req.body;
  if (!name || !category || !price) return res.status(400).json({ error: 'Nama, kategori, dan harga wajib diisi' });
  const priceNum = parseFloat(price);
  if (!Number.isFinite(priceNum) || priceNum < 0) return res.status(400).json({ error: 'Harga tidak valid' });
  const DRINK_CATS = ['Signature', 'Kopi', 'Non-Kopi'];
  const isDrink = DRINK_CATS.includes(String(category));
  const extra = {};
  if (isDrink) {
    const delta = Number(bigSizePriceDelta);
    extra.bigSizePriceDelta = Number.isFinite(delta) && delta >= 0 && delta <= 100000 ? Math.round(delta) : 5000;
    const mult = Number(bigSizeRecipeMultiplier);
    extra.bigSizeRecipeMultiplier = Number.isFinite(mult) && mult >= 1 && mult <= 3 ? mult : 1.35;
  }
  const product = productsData.addProduct({
    name: String(name).slice(0, 100),
    category: String(category),
    price: priceNum,
    sku: sku ? String(sku).slice(0, 30) : undefined,
    description: description ? String(description).slice(0, 300) : '',
    variants: Array.isArray(variants) ? variants : undefined,
    recipe: Array.isArray(recipe) ? recipe : [],
    ...extra,
  });
  addAuditLog(req.user.username, req.user.role, 'PRODUCT_CREATE', `Produk "${name}" ditambahkan`);
  res.status(201).json(product);
});

router.put('/:id', authenticateToken, requireRole('admin'), (req, res) => {
  const { name, category, price, sku, description, variants, recipe, bigSizePriceDelta, bigSizeRecipeMultiplier } = req.body;
  const DRINK_CATS = ['Signature', 'Kopi', 'Non-Kopi'];
  const resolvedCategory = category !== undefined ? String(category) : null;
  const existing = productsData.getById(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Produk tidak ditemukan' });
  const effectiveCategory = resolvedCategory || existing.category;
  const isDrink = DRINK_CATS.includes(effectiveCategory);
  const extra = {};
  if (isDrink) {
    if (bigSizePriceDelta !== undefined) {
      const delta = Number(bigSizePriceDelta);
      extra.bigSizePriceDelta = Number.isFinite(delta) && delta >= 0 && delta <= 100000 ? Math.round(delta) : 5000;
    }
    if (bigSizeRecipeMultiplier !== undefined) {
      const mult = Number(bigSizeRecipeMultiplier);
      extra.bigSizeRecipeMultiplier = Number.isFinite(mult) && mult >= 1 && mult <= 3 ? mult : 1.35;
    }
  }
  if (price !== undefined) {
    const priceNum = parseFloat(price);
    if (!Number.isFinite(priceNum) || priceNum < 0) return res.status(400).json({ error: 'Harga tidak valid' });
  }
  const updated = productsData.updateProduct(req.params.id, {
    ...(name !== undefined && { name: String(name).slice(0, 100) }),
    ...(resolvedCategory !== null && { category: resolvedCategory }),
    ...(price !== undefined && { price: parseFloat(price) }),
    ...(sku !== undefined && { sku: String(sku).slice(0, 30) }),
    ...(description !== undefined && { description: String(description).slice(0, 300) }),
    ...(variants !== undefined && { variants }),
    ...(recipe !== undefined && { recipe }),
    ...extra,
  });
  if (!updated) return res.status(404).json({ error: 'Produk tidak ditemukan' });
  addAuditLog(req.user.username, req.user.role, 'PRODUCT_UPDATE', `Produk "${updated.name}" diperbarui`);
  res.json(updated);
});

router.delete('/:id', authenticateToken, requireRole('admin'), (req, res) => {
  const p = productsData.getById(req.params.id);
  if (!p) return res.status(404).json({ error: 'Produk tidak ditemukan' });
  productsData.deleteProduct(req.params.id);
  addAuditLog(req.user.username, req.user.role, 'PRODUCT_DELETE', `Produk "${p.name}" dihapus`);
  res.json({ success: true });
});

module.exports = router;
