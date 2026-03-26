'use client';
import { useState, useEffect } from 'react';
import { api, formatDateShort } from '@/lib/api';
import { toast } from '@/components/Toast';
import { Plus, Edit2, Trash2, X } from 'lucide-react';

const ROLES = ['admin', 'cashier'];
const ROLE_LABEL = { admin: 'Admin / Owner', cashier: 'Kasir' };
const ROLE_BADGE = { admin: 'badge-primary', cashier: 'badge-amber' };

function EmployeeModal({ employee, onClose, onSave }) {
  const [form, setForm] = useState(employee || { name: '', username: '', role: 'cashier', phone: '', email: '' });
  const [saving, setSaving] = useState(false);
  async function handleSubmit(e) {
    e.preventDefault(); setSaving(true);
    try {
      if (employee?.id) await api.updateEmployee(employee.id, form);
      else await api.createEmployee(form);
      toast(employee ? 'Karyawan diperbarui!' : 'Karyawan ditambahkan!', 'success'); onSave();
    } catch (e) { toast(e.message, 'error'); } finally { setSaving(false); }
  }
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header"><div className="modal-title">{employee ? 'Edit' : 'Tambah'} Karyawan</div><button className="modal-close" onClick={onClose}><X size={16} /></button></div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="grid-2">
              <div className="form-group"><label className="form-label">Nama Lengkap *</label><input className="form-control" value={form.name} onChange={e => setForm(f => ({...f, name: e.target.value}))} required /></div>
              <div className="form-group"><label className="form-label">Username *</label><input className="form-control" value={form.username} onChange={e => setForm(f => ({...f, username: e.target.value}))} required disabled={!!employee} /></div>
            </div>
            <div className="form-group">
              <label className="form-label">Jabatan</label>
              <select className="form-control" value={form.role} onChange={e => setForm(f => ({...f, role: e.target.value}))}>
                {ROLES.map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
              </select>
            </div>
            <div className="grid-2">
              <div className="form-group"><label className="form-label">No. HP</label><input className="form-control" value={form.phone} onChange={e => setForm(f => ({...f, phone: e.target.value}))} /></div>
              <div className="form-group"><label className="form-label">Email</label><input className="form-control" type="email" value={form.email} onChange={e => setForm(f => ({...f, email: e.target.value}))} /></div>
            </div>
            {!employee && (
              <div style={{ background: 'var(--primary-light)', border: '1px solid var(--primary)', borderRadius: 8, padding: 12, fontSize: 13, color: 'var(--text-muted)' }}>
                💡 Password default: <strong style={{ color: 'var(--text)' }}>password123</strong> — minta karyawan ganti setelah login pertama.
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

export default function KaryawanPage() {
  const [employees, setEmployees] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editEmployee, setEditEmployee] = useState(null);

  async function load() { setEmployees(await api.getEmployees()); }
  useEffect(() => { load(); }, []);

  async function handleDelete(id, name) {
    if (!confirm(`Hapus karyawan "${name}"?`)) return;
    try { await api.deleteEmployee(id); toast('Karyawan dihapus!', 'success'); load(); }
    catch (e) { toast(e.message, 'error'); }
  }

  return (
    <div>
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
        <div className="stat-card brown"><div className="stat-icon brown"><span style={{ fontSize: 22 }}>👥</span></div><div className="stat-value">{employees.length}</div><div className="stat-label">Total Karyawan</div></div>
        <div className="stat-card amber"><div className="stat-icon amber"><span style={{ fontSize: 22 }}>✅</span></div><div className="stat-value">{employees.filter(e => e.status === 'active').length}</div><div className="stat-label">Aktif</div></div>
        <div className="stat-card green"><div className="stat-icon green"><span style={{ fontSize: 22 }}>🛒</span></div><div className="stat-value">{employees.filter(e => e.role === 'cashier').length}</div><div className="stat-label">Kasir</div></div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 20 }}>
        <button id="add-employee-btn" className="btn btn-primary" onClick={() => { setEditEmployee(null); setShowModal(true); }}><Plus size={16} /> Tambah Karyawan</button>
      </div>

      <div className="card">
        <div className="card-title" style={{ marginBottom: 16 }}>Tim Welasih</div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Karyawan</th><th>Username</th><th>Jabatan</th><th>Kontak</th><th>Bergabung</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              {employees.map(e => (
                <tr key={e.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div style={{ width: 36, height: 36, borderRadius: '50%', background: e.role === 'admin' ? 'linear-gradient(135deg, #A0522D, #6B3A2A)' : 'linear-gradient(135deg, #C9882E, #A07820)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: 'white', flexShrink: 0 }}>{e.name.charAt(0)}</div>
                      <div><div style={{ fontWeight: 600 }}>{e.name}</div><div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{e.email}</div></div>
                    </div>
                  </td>
                  <td><span style={{ fontFamily: 'monospace', color: 'var(--primary)' }}>@{e.username}</span></td>
                  <td><span className={`badge ${ROLE_BADGE[e.role]}`}>{ROLE_LABEL[e.role] || e.role}</span></td>
                  <td style={{ fontSize: 13 }}>{e.phone}</td>
                  <td style={{ fontSize: 13 }}>{formatDateShort(e.joinDate)}</td>
                  <td><span className={`badge ${e.status === 'active' ? 'badge-success' : 'badge-danger'}`}>{e.status === 'active' ? 'Aktif' : 'Nonaktif'}</span></td>
                  <td>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="btn btn-secondary btn-sm btn-icon" onClick={() => { setEditEmployee(e); setShowModal(true); }}><Edit2 size={14} /></button>
                      <button className="btn btn-danger btn-sm btn-icon" onClick={() => handleDelete(e.id, e.name)}><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && <EmployeeModal employee={editEmployee} onClose={() => setShowModal(false)} onSave={() => { setShowModal(false); load(); }} />}
    </div>
  );
}
