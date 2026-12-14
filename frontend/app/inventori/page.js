'use client';
import { useEffect, useState, useMemo } from 'react';
import { api, formatCurrency, formatNumber, formatDate, getUser } from '@/lib/api';
import { toast } from '@/components/Toast';
import { X, Plus, Package, AlertTriangle, CheckCircle2, History, Zap } from 'lucide-react';

const REASONS = ['Restock Supplier', 'Koreksi Opname', 'Rusak / Tumpah'];

export default function InventoriPage() {
  const [user, setUser] = useState(null);
  const [materials, setMaterials] = useState([]);
  const [mutations, setMutations] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('all');
  const [opnameModal, setOpnameModal] = useState(null);
  const [newStock, setNewStock] = useState('');
  const [reason, setReason] = useState(REASONS[0]);
  const [notes, setNotes] = useState('');
  const [historyModal, setHistoryModal] = useState(false);

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    setUser(getUser());
    Promise.all([api.getRawMaterials(), api.getStockMutations(), api.getProducts()]).then(([m, mt, p]) => {
      setMaterials(m); setMutations(mt); setProducts(p); setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    if (filterStatus === 'low')  return materials.filter(m => m.stock > 0 && m.stock < m.minStock);
    if (filterStatus === 'oos')  return materials.filter(m => m.stock <= 0);
    if (filterStatus === 'safe') return materials.filter(m => m.stock >= m.minStock);
    return materials;
  }, [materials, filterStatus]);

  function statusOf(m) {
    if (m.stock <= 0)        return { label: 'Habis',   variant: 'badge-danger' };
    if (m.stock < m.minStock) return { label: 'Menipis', variant: 'badge-warning' };
    return                          { label: 'Aman',    variant: 'badge-success' };
  }

  const bottlenecks = useMemo(() => {
    return materials.filter(m => m.stock < m.minStock).map(m => {
      const MILK_BASE = new Set(['rm-003', 'rm-004', 'rm-005']);
      const dependent = products.filter(p => {
        const recipes = p.variants ? p.variants.map(v => v.recipe || []) : [p.recipe || []];
        if (m.id === 'rm-044') return recipes.some(r => (r || []).some(ri => ri.rawMaterialId === m.id || MILK_BASE.has(ri.rawMaterialId)));
        return recipes.some(r => (r || []).some(ri => ri.rawMaterialId === m.id));
      });
      return { ...m, dependent };
    }).sort((a, b) => b.dependent.length - a.dependent.length);
  }, [materials, products]);

  async function doOpname() {
    if (newStock === '' || isNaN(Number(newStock))) { toast('Stok tidak valid', 'error'); return; }
    const val = parseFloat(newStock);
    if (val < 0) { toast('Stok tidak boleh negatif', 'error'); return; }
    const before = opnameModal.stock;
    const delta = val - before;
    try {
      await api.updateRawMaterial(opnameModal.id, { stock: val, reason, notes });
      await api.addStockMutation({ rawMaterialId: opnameModal.id, rawMaterialName: opnameModal.name, before, after: val, delta, reason, notes, actor: user?.username || 'admin' });
      toast(`Stok ${opnameModal.name} diperbarui`, 'success');
      const [m, mt] = await Promise.all([api.getRawMaterials(), api.getStockMutations()]);
      setMaterials(m); setMutations(mt);
      setOpnameModal(null); setNewStock(''); setNotes('');
    } catch (e) { toast(e.message, 'error'); }
  }

  async function quickRestock(mat) {
    if (!isAdmin) return;
    const val = mat.minStock * 3;
    const before = mat.stock;
    const delta = val - before;
    await api.updateRawMaterial(mat.id, { stock: val, reason: 'Restock Supplier', notes: 'Quick restock dari dashboard' });
    await api.addStockMutation({ rawMaterialId: mat.id, rawMaterialName: mat.name, before, after: val, delta, reason: 'Restock Supplier', notes: 'Quick restock', actor: user?.username || 'admin' });
    toast(`${mat.name} direstock ke ${formatNumber(val)} ${mat.unit}`, 'success');
    const [m, mt] = await Promise.all([api.getRawMaterials(), api.getStockMutations()]);
    setMaterials(m); setMutations(mt);
  }

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300 }}>
      <div className="spin" style={{ width: 24, height: 24, border: '2px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%' }} />
    </div>
  );

  const oos = materials.filter(m => m.stock <= 0).length;
  const low = materials.filter(m => m.stock > 0 && m.stock < m.minStock).length;

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', marginBottom: 16 }}>
        <button className="btn btn-secondary btn-pill btn-sm" onClick={() => setHistoryModal(true)}>
          <History size={14} strokeWidth={1.75} /> Riwayat Mutasi
        </button>
      </div>

      <div className="stats-grid" style={{ marginBottom: 16 }}>
        {[
          { icon: Package,       variant: 'accent',   value: materials.length,  label: 'Total Bahan Baku' },
          { icon: AlertTriangle, variant: 'warning',  value: low,               label: 'Stok Menipis', color: 'var(--warning)' },
          { icon: AlertTriangle, variant: 'danger',   value: oos,               label: 'Stok Habis',   color: 'var(--danger)' },
        ].map(s => (
          <div key={s.label} className="stat-card">
            <div className={`stat-icon ${s.variant}`}><s.icon size={18} strokeWidth={1.75} /></div>
            <div className="stat-value" style={{ color: s.color }}>{s.value}</div>
            <div className="stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      {bottlenecks.length > 0 && (
        <div className="card bottleneck-card" style={{ marginBottom: 16 }}>
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <AlertTriangle size={16} strokeWidth={1.75} color="var(--danger)" />
              <div className="card-title">BOM Bottleneck Inspector</div>
              <span className="badge badge-danger">{bottlenecks.length} bahan menipis</span>
            </div>
          </div>
          <div className="bottleneck-list">
            {bottlenecks.map(b => (
              <div key={b.id} className="bottleneck-item">
                <div className="bottleneck-head">
                  <div>
                    <strong style={{ fontSize: 13 }}>{b.name}</strong>
                    <span className="badge badge-warning" style={{ marginLeft: 8 }}>{b.stock} / {b.minStock} {b.unit}</span>
                  </div>
                  {isAdmin && (
                    <button className="btn btn-secondary btn-xs" onClick={() => quickRestock(b)}>
                      <Zap size={11} strokeWidth={1.75} /> Quick Restock
                    </button>
                  )}
                </div>
                {b.dependent.length > 0 && (
                  <div style={{ marginTop: 4, display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {b.dependent.map(p => (
                      <span key={p.id} className="ops-chip">{p.name}</span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="filter-bar">
        {[['all','Semua'],['safe','Stok Aman'],['low','Stok Menipis'],['oos','Stok Habis']].map(([v,l]) => (
          <button key={v} className={`btn btn-sm ${filterStatus === v ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setFilterStatus(v)}>{l}</button>
        ))}
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div className="table-wrap" style={{ border: 'none', borderRadius: 0 }}>
          <table>
            <thead>
              <tr>
                <th>Bahan Baku</th><th>Kategori</th><th className="num">Stok</th>
                <th className="num">Min Stok</th><th className="num">Harga / Unit</th>
                <th>Status</th>{isAdmin && <th>Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map(m => {
                const st = statusOf(m);
                return (
                  <tr key={m.id}>
                    <td style={{ fontWeight: 600 }}>{m.name}</td>
                    <td><span className="badge badge-muted">{m.category}</span></td>
                    <td className="num" style={{ fontWeight: 700, color: m.stock <= 0 ? 'var(--danger)' : m.stock < m.minStock ? 'var(--warning)' : 'var(--success)' }}>
                      {formatNumber(m.stock)} {m.unit}
                    </td>
                    <td className="num" style={{ color: 'var(--text-muted)' }}>{formatNumber(m.minStock)} {m.unit}</td>
                    <td className="num">Rp {m.costPerUnit.toLocaleString('id-ID')} /{m.unit}</td>
                    <td><span className={`badge ${st.variant}`}>{st.label}</span></td>
                    {isAdmin && (
                      <td style={{ display: 'flex', gap: 4 }}>
                        <button className="btn btn-secondary btn-xs" onClick={() => { setOpnameModal(m); setNewStock(String(m.stock)); setReason(REASONS[0]); setNotes(''); }}>
                          <Plus size={12} strokeWidth={1.75} /> Opname
                        </button>
                        {m.stock < m.minStock && (
                          <button className="btn btn-xs" style={{ background: 'var(--warning-bg)', color: 'var(--warning)', border: '1px solid var(--border)' }} onClick={() => quickRestock(m)}>
                            <Zap size={11} strokeWidth={1.75} />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
              {!filtered.length && <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-dim)', padding: 24 }}>Tidak ada data</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {opnameModal && isAdmin && (
        <div className="modal-overlay" onClick={() => setOpnameModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <div className="modal-title">Stock Opname</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{opnameModal.name}</div>
              </div>
              <button className="modal-close" onClick={() => setOpnameModal(null)}><X size={15} strokeWidth={1.75} /></button>
            </div>
            <div className="modal-body">
              <div style={{ background: 'var(--surface-subtle)', borderRadius: 'var(--radius-sm)', padding: 12, marginBottom: 16, fontSize: 13, display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Stok saat ini</span>
                <span className="tabular" style={{ fontWeight: 600 }}>{formatNumber(opnameModal.stock)} {opnameModal.unit}</span>
              </div>
              <div className="form-group">
                <label className="form-label">Stok Baru ({opnameModal.unit})</label>
                <input className="form-control" type="number" min="0" step="0.1" value={newStock}
                  onChange={e => setNewStock(e.target.value)}
                  style={{ fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums', textAlign: 'right', fontSize: 16, fontWeight: 600 }} autoFocus />
                {newStock !== '' && !isNaN(Number(newStock)) && (
                  <div style={{ fontSize: 12, marginTop: 4, color: (Number(newStock) - opnameModal.stock) >= 0 ? 'var(--success)' : 'var(--warning)' }}>
                    Perubahan: {Number(newStock) - opnameModal.stock >= 0 ? '+' : ''}{(Number(newStock) - opnameModal.stock).toFixed(1)} {opnameModal.unit}
                  </div>
                )}
              </div>
              <div className="form-group">
                <label className="form-label">Alasan</label>
                <select className="form-control" value={reason} onChange={e => setReason(e.target.value)}>
                  {REASONS.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Catatan (opsional)</label>
                <textarea className="form-control" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Contoh: Restock dari Supplier A..." />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setOpnameModal(null)}>Batal</button>
              <button className="btn btn-primary" onClick={doOpname}>
                <CheckCircle2 size={14} strokeWidth={1.75} /> Simpan
              </button>
            </div>
          </div>
        </div>
      )}

      {historyModal && (
        <div className="modal-overlay" onClick={() => setHistoryModal(false)}>
          <div className="modal modal-lg" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">Riwayat Mutasi Stok</div>
              <button className="modal-close" onClick={() => setHistoryModal(false)}><X size={15} strokeWidth={1.75} /></button>
            </div>
            <div className="modal-body" style={{ padding: 0, maxHeight: '70vh', overflowY: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead><tr>
                  {['Waktu','Bahan Baku','Sebelum','Delta','Sesudah','Alasan','Oleh'].map(h => (
                    <th key={h} style={{ padding: '10px 14px', background: 'var(--surface-subtle)', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.4px', color: 'var(--text-muted)', fontWeight: 600, textAlign: h === 'Sebelum' || h === 'Delta' || h === 'Sesudah' ? 'right' : 'left' }}>{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {mutations.map(m => (
                    <tr key={m.id} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '10px 14px', fontSize: 12, color: 'var(--text-muted)' }}>{formatDate(m.createdAt)}</td>
                      <td style={{ padding: '10px 14px', fontWeight: 600 }}>{m.rawMaterialName}</td>
                      <td style={{ padding: '10px 14px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums' }}>{formatNumber(m.before)}</td>
                      <td style={{ padding: '10px 14px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums', fontWeight: 700, color: m.delta >= 0 ? 'var(--success)' : 'var(--warning)' }}>
                        {m.delta >= 0 ? '+' : ''}{formatNumber(m.delta)}
                      </td>
                      <td style={{ padding: '10px 14px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums' }}>{formatNumber(m.after)}</td>
                      <td style={{ padding: '10px 14px' }}><span className="badge badge-muted">{m.reason}</span></td>
                      <td style={{ padding: '10px 14px', fontSize: 12 }}>{m.actor}</td>
                    </tr>
                  ))}
                  {!mutations.length && <tr><td colSpan={7} style={{ textAlign: 'center', padding: 24, color: 'var(--text-dim)' }}>Belum ada riwayat</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

