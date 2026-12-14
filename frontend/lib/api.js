import {
  initStore,
  productsStore,
  categoriesStore,
  rawMaterialsStore,
  internalUsagesStore,
  ordersStore,
  customersStore,
  employeesStore,
  discountsStore,
  settingsStore,
  reportsStore,
  shiftsStore,
  auditLogsStore,
  stockMutationsStore,
  heldOrdersStore,
  baristaQueueStore,
  loginOffline,
  resetDemoData,
  computeHpp,
  getMaxCraftableQty,
  POINTS_VALUE,
  POINTS_RATE,
} from '@/lib/store';
import { CALIBRATION_PRESETS } from '@/lib/posLogic';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '';
let apiOnline = false;
let apiChecked = false;

async function probeApi() {
  if (!API_URL || apiChecked) return apiOnline;
  apiChecked = true;
  try {
    const res = await fetch(`${API_URL}/api/health`, { signal: AbortSignal.timeout(2000) });
    apiOnline = res.ok;
  } catch { apiOnline = false; }
  return apiOnline;
}

if (typeof window !== 'undefined') {
  initStore();
  probeApi();
}

function getToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('pos_token');
}

async function apiFetch(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
      ...options.headers,
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const err = new Error(body.error || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

export function isApiConnected() { return API_URL && apiOnline; }

async function remoteOrLocal(remoteFn, localFn) {
  if (await probeApi()) {
    try { return await remoteFn(); } catch (err) {
      if (err && err.status) throw err;
      return await localFn();
    }
  }
  return localFn();
}

export const api = {
  login: async (data) => {
    if (await probeApi()) {
      try {
        const res = await apiFetch('/api/auth/login', { method: 'POST', body: JSON.stringify(data) });
        return res;
      } catch { /* fall through to offline */ }
    }
    return loginOffline(data.username, data.password);
  },
  logout: async () => {},

  getProducts: async (params = {}) => remoteOrLocal(
    () => apiFetch('/api/products'),
    () => productsStore.getAll(params)
  ),
  getCategories: async () => remoteOrLocal(
    () => apiFetch('/api/products/categories'),
    () => productsStore.getCategories()
  ),
  getCategoryList: async () => categoriesStore.getAll(),
  createCategory: async (data) => categoriesStore.add(data),
  updateCategory: async (id, data) => categoriesStore.update(id, data),
  deleteCategory: async (id) => categoriesStore.delete(id),
  createProduct: async (data) => remoteOrLocal(
    () => apiFetch('/api/products', { method: 'POST', body: JSON.stringify(data) }),
    () => productsStore.add(data)
  ),
  updateProduct: async (id, data) => remoteOrLocal(
    () => apiFetch(`/api/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    () => productsStore.update(id, data)
  ),
  deleteProduct: async (id) => remoteOrLocal(
    () => apiFetch(`/api/products/${id}`, { method: 'DELETE' }),
    () => productsStore.delete(id)
  ),

  getOrders: async (params = {}) => remoteOrLocal(
    () => apiFetch('/api/orders'),
    () => ordersStore.getAll(params)
  ),
  createOrder: async (data) => remoteOrLocal(
    () => apiFetch('/api/orders', { method: 'POST', body: JSON.stringify(data) }),
    () => ordersStore.create(data)
  ),
  voidOrder: async (id, reason, actor) => remoteOrLocal(
    () => apiFetch(`/api/orders/${id}/void`, { method: 'POST', body: JSON.stringify({ reason }) }),
    () => ordersStore.void(id, reason, actor)
  ),

  getCustomers: async () => remoteOrLocal(
    () => apiFetch('/api/customers'),
    () => customersStore.getAll()
  ),
  createCustomer: async (data) => remoteOrLocal(
    () => apiFetch('/api/customers', { method: 'POST', body: JSON.stringify(data) }),
    () => customersStore.add(data)
  ),
  updateCustomer: async (id, data) => remoteOrLocal(
    () => apiFetch(`/api/customers/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    () => customersStore.update(id, data)
  ),
  deleteCustomer: async (id) => remoteOrLocal(
    () => apiFetch(`/api/customers/${id}`, { method: 'DELETE' }),
    () => customersStore.delete(id)
  ),

  getEmployees: async () => remoteOrLocal(
    () => apiFetch('/api/employees'),
    () => employeesStore.getAll()
  ),
  getStaffRoster: async () => employeesStore.getRoster(),
  createEmployee: async (data) => remoteOrLocal(
    () => apiFetch('/api/employees', { method: 'POST', body: JSON.stringify(data) }),
    () => employeesStore.add(data)
  ),
  updateEmployee: async (id, data) => remoteOrLocal(
    () => apiFetch(`/api/employees/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    () => employeesStore.update(id, data)
  ),
  deleteEmployee: async (id) => remoteOrLocal(
    () => apiFetch(`/api/employees/${id}`, { method: 'DELETE' }),
    () => employeesStore.delete(id)
  ),

  getDiscounts: async () => remoteOrLocal(
    () => apiFetch('/api/discounts'),
    () => discountsStore.getAll()
  ),
  getActiveDiscounts: async () => remoteOrLocal(
    () => apiFetch('/api/discounts/active'),
    () => discountsStore.getActive()
  ),
  createDiscount: async (data) => remoteOrLocal(
    () => apiFetch('/api/discounts', { method: 'POST', body: JSON.stringify(data) }),
    () => discountsStore.add(data)
  ),
  updateDiscount: async (id, data) => remoteOrLocal(
    () => apiFetch(`/api/discounts/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    () => discountsStore.update(id, data)
  ),
  deleteDiscount: async (id) => remoteOrLocal(
    () => apiFetch(`/api/discounts/${id}`, { method: 'DELETE' }),
    () => discountsStore.delete(id)
  ),

  getSummary: async () => remoteOrLocal(
    () => apiFetch('/api/reports/summary'),
    () => reportsStore.getSummary()
  ),
  getDailyReport: async (days = 7) => remoteOrLocal(
    () => apiFetch(`/api/reports/daily?days=${days}`),
    () => reportsStore.getDailyReport(days)
  ),

  getSettings: async () => remoteOrLocal(
    () => apiFetch('/api/settings'),
    () => settingsStore.get()
  ),
  updateSettings: async (data) => remoteOrLocal(
    () => apiFetch('/api/settings', { method: 'PUT', body: JSON.stringify(data) }),
    () => settingsStore.update(data)
  ),

  getRawMaterials: async () => remoteOrLocal(
    () => apiFetch('/api/raw-materials'),
    () => rawMaterialsStore.getAll()
  ),
  updateRawMaterial: async (id, data) => remoteOrLocal(
    () => apiFetch(`/api/raw-materials/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    () => rawMaterialsStore.update(id, data)
  ),
  addRawMaterial: async (data) => rawMaterialsStore.add(data),
  deleteRawMaterial: async (id) => rawMaterialsStore.delete(id),

  getInternalUsages: async (params = {}) => internalUsagesStore.getAll(params),
  recordInternalUsage: async (data) => internalUsagesStore.record(data),
  updateInternalUsageNote: async (id, notes, actor, role) => internalUsagesStore.updateNote(id, notes, actor, role),
  verifyInternalUsageAnomaly: async (id, verifiedNote, actor, role) => internalUsagesStore.verifyAnomaly(id, verifiedNote, actor, role),
  voidInternalUsage: async (id, reason, actor, role) => internalUsagesStore.void(id, reason, actor, role),

  getShifts: async () => shiftsStore.getAll(),
  getActiveShift: async () => shiftsStore.getActive(),
  openShift: async (data) => shiftsStore.open(data),
  clockInStaffWithPin: async (shiftId, employeeId, pin, actor, role) => shiftsStore.clockInWithPin(shiftId, employeeId, pin, actor, role),
  updateShiftDutyStaff: async (shiftId, employeeIds, actor, role) => shiftsStore.updateDutyStaff(shiftId, employeeIds, actor, role),
  closeShift: async (id, data) => shiftsStore.close(id, data),

  getAuditLogs: async () => remoteOrLocal(
    () => apiFetch('/api/audit-logs'),
    () => auditLogsStore.getAll()
  ),
  getStockMutations: async () => stockMutationsStore.getAll(),
  addStockMutation: async (data) => stockMutationsStore.add(data),

  getHeldOrders: async () => heldOrdersStore.getAll(),
  saveHeldOrders: async (held) => heldOrdersStore.save(held),

  getBaristaQueue: async () => baristaQueueStore.getAll(),
  getBaristaActive: async () => baristaQueueStore.getActive(),
  advanceBaristaTicket: async (ticketId, stage) => baristaQueueStore.advance(ticketId, stage),
  updateOrderTable: async (orderId, newTableTag) => ordersStore.updateTable(orderId, newTableTag),

  resetDemoData: async () => { await resetDemoData(); return { success: true }; },
};

export { CALIBRATION_PRESETS, computeHpp, getMaxCraftableQty, POINTS_VALUE, POINTS_RATE };

export function formatCurrency(amount) {
  return 'Rp ' + new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(amount || 0);
}

export function formatNumber(amount) {
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(amount || 0);
}

export function formatDate(dt) {
  return new Date(dt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}

export function formatDateShort(dt) {
  return new Date(dt).toLocaleDateString('id-ID', { dateStyle: 'medium' });
}

export function getUser() {
  if (typeof window === 'undefined') return null;
  try { return JSON.parse(localStorage.getItem('pos_user') || 'null'); } catch { return null; }
}

export function setSession(user, token) {
  localStorage.setItem('pos_user', JSON.stringify(user));
  localStorage.setItem('pos_token', token);
}

export function clearSession() {
  localStorage.removeItem('pos_user');
  localStorage.removeItem('pos_token');
}

export const CATEGORY_LABEL = {
  'Signature': 'Signature',
  'Kopi': 'Kopi',
  'Non-Kopi': 'Non-Kopi',
  'Makanan': 'Makanan',
  'Snack': 'Snack',
  'Tambahan': 'Tambahan',
};