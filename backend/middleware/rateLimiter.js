function rateLimiter(maxRequests, windowMs) {
  const hits = new Map();
  return (req, res, next) => {
    const key = req.ip || (req.connection && req.connection.remoteAddress) || 'local';
    const now = Date.now();
    const entry = hits.get(key) || { count: 0, start: now };
    if (now - entry.start > windowMs) {
      entry.count = 1;
      entry.start = now;
    } else {
      entry.count++;
    }
    hits.set(key, entry);
    if (entry.count > maxRequests) {
      return res.status(429).json({ error: 'Terlalu banyak permintaan, coba lagi nanti' });
    }
    next();
  };
}

const loginLimiter    = rateLimiter(15, 60000);
const standardLimiter = rateLimiter(400, 60000);

module.exports = { loginLimiter, standardLimiter };
