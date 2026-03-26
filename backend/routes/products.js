const express = require('express');
const router = express.Router();
const store = require('../data/store');

router.get('/', (req, res) => {
  const { category, search } = req.query;
  let result = [...store.products];
  if (category) result = result.filter(p => p.category === category);
  if (search) result = result.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));
  res.json(result);
});

router.get('/categories', (req, res) => {
  res.json(store.categories);
});

router.get('/:id', (req, res) => {
  const product = store.products.find(p => p.id === parseInt(req.params.id));
  if (!product) return res.status(404).json({ error: 'Produk tidak ditemukan' });
  res.json(product);
});

router.post('/', (req, res) => {
  const { name, category, price, stock, sku, description } = req.body;
  if (!name || !category || !price) return res.status(400).json({ error: 'Nama, kategori, dan harga wajib diisi' });
  const newProduct = {
    id: ++store.nextId.products,
    name, category,
    price: parseFloat(price),
    stock: parseInt(stock) || 0,
    sku: sku || `PRD-${store.nextId.products}`,
    description: description || '',
    image: null,
  };
  store.products.push(newProduct);
  res.status(201).json(newProduct);
});

router.put('/:id', (req, res) => {
  const idx = store.products.findIndex(p => p.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'Produk tidak ditemukan' });
  store.products[idx] = { ...store.products[idx], ...req.body, id: store.products[idx].id };
  res.json(store.products[idx]);
});

router.delete('/:id', (req, res) => {
  const idx = store.products.findIndex(p => p.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'Produk tidak ditemukan' });
  store.products.splice(idx, 1);
  res.json({ success: true });
});

module.exports = router;
