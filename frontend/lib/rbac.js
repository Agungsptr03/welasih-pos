export const ROLES = {
  ADMIN: 'admin',
  CASHIER: 'cashier',
};

export const ROUTE_ACCESS = {
  '/dashboard':  ['admin'],
  '/kasir':      ['admin', 'cashier'],
  '/barista':    ['admin', 'cashier'],
  '/shift':      ['admin', 'cashier'],
  '/internal':   ['admin', 'cashier'],
  '/produk':     ['admin'],
  '/inventori':  ['admin'],
  '/laporan':    ['admin'],
  '/pelanggan':  ['admin'],
  '/karyawan':   ['admin'],
  '/diskon':     ['admin'],
  '/audit':      ['admin'],
  '/pengaturan': ['admin'],
};

export const DEFAULT_ROUTE = {
  admin: '/dashboard',
  cashier: '/kasir',
};

export function canAccess(role, path) {
  const segment = '/' + (path || '').replace(/^\//, '').split('/')[0];
  const allowed = ROUTE_ACCESS[segment];
  if (!allowed) return true;
  return allowed.includes(role);
}

export const ROLE_LABEL = {
  admin: 'Admin / Owner',
  cashier: 'Barista & Kasir',
};