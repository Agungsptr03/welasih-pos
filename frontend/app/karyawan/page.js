'use client';
import { useEffect, useState } from 'react';
import { api, getUser } from '@/lib/api';
import { toast } from '@/components/Toast';
import { Plus, Pencil, Trash2, X, UserCog, ShieldCheck, UserRound } from 'lucide-react';

export default function KaryawanPage() {
  const [user, setUser] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});

  useEffect(() => {
    setUser(getUser());
    api.getEmployees().then(e => { setEmployees(e); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  async function save() {
    if (!form.name || !form.username) { toast('Nama dan username wajib diisi', 'error'); return; }
    if (modal === 'add' && !form.password) { toast('Password wajib untuk karyawan baru', 'error'); return; }
    try {
      if (modal === 'add') await api.createEmployee(form);
      else await api.updateEmployee(form.id, form);
      toast(modal === 'add' ? 'Karyawan ditambahkan' : 'Data diperbarui', 'success');
      setModal(null);
      setEmployees(await api.getEmployees());
    } catch (e) { toast(e.message, 'error'); }
  }

  async function del(id, name) {
    if (!confirm(`Hapus karyawan "${name}"?`)) return;
    try {
      await api.deleteEmployee(id);
      toast('Karyawan dihapus', 'success');
      setEmployees(await api.getEmployees());
    } catch (e) { toast(e.message, 'error'); }
  }

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300 }}>
      <div className="spin" style={{ width: 24, height: 24, border: '2px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%' }} />
    </div>
  );

  return (
    <div>
      <div className="filter-bar" style={{ justifyContent: 'flex-end', marginBottom: 14 }}>
        <button className="btn btn-primary btn-pill btn-sm" onClick={() => { setForm({ name: '', username: '', password: '', role: 'cashier', phone: '', email: '' }); setModal('add'); }}>
          <Plus size={15} strokeWidth={1.75} /> Tambah Karyawan
        </button>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div className="table-wrap" style={{ border: 'none', borderRadius: 0 }}>
          <table>
            <thead>
              <tr><th>Nama</th><th>Username</th><th>Role</th><th>No. HP</th><th>Email</th><th>Status</th><th>Bergabung</th><th>Aksi</th></tr>
            </thead>
            <tbody>
              {employees.map(e => (
                <tr key={e.id}>
                  <td style={{ fontWeight: 600 }}>{e.name}</td>
                  <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{e.username}</td>
                  <td>
                    <span className={`badge ${e.role === 'admin' ? 'badge-accent' : 'badge-muted'}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      {e.role === 'admin' ? <ShieldCheck size={10} strokeWidth={1.75} /> : <UserRound size={10} strokeWidth={1.75} />}
                      {e.role === 'admin' ? 'Admin' : 'Kasir'}
                    </span>
                  </td>
                  <td style={{ fontSize: 12 }}>{e.phone}</td>
                  <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{e.email}</td>
                  <td><span className={`badge ${e.status === 'active' ? 'badge-success' : 'badge-muted'}`}>{e.status === 'active' ? 'Aktif' : 'Nonaktif'}</span></td>
                  <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{e.joinDate}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn btn-secondary btn-xs" onClick={() => { setForm({ ...e, password: '' }); setModal('edit'); }}><Pencil size={12} strokeWidth={1.75} /></button>
                      <button className="btn btn-danger btn-xs" onClick={() => del(e.id, e.name)} disabled={e.id === user?.id}><Trash2 size={12} strokeWidth={1.75} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {!employees.length && <tr><td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-dim)', padding: 24 }}>Belum ada karyawan</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {modal && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">{modal === 'add' ? 'Tambah Karyawan' : 'Edit Karyawan'}</div>
              <button className="modal-close" onClick={() => setModal(null)}><X size={15} strokeWidth={1.75} /></button>
            </div>
            <div className="modal-body">
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Nama Lengkap</label>
                  <input className="form-control" value={form.name || ''} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} autoFocus />
                </div>
                <div className="form-group">
                  <label className="form-label">Username</label>
                  <input className="form-control" value={form.username || ''} onChange={e => setForm(f => ({ ...f, username: e.target.value }))} disabled={modal === 'edit'} />
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">{modal === 'add' ? 'Password' : 'Password Baru (kosong = tidak diubah)'}</label>
                  <input className="form-control" type="password" value={form.password || ''} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label className="form-label">Role</label>
                  <select className="form-control" value={form.role || 'cashier'} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
                    <option value="cashier">Kasir</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">No. HP</label>
                  <input className="form-control" value={form.phone || ''} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label className="form-label">Email</label>
                  <input className="form-control" type="email" value={form.email || ''} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
                </div>
              </div>
              {modal === 'edit' && (
                <div className="form-group">
                  <label className="form-label">Status</label>
                  <select className="form-control" value={form.status || 'active'} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                    <option value="active">Aktif</option>
                    <option value="inactive">Nonaktif</option>
                  </select>
                </div>
              )}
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

