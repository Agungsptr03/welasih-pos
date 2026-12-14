'use client';
import { useEffect, useState } from 'react';
import { api, formatCurrency, formatNumber, formatDate, getUser } from '@/lib/api';
import { toast } from '@/components/Toast';
import { Plus, Pencil, Trash2, X, Users, Star } from 'lucide-react';

export default function PelangganPage() {
  const [user, setUser] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});

  useEffect(() => {
    setUser(getUser());
    api.getCustomers().then(c => { setCustomers(c); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  const isAdmin = user?.role === 'admin';

  async function save() {
    if (!form.name) { toast('Nama wajib diisi', 'error'); return; }
    try {
      if (modal === 'add') await api.createCustomer(form);
      else await api.updateCustomer(form.id, form);
      toast(modal === 'add' ? 'Pelanggan ditambahkan' : 'Data diperbarui', 'success');
      setModal(null);
      setCustomers(await api.getCustomers());
    } catch (e) { toast(e.message, 'error'); }
  }

  async function del(id, name) {
    if (!confirm(`Hapus pelanggan "${name}"?`)) return;
    await api.deleteCustomer(id);
    toast('Pelanggan dihapus', 'success');
    setCustomers(await api.getCustomers());
  }

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300 }}>
      <div className="spin" style={{ width: 24, height: 24, border: '2px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%' }} />
    </div>
  );

  return (
    <div>
      <div className="filter-bar" style={{ justifyContent: 'flex-end', marginBottom: 14 }}>
        <button className="btn btn-primary btn-pill btn-sm" onClick={() => { setForm({ name: '', phone: '', email: '' }); setModal('add'); }}>
          <Plus size={15} strokeWidth={1.75} /> Tambah Pelanggan
        </button>
      </div>

      <div className="stats-grid" style={{ marginBottom: 16 }}>
        <div className="stat-card">
          <div className="stat-icon accent"><Users size={18} strokeWidth={1.75} /></div>
          <div className="stat-value">{customers.length}</div>
          <div className="stat-label">Total Pelanggan</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon warning"><Star size={18} strokeWidth={1.75} /></div>
          <div className="stat-value">{formatNumber(customers.reduce((s, c) => s + c.loyaltyPoints, 0))}</div>
          <div className="stat-label">Total Poin Aktif</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon success"><Users size={18} strokeWidth={1.75} /></div>
          <div className="stat-value">{formatCurrency(Math.round(customers.reduce((s, c) => s + c.totalSpent, 0) / (customers.length || 1)))}</div>
          <div className="stat-label">Rata-rata Belanja</div>
        </div>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div className="table-wrap" style={{ border: 'none', borderRadius: 0 }}>
          <table>
            <thead>
              <tr>
                <th>Nama</th><th>No. HP</th><th>Email</th>
                <th className="num">Kunjungan</th><th className="num">Total Belanja</th><th className="num">Poin</th>
                <th>Bergabung</th>{isAdmin && <th>Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {customers.map(c => (
                <tr key={c.id}>
                  <td style={{ fontWeight: 600 }}>{c.name}</td>
                  <td style={{ fontSize: 12 }}>{c.phone}</td>
                  <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{c.email}</td>
                  <td className="num">{formatNumber(c.totalVisits)}x</td>
                  <td className="num" style={{ color: 'var(--accent)' }}>{formatCurrency(c.totalSpent)}</td>
                  <td className="num">
                    <span className="badge badge-warning">
                      <Star size={10} strokeWidth={1.75} /> {formatNumber(c.loyaltyPoints)}
                    </span>
                  </td>
                  <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{c.joinDate}</td>
                  {isAdmin && (
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-secondary btn-xs" onClick={() => { setForm({ ...c }); setModal('edit'); }}><Pencil size={12} strokeWidth={1.75} /></button>
                        <button className="btn btn-danger btn-xs" onClick={() => del(c.id, c.name)}><Trash2 size={12} strokeWidth={1.75} /></button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {!customers.length && <tr><td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-dim)', padding: 24 }}>Belum ada pelanggan</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {modal && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">{modal === 'add' ? 'Tambah Pelanggan' : 'Edit Pelanggan'}</div>
              <button className="modal-close" onClick={() => setModal(null)}><X size={15} strokeWidth={1.75} /></button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Nama</label>
                <input className="form-control" value={form.name || ''} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} autoFocus />
              </div>
              <div className="form-group">
                <label className="form-label">No. HP</label>
                <input className="form-control" value={form.phone || ''} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input className="form-control" type="email" value={form.email || ''} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setModal(null)}>Batal</button>
              <button className="btn btn-primary" onClick={save}>Simpan</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

