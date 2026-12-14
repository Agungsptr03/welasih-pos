const { verifyToken } = require('./crypto');

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET wajib diatur di environment production');
}
const JWT_SECRET = process.env.JWT_SECRET || 'welasih-dev-secret-change-in-production';

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Token diperlukan' });
  const payload = verifyToken(token, JWT_SECRET);
  if (!payload) return res.status(401).json({ error: 'Token tidak valid atau kedaluwarsa' });
  req.user = payload;
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Tidak terautentikasi' });
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'Akses ditolak: izin tidak mencukupi' });
    next();
  };
}

module.exports = { authenticateToken, requireRole, JWT_SECRET };
