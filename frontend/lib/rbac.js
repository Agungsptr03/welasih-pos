// Role-Based Access Control (RBAC) configuration
// Roles: admin (owner), cashier (kasir)

export const ROLES = {
  ADMIN: 'admin',
  CASHIER: 'cashier',
};

// Route access per role
export const ROUTE_ACCESS = {
  '/dashboard':  ['admin'],
  '/kasir':      ['admin', 'cashier'],
  '/shift':      ['admin', 'cashier'],
  '/produk':     ['admin'],
  '/inventori':  ['admin', 'cashier'],   // kasir dapat akses inventori
  '/laporan':    ['admin'],
  '/pelanggan':  ['admin'],
  '/karyawan':   ['admin'],
  '/diskon':     ['admin'],
  '/pengaturan': ['admin'],
};

// Default landing page after login, per role
export const DEFAULT_ROUTE = {
  admin:    '/dashboard',
  cashier:  '/kasir',
};

/**
 * Check whether a role has access to a given pathname.
 */
export function canAccess(role, path) {
  const segment = '/' + (path || '').replace(/^\//, '').split('/')[0];
  const allowed = ROUTE_ACCESS[segment];
  if (!allowed) return true; // public / unknown
  return allowed.includes(role);
}

export const ROLE_LABEL = {
  admin:   'Admin / Owner',
  cashier: 'Kasir',
};

export const ROLE_COLOR = {
  admin:   'linear-gradient(135deg, #A0522D, #6B3A2A)',
  cashier: 'linear-gradient(135deg, #8B6914, #A07820)',
};
