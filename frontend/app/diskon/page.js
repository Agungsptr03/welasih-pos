'use client';
import { useState, useEffect } from 'react';
import { api, formatCurrency, formatDateShort, CATEGORY_EMOJI } from '@/lib/api';
import { toast } from '@/components/Toast';
import { Plus, Edit2, Trash2, X, Tag, Clock, CheckCircle, AlertTriangle } from 'lucide-react';

function getDiscountStatus(d) {
  const today = new Date().toISOString().split('T')[0];
  if (!d.isActive) return { label: 'Nonaktif', cls: 'badge-danger' };
  if (today < d.startDate) return { label: 'Belum Mulai', cls: 'badge-amber' };
  if (today > d.endDate) return { label: 'Kedaluwarsa', cls: 'badge-danger' };
  return { label: 'Aktif', cls: 'badge-success' };
}

function DiscountModal({ discount, products, onClose, onSave }) {
  const today = new Date().toISOString().split('T')[0];
  const [form, setForm] = useState(discount || {
    name: '', type: 'percent', value: '', productIds: [], startDate: today, endDate: today, isActive: true, memberOnly: false,
  });
  const [saving, setSaving] = useState(false);
  const [allProducts, setAllProducts] = useState(form.productIds.length === 0);

  function toggleProduct(id) {
    setForm(f => ({
      ...f,
      productIds: f.productIds.includes(id) ? f.productIds.filter(p => p !== id) : [...f.productIds, id],
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.name || !form.value || !form.startDate || !form.endDate) { toast('Isi semua field!', 'error'); return; }
    if (form.startDate > form.endDate) { toast('Tanggal mulai tidak boleh setelah tanggal selesai!', 'error'); return; }
    setSaving(true);
    const payload = { ...form, productIds: allProducts ? [] : form.productIds, value: parseFloat(form.value) };
    try {
      if (discount?.id) await api.updateDiscount(discount.id, payload);
      else await api.createDiscount(payload);
      toast(discount ? 'Diskon diperbarui!' : 'Diskon dibuat!', 'success');
      onSave();
    } catch (e) { toast(e.message, 'error'); } finally { setSaving(false); }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-lg" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">{discount ? 'Edit' : 'Tambah'} Diskon</div>
          <button className="modal-close" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">Nama Diskon *</label>
              <input className="form-control" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Contoh: Happy Hour Minuman" required />
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Tipe Diskon</label>
                <select className="form-control" value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))}>
                  <option value="percent">Persen (%)</option>
                  <option value="fixed">Nominal (Rp)</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Nilai Diskon *</label>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: 13 }}>{form.type === 'percent' ? '%' : 'Rp'}</span>
                  <input className="form-control" style={{ paddingLeft: 32 }} type="number" value={form.value}
                    onChange={e => setForm(f => ({ ...f, value: e.target.value }))}
                    min={0} max={form.type === 'percent' ? 100 : undefined} required />
                </div>
              </div>
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Tanggal Mulai *</label>
                <input className="form-control" type="date" value={form.startDate} onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))} required />
              </div>
              <div className="form-group">
                <label className="form-label">Tanggal Selesai *</label>
                <input className="form-control" type="date" value={form.endDate} onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))} min={form.startDate} required />
              </div>
            </div>

            {/* Product Selection */}
            <div className="form-group">
              <label className="form-label">Berlaku untuk Produk</label>
              <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                <button type="button" className={`btn btn-sm ${allProducts ? 'btn-primary' : 'btn-secondary'}`} onClick={() => { setAllProducts(true); setForm(f => ({ ...f, productIds: [] })); }}>Semua Produk</button>
                <button type="button" className={`btn btn-sm ${!allProducts ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setAllProducts(false)}>Pilih Produk</button>
              </div>
              {!allProducts && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8, maxHeight: 240, overflowY: 'auto', padding: 4 }}>
                  {products.map(p => (
                    <label key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', borderRadius: 8, border: `1px solid ${form.productIds.includes(p.id) ? 'var(--primary)' : 'var(--border)'}`, background: form.productIds.includes(p.id) ? 'var(--primary-light)' : 'var(--surface)', cursor: 'pointer' }}>
                      <input type="checkbox" checked={form.productIds.includes(p.id)} onChange={() => toggleProduct(p.id)} style={{ flexShrink: 0 }} />
                      <span style={{ fontSize: 16 }}>{CATEGORY_EMOJI[p.category] || '📦'}</span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{formatCurrency(p.price)}</div>
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div className="form-group">
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', padding: '10px 12px', background: form.memberOnly ? 'rgba(201,136,46,0.1)' : 'var(--surface)', borderRadius: 8, border: `1px solid ${form.memberOnly ? 'rgba(201,136,46,0.3)' : 'var(--border)'}` }}>
                <input type="checkbox" checked={form.memberOnly} onChange={e => setForm(f => ({ ...f, memberOnly: e.target.checked }))} />
                <div>
                  <div className="form-label" style={{ margin: 0 }}>👑 Khusus Member/Pelanggan saja</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>Diskon hanya tampil dan berlaku jika kasir memilih pelanggan yang terdaftar</div>
                </div>
              </label>
            </div>
            <div className="form-group">
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                <input type="checkbox" checked={form.isActive} onChange={e => setForm(f => ({ ...f, isActive: e.target.checked }))} />
                <span className="form-label" style={{ margin: 0 }}>Aktifkan diskon ini</span>
              </label>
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

export default function DiskonPage() {
  const [discounts, setDiscounts] = useState([]);
  const [products, setProducts] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editDiscount, setEditDiscount] = useState(null);

  async function load() {
    const [d, p] = await Promise.all([api.getDiscounts(), api.getProducts()]);
    setDiscounts(d); setProducts(p);
  }
  useEffect(() => { load(); }, []);

  async function handleDelete(id, name) {
    if (!confirm(`Hapus diskon "${name}"?`)) return;
    try { await api.deleteDiscount(id); toast('Diskon dihapus!', 'success'); load(); }
    catch (e) { toast(e.message, 'error'); }
  }

  async function toggleActive(d) {
    try { await api.updateDiscount(d.id, { ...d, isActive: !d.isActive }); load(); }
    catch (e) { toast(e.message, 'error'); }
  }

  const today = new Date().toISOString().split('T')[0];
  const activeCount = discounts.filter(d => d.isActive && d.startDate <= today && d.endDate >= today).length;
  const expiredCount = discounts.filter(d => d.endDate < today).length;

  return (
    <div>
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
        <div className="stat-card brown">
          <div className="stat-icon brown"><Tag size={20} /></div>
          <div className="stat-value">{discounts.length}</div>
          <div className="stat-label">Total Diskon</div>
        </div>
        <div className="stat-card amber">
          <div className="stat-icon amber"><CheckCircle size={20} /></div>
          <div className="stat-value">{activeCount}</div>
          <div className="stat-label">Diskon Aktif Sekarang</div>
        </div>
        <div className="stat-card red">
          <div className="stat-icon red"><AlertTriangle size={20} /></div>
          <div className="stat-value">{expiredCount}</div>
          <div className="stat-label">Diskon Kedaluwarsa</div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
          💡 Diskon aktif otomatis diterapkan di halaman Kasir sesuai produk dan periode yang dipilih.
        </div>
        <button id="add-discount-btn" className="btn btn-primary" onClick={() => { setEditDiscount(null); setShowModal(true); }}>
          <Plus size={16} /> Tambah Diskon
        </button>
      </div>

      <div className="card">
        <div className="card-title" style={{ marginBottom: 16 }}>Daftar Program Diskon</div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Nama Diskon</th><th>Tipe</th><th>Nilai</th><th>Berlaku Untuk</th><th>Periode</th><th>Sisa Hari</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              {discounts.map(d => {
                const status = getDiscountStatus(d);
                const remainingDays = Math.ceil((new Date(d.endDate) - new Date()) / 86400000);
                const productNames = d.productIds.length === 0
                  ? 'Semua Produk'
                  : d.productIds.map(id => products.find(p => p.id === id)?.name || `#${id}`).join(', ');
                return (
                  <tr key={d.id}>
                    <td><div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ width: 36, height: 36, borderRadius: 8, background: d.memberOnly ? 'rgba(201,136,46,0.15)' : 'var(--primary-light)', color: d.memberOnly ? 'var(--accent)' : 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Tag size={16} /></div>
                      <div><div style={{ fontWeight: 600 }}>{d.name}</div>{d.memberOnly && <div style={{ fontSize: 11, color: 'var(--accent)' }}>👑 Khusus Member</div>}</div>
                    </div></td>
                    <td><span className="badge badge-info">{d.type === 'percent' ? 'Persen' : 'Nominal'}</span></td>
                    <td><strong style={{ color: 'var(--primary)', fontSize: 16 }}>{d.type === 'percent' ? `${d.value}%` : formatCurrency(d.value)}</strong></td>
                    <td style={{ maxWidth: 200, fontSize: 12, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={productNames}>{productNames}</td>
                    <td><div style={{ fontSize: 12 }}>
                      <div>{formatDateShort(d.startDate)} →</div>
                      <div>{formatDateShort(d.endDate)}</div>
                    </div></td>
                    <td>
                      {remainingDays > 0 && d.endDate >= today
                        ? <span style={{ fontWeight: 700, color: remainingDays <= 3 ? 'var(--danger)' : 'var(--success)' }}>{remainingDays} hari</span>
                        : <span style={{ color: 'var(--text-dim)' }}>—</span>}
                    </td>
                    <td>
                      <button onClick={() => toggleActive(d)} style={{ background: 'none', border: 'none', cursor: 'pointer' }} title="Toggle aktif">
                        <span className={`badge ${status.cls}`}>{status.label}</span>
                      </button>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button className="btn btn-secondary btn-sm btn-icon" onClick={() => { setEditDiscount(d); setShowModal(true); }}><Edit2 size={14} /></button>
                        <button className="btn btn-danger btn-sm btn-icon" onClick={() => handleDelete(d.id, d.name)}><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {discounts.length === 0 && <tr><td colSpan={8} style={{ textAlign: 'center', padding: 40, color: 'var(--text-dim)' }}>Belum ada diskon dibuat</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && <DiscountModal discount={editDiscount} products={products} onClose={() => setShowModal(false)} onSave={() => { setShowModal(false); load(); }} />}
    </div>
  );
}
