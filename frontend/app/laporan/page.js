'use client';
import { useEffect, useState, useMemo } from 'react';
import { api, formatCurrency, formatNumber, formatDate, getUser } from '@/lib/api';
import { toast } from '@/components/Toast';
import { Download, Printer, Ban, X, TrendingUp, TrendingDown, BarChart2, Search, Eye } from 'lucide-react';

function downloadCsv(rows, filename) {
  const header = ['Order ID', 'Waktu', 'Kasir', 'Pelanggan', 'Tipe', 'Metode Bayar', 'Subtotal', 'Diskon', 'Total Bersih', 'HPP', 'Laba Kotor', 'Status'];
  const lines = [header.join(',')];
  rows.forEach(o => {
    const laba = o.total - (o.totalHpp || 0);
    lines.push([
      o.id,
      new Date(o.createdAt).toLocaleString('id-ID'),
      o.cashierName || '-',
      o.customerName || o.guestName || 'Walk-in',
      o.orderType || 'Dine-in',
      o.paymentMethod,
      o.subtotal,
      o.discount || 0,
      o.total,
      Math.round(o.totalHpp || 0),
      Math.round(laba),
      o.status,
    ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','));
  });
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

export default function LaporanPage() {
  const [user, setUser] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');
  const [inspectOrder, setInspectOrder] = useState(null);
  const [voidModal, setVoidModal] = useState(null);
  const [voidReason, setVoidReason] = useState('');

  useEffect(() => {
    setUser(getUser());
    api.getOrders().then(o => { setOrders(o); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => orders.filter(o => {
    if (filterStatus !== 'all' && o.status !== filterStatus) return false;
    const d = o.createdAt.split('T')[0];
    if (dateFrom && d < dateFrom) return false;
    if (dateTo && d > dateTo) return false;
    if (search && !(`${o.id} ${o.customerName || ''} ${o.guestName || ''} ${o.cashierName || ''}`.toLowerCase().includes(search.toLowerCase()))) return false;
    return true;
  }), [orders, filterStatus, dateFrom, dateTo, search]);

  const completed = filtered.filter(o => o.status === 'completed');
  const totalOmzet = completed.reduce((s, o) => s + o.total, 0);
  const totalHpp   = completed.reduce((s, o) => s + (o.totalHpp || 0), 0);
  const labaKotor  = totalOmzet - totalHpp;
  const margin     = totalOmzet ? Math.round((labaKotor / totalOmzet) * 100) : 0;

  async function doVoid() {
    if (!voidReason.trim()) { toast('Alasan void wajib diisi', 'error'); return; }
    try {
      await api.voidOrder(voidModal.id, voidReason.trim(), user?.username || 'admin');
      toast(`Order ${voidModal.id} berhasil divoid & stok BOM dikembalikan`, 'success');
      setVoidModal(null); setInspectOrder(null); setVoidReason('');
      setOrders(await api.getOrders());
    } catch (e) {
      toast(e.message || 'Gagal void order', 'error');
    }
  }

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300 }}>
      <div className="spin" style={{ width: 26, height: 26, border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%' }} />
    </div>
  );

  return (
    <div>
      <div className="stats-grid no-print">
        <div className="stat-card">
          <div className="stat-icon accent"><TrendingUp size={18} /></div>
          <div className="stat-value">{formatCurrency(totalOmzet)}</div>
          <div className="stat-label">Omzet Bersih ({completed.length} Order)</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon warning"><TrendingDown size={18} /></div>
          <div className="stat-value" style={{ color: 'var(--warning)' }}>{formatCurrency(Math.round(totalHpp))}</div>
          <div className="stat-label">Total Modal HPP</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon success"><BarChart2 size={18} /></div>
          <div className="stat-value" style={{ color: 'var(--success)' }}>{formatCurrency(Math.round(labaKotor))}</div>
          <div className="stat-label">Laba Kotor</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon info"><BarChart2 size={18} /></div>
          <div className="stat-value" style={{ color: 'var(--success)' }}>{margin}%</div>
          <div className="stat-label">Gross Margin</div>
        </div>
      </div>

      <div className="filter-bar no-print" style={{ justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', flex: 1 }}>
          <div className="seg-tabs">
            {[['all', 'Semua'], ['completed', 'Selesai'], ['voided', 'Void']].map(([k, lbl]) => (
              <button key={k} className={`seg-tab${filterStatus === k ? ' active' : ''}`} onClick={() => setFilterStatus(k)}>{lbl}</button>
            ))}
          </div>
          <input type="date" className="form-control" style={{ width: 148, height: 38 }} value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
          <input type="date" className="form-control" style={{ width: 148, height: 38 }} value={dateTo} onChange={e => setDateTo(e.target.value)} />
          <div style={{ position: 'relative', flex: 1, minWidth: 180 }}>
            <Search size={14} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--text-dim)' }} />
            <input className="form-control" style={{ paddingLeft: 34, height: 38 }} placeholder="Cari ID order, pelanggan, atau kasir..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-secondary btn-sm btn-pill" onClick={() => downloadCsv(filtered, 'welasih-laporan.csv')}>
            <Download size={14} /> Unduh CSV
          </button>
          <button className="btn btn-secondary btn-sm btn-pill" onClick={() => window.print()}>
            <Printer size={14} /> Cetak / PDF
          </button>
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order ID</th><th>Waktu</th><th>Pelanggan</th><th>Tipe</th><th>Pembayaran</th>
                <th className="num">Total</th><th className="num">HPP</th><th className="num">Laba Kotor</th>
                <th>Status</th><th className="no-print">Detail</th>
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, 100).map(o => {
                const laba = o.total - (o.totalHpp || 0);
                return (
                  <tr key={o.id} onClick={() => setInspectOrder(o)} style={{ cursor: 'pointer' }}>
                    <td className="tabular" style={{ fontWeight: 800 }}>{o.id}</td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{formatDate(o.createdAt)}</td>
                    <td style={{ fontWeight: 600 }}>{o.customerName || o.guestName || 'Walk-in'}</td>
                    <td><span className="badge badge-muted">{o.orderType}</span></td>
                    <td><span className="badge badge-accent">{o.paymentMethod}</span></td>
                    <td className="num" style={{ fontWeight: 800 }}>{formatCurrency(o.total)}</td>
                    <td className="num" style={{ color: 'var(--warning)' }}>{formatCurrency(Math.round(o.totalHpp || 0))}</td>
                    <td className="num" style={{ color: 'var(--success)', fontWeight: 700 }}>{formatCurrency(Math.round(laba))}</td>
                    <td>
                      <span className={`badge ${o.status === 'completed' ? 'badge-success' : 'badge-danger'}`}>
                        {o.status === 'completed' ? 'Selesai' : 'Void'}
                      </span>
                    </td>
                    <td className="no-print" onClick={e => e.stopPropagation()}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-secondary btn-xs btn-pill" onClick={() => setInspectOrder(o)}><Eye size={12} /> Detail</button>
                        {o.status === 'completed' && (
                          <button className="btn btn-danger btn-xs btn-pill" onClick={() => setVoidModal(o)}><Ban size={12} /> Void</button>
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

      {/* Centered Order Detail Inspector Modal */}
      {inspectOrder && (
        <div className="modal-overlay" onClick={() => setInspectOrder(null)}>
          <div className="modal modal-md" onClick={e => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <div className="modal-header">
              <div>
                <div className="modal-title">Rincian Transaksi {inspectOrder.id}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {formatDate(inspectOrder.createdAt)} · Kasir: {inspectOrder.cashierName}
                </div>
              </div>
              <button className="modal-close" onClick={() => setInspectOrder(null)}><X size={15} /></button>
            </div>
            <div className="modal-body">
              <div style={{ background: 'var(--surface-subtle)', borderRadius: 16, padding: 16, fontSize: 12.5 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ color: 'var(--text-muted)' }}>Pelanggan</span>
                  <strong>{inspectOrder.customerName || inspectOrder.guestName || 'Walk-in'} ({inspectOrder.orderType})</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                  <span style={{ color: 'var(--text-muted)' }}>Metode Bayar</span>
                  <strong>{inspectOrder.paymentMethod}{inspectOrder.edcBank ? ` (${inspectOrder.edcBank})` : ''}</strong>
                </div>
                <div className="sticker-line" />
                {(inspectOrder.items || []).map((it, idx) => (
                  <div key={idx} style={{ padding: '6px 0' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                      <span>{it.qty}x {it.name}{it.variant ? ` (${it.variant})` : ''}</span>
                      <span className="tabular">{formatCurrency(it.subtotal)}</span>
                    </div>
                    {it.mods?.length > 0 && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>+ {it.mods.join(', ')}</div>}
                    {it.note && <div style={{ fontSize: 11, color: 'var(--accent)' }}>Catatan: {it.note}</div>}
                  </div>
                ))}
                <div className="sticker-line" />
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span>Modal HPP Resep</span>
                  <span className="tabular" style={{ color: 'var(--warning)', fontWeight: 700 }}>{formatCurrency(Math.round(inspectOrder.totalHpp || 0))}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 15, marginTop: 6 }}>
                  <span>Total Bayar</span>
                  <span className="tabular" style={{ color: 'var(--accent)' }}>{formatCurrency(inspectOrder.total)}</span>
                </div>
                {inspectOrder.voidReason && (
                  <div style={{ marginTop: 10, padding: 10, borderRadius: 10, background: 'var(--danger-bg)', color: 'var(--danger)', fontWeight: 700 }}>
                    Dibatalkan (Void): {inspectOrder.voidReason}
                  </div>
                )}
              </div>
            </div>
            <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
              {inspectOrder.status === 'completed' ? (
                <button className="btn btn-danger btn-pill btn-sm" onClick={() => setVoidModal(inspectOrder)}>
                  <Ban size={13} /> Void Transaksi
                </button>
              ) : <span />}
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-secondary btn-pill btn-sm" onClick={() => window.print()}><Printer size={13} /> Cetak</button>
                <button className="btn btn-primary btn-pill btn-sm" onClick={() => setInspectOrder(null)}>Tutup</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {voidModal && (
        <div className="modal-overlay modal-confirm-layer" onClick={() => setVoidModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="modal-header">
              <div className="modal-title">Otorisasi Void {voidModal.id}</div>
              <button className="modal-close" onClick={() => setVoidModal(null)}><X size={15} /></button>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 12, lineHeight: 1.55 }}>
                Membatalkan transaksi <strong>{formatCurrency(voidModal.total)}</strong> akan mengembalikan stok bahan baku BOM, menarik tiket dari Barista KDS, dan mencatat hash di Audit Log.
              </p>
              <label className="form-label">Alasan Void *</label>
              <textarea className="form-control" value={voidReason} onChange={e => setVoidReason(e.target.value)} placeholder="Contoh: Salah input varian / permintaan batal pelanggan..." autoFocus />
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary btn-pill" onClick={() => setVoidModal(null)}>Batal</button>
              <button className="btn btn-danger btn-pill" onClick={doVoid} disabled={!voidReason.trim()}>
                <Ban size={14} /> Konfirmasi Void
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
