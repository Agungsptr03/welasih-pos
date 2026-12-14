const express = require('express');
const cors = require('cors');
const { standardLimiter } = require('./middleware/rateLimiter');
const store = require('./data/store');
const productsData = require('./data/products');

const app = express();

const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:3000';

app.use(cors({ origin: CORS_ORIGIN, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(standardLimiter);

app.use((req, res, next) => {
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

app.use('/api/auth',      require('./routes/auth'));
app.use('/api/products',  require('./routes/products'));
app.use('/api/raw-materials', require('./routes/rawMaterials'));
app.use('/api/orders',    require('./routes/orders'));
app.use('/api/customers', require('./routes/customers'));
app.use('/api/employees', require('./routes/employees'));
app.use('/api/discounts', require('./routes/discounts'));
app.use('/api/reports',   require('./routes/reports'));
app.use('/api/audit-logs', require('./routes/auditLogs'));
app.use('/api/settings',  require('./routes/settings'));

app.get('/api/health', (req, res) => res.json({ status: 'ok', name: 'Welasih Coffee POS API', time: new Date().toISOString() }));

app.use((err, req, res, next) => {
  console.error(err.message);
  res.status(500).json({ error: 'Internal server error' });
});

if (store.orders.length === 0) store.seedOrders();

const PORT = process.env.PORT || 5000;
if (require.main === module) {
  app.listen(PORT, () => {
    console.log('Welasih Coffee POS API running on port ' + PORT);
  });
}

module.exports = app;

