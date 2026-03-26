'use client';
import { useState, useEffect } from 'react';
import { api, getUser } from '@/lib/api';
import { toast } from '@/components/Toast';
import { AlertTriangle, TrendingDown, Package, X, Plus, Edit2, Trash2, Search, FlaskConical } from 'lucide-react';

/* ── Stock Update Modal ─────────────────────────────────────────────── */
function StockUpdateModal({ material, onClose, onSave }) {
  const [qty, setQty] = useState('');
  const [action, setAction] = useState('add');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!qty || isNaN(qty) || Number(qty) <= 0) { toast('Masukkan jumlah valid!', 'error'); return; }
    setSaving(true);
    const delta = parseInt(qty);
    const newStock = action === 'add'
      ? material.stock + delta
      : Math.max(0, material.stock - delta);
    try {
      await api.updateRawMaterial(material.id, { ...material, stock: newStock });
      toast('Stok bahan baku diperbarui!', 'success');
      onSave();
    } catch (e) { toast(e.message, 'error'); }
    finally { setSaving(false); }
  }

  const preview = qty && !isNaN(qty)
    ? (action === 'add' ? material.stock + parseInt(qty) : Math.max(0, material.stock - parseInt(qty)))
    : material.stock;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 420 }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">Update Stok — {material.name}</div>
          <button className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div style={{ background: 'var(--surface)', borderRadius: 8, padding: 16, marginBottom: 20, textAlign: 'center' }}>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Stok Saat Ini</div>
              <div style={{ fontSize: 40, fontWeight: 800, color: 'var(--primary)' }}>{material.stock}</div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{material.unit}</div>
            </div>
            <div className="form-group">
              <label className="form-label">Tindakan</label>
              <div style={{ display: 'flex', gap: 8 }}>
                {[['add', '+ Tambah Stok'], ['reduce', '- Kurangi Stok']].map(([v, l]) => (
                  <button key={v} type="button" className={`btn ${action === v ? 'btn-primary' : 'btn-secondary'}`} style={{ flex: 1 }} onClick={() => setAction(v)}>{l}</button>
                ))}
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Jumlah ({material.unit})</label>
              <input className="form-control" type="number" value={qty} onChange={e => setQty(e.target.value)} min={1} placeholder="Masukkan jumlah" required />
            </div>
            {qty && (
              <div style={{ background: 'var(--primary-light)', border: '1px solid var(--primary)', borderRadius: 8, padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Stok Setelah:</span>
                <strong style={{ color: 'var(--primary)', fontSize: 18 }}>{preview} {material.unit}</strong>
              </div>
            )}
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Batal</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Add / Edit Material Modal ──────────────────────────────────────── */
function MaterialModal({ material, onClose, onSave }) {
  const [form, setForm] = useState(material || {
    name: '', unit: 'gram', stock: 0, minStock: 100, category: 'Lainnya', costPerUnit: 0,
  });
  const [saving, setSaving] = useState(false);
  const UNITS = ['gram', 'ml', 'pcs', 'liter', 'kg'];
  const CATS = ['Kopi', 'Susu', 'Sirup', 'Bubuk', 'Teh', 'Minuman', 'Garnish', 'Saus', 'Buah', 'Makanan', 'Bumbu', 'Lainnya'];

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.name) { toast('Nama bahan harus diisi!', 'error'); return; }
    setSaving(true);
    try {
      if (material?.id) await api.updateRawMaterial(material.id, { ...form, stock: Number(form.stock), minStock: Number(form.minStock), costPerUnit: Number(form.costPerUnit) });
      else await api.addRawMaterial({ ...form, stock: Number(form.stock), minStock: Number(form.minStock), costPerUnit: Number(form.costPerUnit) });
      toast(material ? 'Bahan baku diperbarui!' : 'Bahan baku ditambahkan!', 'success');
      onSave();
    } catch (e) { toast(e.message, 'error'); }
    finally { setSaving(false); }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">{material ? 'Edit' : 'Tambah'} Bahan Baku</div>
          <button className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Nama Bahan *</label>
                <input className="form-control" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
              </div>
              <div className="form-group">
                <label className="form-label">Kategori</label>
                <select className="form-control" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                  {CATS.map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Satuan</label>
                <select className="form-control" value={form.unit} onChange={e => setForm(f => ({ ...f, unit: e.target.value }))}>
                  {UNITS.map(u => <option key={u}>{u}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Stok Awal</label>
                <input className="form-control" type="number" value={form.stock} onChange={e => setForm(f => ({ ...f, stock: e.target.value }))} min={0} />
              </div>
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Stok Minimum (alert)</label>
                <input className="form-control" type="number" value={form.minStock} onChange={e => setForm(f => ({ ...f, minStock: e.target.value }))} min={0} />
              </div>
              <div className="form-group">
                <label className="form-label">Harga / satuan (Rp)</label>
                <input className="form-control" type="number" value={form.costPerUnit} onChange={e => setForm(f => ({ ...f, costPerUnit: e.target.value }))} min={0} step="0.01" />
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Batal</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Main Page ──────────────────────────────────────────────────────── */
export default function InventoriPage() {
  const [materials, setMaterials] = useState([]);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedMaterial, setSelectedMaterial] = useState(null);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterCategory, setFilterCategory] = useState('Semua');

  // RBAC: get current user role
  const currentUser = getUser();
  const isCashier = currentUser?.role === 'cashier';

  async function load() {
    const data = await api.getRawMaterials();
    setMaterials(data);
  }
  useEffect(() => { load(); }, []);

  async function handleDelete(id, name) {
    if (isCashier) return; // extra guard
    if (!confirm(`Hapus bahan baku "${name}"?`)) return;
    try { await api.deleteRawMaterial(id); toast('Bahan baku dihapus!', 'success'); load(); }
    catch (e) { toast(e.message, 'error'); }
  }

  const categories = ['Semua', ...new Set(materials.map(m => m.category))];

  const filtered = materials.filter(m => {
    if (search && !m.name.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterCategory !== 'Semua' && m.category !== filterCategory) return false;
    if (filterStatus === 'low') return m.stock > 0 && m.stock < m.minStock;
    if (filterStatus === 'out') return m.stock <= 0;
    if (filterStatus === 'ok') return m.stock >= m.minStock;
    return true;
  });

  const lowStock = materials.filter(m => m.stock > 0 && m.stock < m.minStock).length;
  const outOfStock = materials.filter(m => m.stock <= 0).length;
  const totalMaterials = materials.length;

  function getStockStatus(m) {
    if (m.stock <= 0) return { color: 'var(--danger)', badge: 'badge-danger', label: '⚠️ Habis' };
    if (m.stock < m.minStock) return { color: 'var(--warning)', badge: 'badge-warning', label: '↓ Menipis' };
    return { color: 'var(--success)', badge: 'badge-success', label: '✓ Normal' };
  }

  return (
    <div>
      {/* Cashier notice banner */}
      {isCashier && (
        <div style={{ marginBottom: 16, padding: '10px 16px', background: 'rgba(201,136,46,0.10)', border: '1px solid rgba(201,136,46,0.3)', borderRadius: 10, fontSize: 13, color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: 10 }}>
          🔒 <span>Mode Kasir: Anda hanya dapat <strong>melihat stok</strong> dan <strong>update stok bahan baku</strong>. Penambahan / pengeditan / penghapusan bahan baku hanya bisa dilakukan oleh Admin.</span>
        </div>
      )}

      {/* Stats */}
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
        <div className="stat-card cyan">
          <div className="stat-icon cyan"><Package size={20} /></div>
          <div className="stat-value">{totalMaterials}</div>
          <div className="stat-label">Total Bahan Baku</div>
        </div>
        <div className="stat-card orange">
          <div className="stat-icon orange"><TrendingDown size={20} /></div>
          <div className="stat-value">{lowStock}</div>
          <div className="stat-label">Stok Menipis</div>
        </div>
        <div className="stat-card purple">
          <div className="stat-icon" style={{ background: 'rgba(239,68,68,0.15)', color: 'var(--danger)' }}><AlertTriangle size={20} /></div>
          <div className="stat-value">{outOfStock}</div>
          <div className="stat-label">Stok Habis</div>
        </div>
      </div>

      {/* Filters + Actions */}
      <div className="filters-bar" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div className="search-wrap" style={{ flex: 1, minWidth: 200 }}>
          <Search size={16} className="search-icon" />
          <input className="form-control" style={{ paddingLeft: 40 }} placeholder="Cari bahan baku..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <div className="filter-tabs">
          {[['all','Semua'],['ok','Normal'],['low','Menipis'],['out','Habis']].map(([v,l]) => (
            <button key={v} className={`filter-tab${filterStatus === v ? ' active' : ''}`} onClick={() => setFilterStatus(v)}>{l}</button>
          ))}
        </div>
        <div className="filter-tabs">
          {categories.map(c => (
            <button key={c} className={`filter-tab${filterCategory === c ? ' active' : ''}`} onClick={() => setFilterCategory(c)}>{c}</button>
          ))}
        </div>
        {/* HIDDEN for cashier */}
        {!isCashier && (
          <button className="btn btn-primary" onClick={() => { setSelectedMaterial(null); setShowEditModal(true); }}>
            <Plus size={16} /> Tambah Bahan
          </button>
        )}
      </div>

      {/* BOM Info Banner */}
      <div style={{ marginBottom: 16, padding: '10px 16px', background: 'rgba(6,182,212,0.08)', border: '1px solid rgba(6,182,212,0.2)', borderRadius: 10, fontSize: 13, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 10 }}>
        <FlaskConical size={16} style={{ color: 'var(--primary)', flexShrink: 0 }} />
        <span>Stok bahan baku ini digunakan oleh sistem <strong>Bill of Materials (BOM)</strong>. Saat transaksi berhasil di kasir, stok bahan baku otomatis terpotong sesuai resep produk.</span>
      </div>

      {/* Table */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div className="card-title">Daftar Bahan Baku <span style={{ color: 'var(--text-muted)', fontWeight: 400, fontSize: 14 }}>({filtered.length} bahan)</span></div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Bahan Baku</th>
                <th>Kategori</th>
                <th>Satuan</th>
                <th>Stok</th>
                <th>Min. Stok</th>
                <th>Level</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0
                ? <tr><td colSpan={8} style={{ textAlign: 'center', padding: 40, color: 'var(--text-dim)' }}>Tidak ada bahan baku ditemukan</td></tr>
                : filtered.map(m => {
                  const st = getStockStatus(m);
                  const pct = m.minStock > 0 ? Math.min(100, (m.stock / (m.minStock * 3)) * 100) : Math.min(100, (m.stock / 1000) * 100);
                  return (
                    <tr key={m.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={{ width: 34, height: 34, borderRadius: 8, background: 'var(--primary-light)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0 }}>🧪</div>
                          <div><div style={{ fontWeight: 600 }}>{m.name}</div><div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{m.id}</div></div>
                        </div>
                      </td>
                      <td><span className="badge badge-info">{m.category}</span></td>
                      <td><span style={{ fontFamily: 'monospace', fontSize: 13 }}>{m.unit}</span></td>
                      <td><span style={{ fontSize: 18, fontWeight: 700, color: st.color }}>{m.stock}</span></td>
                      <td><span style={{ color: 'var(--text-muted)', fontSize: 13 }}>{m.minStock}</span></td>
                      <td>
                        <div style={{ width: 100 }}>
                          <div className="stock-bar">
                            <div className="stock-bar-fill" style={{ width: `${pct}%`, background: st.color }} />
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 4 }}>{pct.toFixed(0)}%</div>
                        </div>
                      </td>
                      <td><span className={`badge ${st.badge}`}>{st.label}</span></td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {/* Update Stok — always visible */}
                          <button className="btn btn-primary btn-sm" onClick={() => { setSelectedMaterial(m); setShowUpdateModal(true); }}>Update Stok</button>
                          {/* Edit & Delete — HIDDEN for cashier */}
                          {!isCashier && (
                            <>
                              <button className="btn btn-secondary btn-sm btn-icon" onClick={() => { setSelectedMaterial(m); setShowEditModal(true); }} title="Edit"><Edit2 size={13} /></button>
                              <button className="btn btn-danger btn-sm btn-icon" onClick={() => handleDelete(m.id, m.name)} title="Hapus"><Trash2 size={13} /></button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>

      {showUpdateModal && selectedMaterial && (
        <StockUpdateModal material={selectedMaterial} onClose={() => setShowUpdateModal(false)} onSave={() => { setShowUpdateModal(false); load(); }} />
      )}
      {showEditModal && !isCashier && (
        <MaterialModal material={selectedMaterial} onClose={() => setShowEditModal(false)} onSave={() => { setShowEditModal(false); load(); }} />
      )}
    </div>
  );
}
