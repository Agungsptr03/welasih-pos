'use client';
import { useEffect, useState } from 'react';
import { api, formatCurrency } from '@/lib/api';
import { toast } from '@/components/Toast';
import { Plus, Pencil, Trash2, X, Tag, Percent, UserRound } from 'lucide-react';

export default function DiskonPage() {
  const [discounts, setDiscounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});

  useEffect(() => {
    api.getDiscounts().then(d => { setDiscounts(d); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  async function save() {
    if (!form.name || !form.value) { toast('Nama dan nilai wajib diisi', 'error'); return; }
    try {
      const cleanCode = form.code ? String(form.code).trim().toUpperCase().replace(/\s+/g, '') : '';
      const payload = {
        code: cleanCode,
        name: form.name.trim(),
        type: form.type || 'percent',
        value: parseFloat(form.value),
        memberOnly: !!form.memberOnly,
        minPurchase: parseFloat(form.minPurchase) || 0,
        productIds: [],
        startDate: form.startDate || new Date().toISOString().split('T')[0],
        endDate: form.endDate || new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
      };
      if (modal === 'add') await api.createDiscount(payload);
      else await api.updateDiscount(form.id, { ...payload, isActive: form.isActive !== false });
      toast(modal === 'add' ? 'Diskon ditambahkan' : 'Diskon diperbarui', 'success');
      setModal(null);
      setDiscounts(await api.getDiscounts());
    } catch (e) { toast(e.message, 'error'); }
  }

  async function del(id, name) {
    if (!confirm(`Hapus diskon "${name}"?`)) return;
    await api.deleteDiscount(id);
    toast('Diskon dihapus', 'success');
    setDiscounts(await api.getDiscounts());
  }

  async function toggleActive(d) {
    await api.updateDiscount(d.id, { isActive: !d.isActive });
    setDiscounts(await api.getDiscounts());
  }

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300 }}>
      <div className="spin" style={{ width: 24, height: 24, border: '2px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%' }} />
    </div>
  );

  const today = new Date().toISOString().split('T')[0];

  return (
    <div>
      <div className="filter-bar" style={{ justifyContent: 'flex-end', marginBottom: 14 }}>
        <button className="btn btn-primary btn-pill btn-sm" onClick={() => {
          setForm({
            code: '', name: '', type: 'percent', value: '', memberOnly: false, minPurchase: 0,
            startDate: today, endDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
          });
          setModal('add');
        }}>
          <Plus size={15} strokeWidth={1.75} /> Tambah Diskon
        </button>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div className="table-wrap" style={{ border: 'none', borderRadius: 0 }}>
          <table>
            <thead>
              <tr><th>Nama & Kode</th><th>Tipe</th><th className="num">Nilai</th><th>Member Only</th><th className="num">Min. Belanja</th><th>Periode</th><th>Status</th><th>Aksi</th></tr>
            </thead>
            <tbody>
              {discounts.map(d => {
                const active = d.isActive && d.startDate <= today && d.endDate >= today;
                return (
                  <tr key={d.id}>
                    <td style={{ fontWeight: 600 }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <Tag size={13} strokeWidth={1.75} color="var(--accent)" />
                        <span>{d.name}</span>
                        {d.code && <span className="badge badge-accent">{d.code}</span>}
                      </span>
                    </td>
                    <td><span className="badge badge-muted">{d.type === 'percent' ? 'Persen' : 'Nominal'}</span></td>
                    <td className="num" style={{ fontWeight: 700 }}>
                      {d.type === 'percent' ? <span className="badge badge-accent"><Percent size={10} strokeWidth={1.75} /> {d.value}%</span> : formatCurrency(d.value)}
                    </td>
                    <td>
                      {d.memberOnly
                        ? <span className="badge badge-warning"><UserRound size={10} strokeWidth={1.75} /> Member</span>
                        : <span className="badge badge-muted">Umum</span>}
                    </td>
                    <td className="num">{formatCurrency(d.minPurchase || 0)}</td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{d.startDate} s/d {d.endDate}</td>
                    <td><span className={`badge ${active ? 'badge-success' : 'badge-muted'}`}>{active ? 'Aktif' : 'Nonaktif'}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-secondary btn-xs" onClick={() => { setForm({ ...d, code: d.code || '' }); setModal('edit'); }} title="Edit Diskon">
                          <Pencil size={12} strokeWidth={1.75} />
                        </button>
                        <button className="btn btn-secondary btn-xs" onClick={() => toggleActive(d)}>{d.isActive ? 'Matikan' : 'Aktifkan'}</button>
                        <button className="btn btn-danger btn-xs" onClick={() => del(d.id, d.name)}><Trash2 size={12} strokeWidth={1.75} /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!discounts.length && <tr><td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-dim)', padding: 24 }}>Belum ada diskon</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {modal && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">{modal === 'add' ? 'Tambah Diskon' : 'Edit Diskon'}</div>
              <button className="modal-close" onClick={() => setModal(null)}><X size={15} strokeWidth={1.75} /></button>
            </div>
            <div className="modal-body">
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Nama Diskon *</label>
                  <input className="form-control" value={form.name || ''} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Contoh: Potongan Ngopi Sore" autoFocus />
                </div>
                <div className="form-group">
                  <label className="form-label">Kode Promo (Opsional)</label>
                  <input className="form-control" value={form.code || ''} onChange={e => setForm(f => ({ ...f, code: e.target.value.toUpperCase() }))} placeholder="Contoh: SORE5K" />
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Tipe</label>
                  <select className="form-control" value={form.type || 'percent'} onChange={e => setForm(f => ({ ...f, type: e.target.value }))}>
                    <option value="percent">Persen (%)</option>
                    <option value="fixed">Nominal per Transaksi (Rp)</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Nilai *</label>
                  <input className="form-control" type="number" value={form.value || ''} onChange={e => setForm(f => ({ ...f, value: e.target.value }))} />
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Mulai</label>
                  <input className="form-control" type="date" value={form.startDate || ''} onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label className="form-label">Berakhir</label>
                  <input className="form-control" type="date" value={form.endDate || ''} onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))} />
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Min. Belanja (Rp)</label>
                  <input className="form-control" type="number" value={form.minPurchase ?? 0} onChange={e => setForm(f => ({ ...f, minPurchase: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label className="form-label">Member Only</label>
                  <select className="form-control" value={form.memberOnly ? 'yes' : 'no'} onChange={e => setForm(f => ({ ...f, memberOnly: e.target.value === 'yes' }))}>
                    <option value="no">Tidak</option>
                    <option value="yes">Ya</option>
                  </select>
                </div>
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