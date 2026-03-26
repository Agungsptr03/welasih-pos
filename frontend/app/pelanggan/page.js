'use client';
import { useState, useEffect } from 'react';
import { api, formatCurrency, formatDateShort } from '@/lib/api';
import { toast } from '@/components/Toast';
import { Plus, Edit2, Trash2, X, Star } from 'lucide-react';

function CustomerModal({ customer, onClose, onSave }) {
  const [form, setForm] = useState(customer || { name: '', phone: '', email: '', address: '' });
  const [saving, setSaving] = useState(false);
  async function handleSubmit(e) {
    e.preventDefault(); setSaving(true);
    try {
      if (customer?.id) await api.updateCustomer(customer.id, form);
      else await api.createCustomer(form);
      toast(customer ? 'Pelanggan diperbarui!' : 'Pelanggan ditambahkan!', 'success'); onSave();
    } catch (e) { toast(e.message, 'error'); } finally { setSaving(false); }
  }
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header"><div className="modal-title">{customer ? 'Edit' : 'Tambah'} Pelanggan</div><button className="modal-close" onClick={onClose}><X size={16} /></button></div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group"><label className="form-label">Nama *</label><input className="form-control" value={form.name} onChange={e => setForm(f => ({...f, name: e.target.value}))} required /></div>
            <div className="grid-2">
              <div className="form-group"><label className="form-label">No. HP</label><input className="form-control" value={form.phone} onChange={e => setForm(f => ({...f, phone: e.target.value}))} /></div>
              <div className="form-group"><label className="form-label">Email</label><input className="form-control" type="email" value={form.email} onChange={e => setForm(f => ({...f, email: e.target.value}))} /></div>
            </div>
            <div className="form-group"><label className="form-label">Alamat</label><textarea className="form-control" value={form.address} onChange={e => setForm(f => ({...f, address: e.target.value}))} /></div>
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

export default function PelangganPage() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editCustomer, setEditCustomer] = useState(null);

  async function load() { setCustomers(await api.getCustomers()); }
  useEffect(() => { load(); }, []);

  async function handleDelete(id, name) {
    if (!confirm(`Hapus pelanggan "${name}"?`)) return;
    try { await api.deleteCustomer(id); toast('Dihapus!', 'success'); load(); }
    catch (e) { toast(e.message, 'error'); }
  }

  const filtered = customers.filter(c =>
    !search || c.name.toLowerCase().includes(search.toLowerCase()) || (c.phone||'').includes(search)
  );

  const totalRevenue = customers.reduce((s, c) => s + c.totalSpent, 0);
  const topCustomer = [...customers].sort((a, b) => b.totalSpent - a.totalSpent)[0];

  return (
    <div>
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
        <div className="stat-card cyan">
          <div className="stat-icon cyan"><span style={{ fontSize: 20 }}>👥</span></div>
          <div className="stat-value">{customers.length}</div>
          <div className="stat-label">Total Pelanggan</div>
        </div>
        <div className="stat-card green">
          <div className="stat-icon green"><span style={{ fontSize: 20 }}>💰</span></div>
          <div className="stat-value">{formatCurrency(totalRevenue)}</div>
          <div className="stat-label">Total Transaksi Pelanggan</div>
        </div>
        <div className="stat-card purple">
          <div className="stat-icon purple"><Star size={20} /></div>
          <div className="stat-value">{topCustomer?.name?.split(' ')[0] || '-'}</div>
          <div className="stat-label">Pelanggan Terbaik</div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
        <input className="form-control" style={{ flex: 1, maxWidth: 320 }} placeholder="Cari nama atau no. HP..." value={search} onChange={e => setSearch(e.target.value)} />
        <button id="add-customer-btn" className="btn btn-primary" onClick={() => { setEditCustomer(null); setShowModal(true); }} style={{ marginLeft: 'auto' }}><Plus size={16} /> Tambah Pelanggan</button>
      </div>

      <div className="card">
        <div className="card-title" style={{ marginBottom: 16 }}>Daftar Pelanggan ({filtered.length})</div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Pelanggan</th><th>Kontak</th><th>Bergabung</th><th>Total Kunjungan</th><th>Total Belanja</th><th>Poin</th><th>Aksi</th></tr></thead>
            <tbody>
              {filtered.map(c => (
                <tr key={c.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'linear-gradient(135deg, var(--primary), var(--accent))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: 'white', flexShrink: 0 }}>{c.name.charAt(0)}</div>
                      <div><div style={{ fontWeight: 600 }}>{c.name}</div><div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{c.address}</div></div>
                    </div>
                  </td>
                  <td><div style={{ fontSize: 13 }}>{c.phone}</div><div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{c.email}</div></td>
                  <td style={{ fontSize: 13 }}>{formatDateShort(c.joinDate)}</td>
                  <td><span style={{ fontWeight: 700 }}>{c.totalVisits}x</span></td>
                  <td><strong>{formatCurrency(c.totalSpent)}</strong></td>
                  <td><span className="badge badge-warning">⭐ {c.loyaltyPoints}</span></td>
                  <td>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="btn btn-secondary btn-sm btn-icon" onClick={() => { setEditCustomer(c); setShowModal(true); }}><Edit2 size={14} /></button>
                      <button className="btn btn-danger btn-sm btn-icon" onClick={() => handleDelete(c.id, c.name)}><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && <CustomerModal customer={editCustomer} onClose={() => setShowModal(false)} onSave={() => { setShowModal(false); load(); }} />}
    </div>
  );
}
