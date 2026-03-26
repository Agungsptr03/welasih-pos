/**
 * Welasih Cafe — API Compatibility Layer (Offline)
 * All calls now read/write from the local store instead of Express backend.
 */
import {
  initStore,
  productsStore,
  rawMaterialsStore,
  ordersStore,
  customersStore,
  employeesStore,
  discountsStore,
  settingsStore,
  reportsStore,
  loginOffline,
} from '@/lib/store';

// Initialize the store on first import (client-side only)
if (typeof window !== 'undefined') {
  initStore();
}

// ─── SYNCHRONOUS WRAPPERS (return Promises to match original API shape) ────────
export const api = {
  // Auth
  login: async (data) => loginOffline(data.username, data.password),
  logout: async () => { /* no-op offline */ },

  // Products
  getProducts: async (params = {}) => productsStore.getAll(params),
  getCategories: async () => productsStore.getCategories(),
  createProduct: async (data) => productsStore.add(data),
  updateProduct: async (id, data) => productsStore.update(id, data),
  deleteProduct: async (id) => productsStore.delete(id),

  // Orders
  getOrders: async (params = {}) => ordersStore.getAll(params),
  createOrder: async (data) => ordersStore.create(data),

  // Customers
  getCustomers: async () => customersStore.getAll(),
  createCustomer: async (data) => customersStore.add(data),
  updateCustomer: async (id, data) => customersStore.update(id, data),
  deleteCustomer: async (id) => customersStore.delete(id),

  // Employees
  getEmployees: async () => employeesStore.getAll(),
  createEmployee: async (data) => employeesStore.add(data),
  updateEmployee: async (id, data) => employeesStore.update(id, data),
  deleteEmployee: async (id) => employeesStore.delete(id),

  // Discounts
  getDiscounts: async () => discountsStore.getAll(),
  getActiveDiscounts: async () => discountsStore.getActive(),
  createDiscount: async (data) => discountsStore.add(data),
  updateDiscount: async (id, data) => discountsStore.update(id, data),
  deleteDiscount: async (id) => discountsStore.delete(id),

  // Reports & Settings
  getSummary: async () => reportsStore.getSummary(),
  getDailyReport: async (days = 7) => reportsStore.getDailyReport(days),
  getSettings: async () => settingsStore.get(),
  updateSettings: async (data) => settingsStore.update(data),

  // Raw Materials (NEW — used by inventori page)
  getRawMaterials: async () => rawMaterialsStore.getAll(),
  updateRawMaterial: async (id, data) => rawMaterialsStore.update(id, data),
  addRawMaterial: async (data) => rawMaterialsStore.add(data),
  deleteRawMaterial: async (id) => rawMaterialsStore.delete(id),
};

// ─── UTILITIES ────────────────────────────────────────────────────────────────
export function formatCurrency(amount) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(amount);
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

export const CATEGORY_EMOJI = {
  'Signature': '✨',
  'Kopi': '☕',
  'Non-Kopi': '🍵',
  'Snack': '🍿',
  'Makanan': '🍽️',
  'Tambahan': '➕',
};
