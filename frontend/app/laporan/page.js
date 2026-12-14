'use client';
import { useEffect, useState, useMemo } from 'react';
import { api, formatCurrency, formatDate, getUser } from '@/lib/api';
import {
  printSalesReport,
  printCustomerReceipt,
  resolveReceiptBreakdown,
} from '@/lib/orderRouting';
import { toast } from '@/components/Toast';
import {
  Download,
  Printer,
  Ban,
  X,
  TrendingUp,
  TrendingDown,
  BarChart2,
  Search,
  Eye,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';

function downloadCsv(rows, internalRows, filename) {
  const header = [
    'Tipe Record', 'ID', 'Waktu', 'Staf / Kasir', 'Pelanggan / Jenis', 'Layanan',
    'Metode Bayar', 'Subtotal', 'Diskon', 'Biaya Kemasan', 'Total Bersih', 'HPP', 'Laba Kotor', 'Status',
  ];
  const lines = [header.join(',')];

  rows.forEach(o => {
    const isVoid = o.status === 'voided';
    const total = isVoid ? 0 : o.total;
    const hpp = isVoid ? 0 : Math.round(o.totalHpp || 0);
    const laba = total - hpp;
    lines.push([
      'ORDER',
      o.id,
      new Date(o.createdAt).toLocaleString('id-ID'),
      o.cashierName || '-',
      o.customerName || o.guestName || 'Tamu Umum',
      o.orderType || 'Dine-in',
      o.paymentMethod,
      o.subtotal,
      o.discount || 0,
      o.packagingFee || 0,
      total,
      hpp,
      laba,
      isVoid ? 'Void' : 'Selesai',
    ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','));
  });

  internalRows.forEach(u => {
    const isVoid = u.status === 'voided';
    const hpp = isVoid ? 0 : Math.round(Number(u.hppCost) || 0);
    const statusLabel = isVoid
      ? 'Void'
      : u.flagged && !u.verified
        ? 'Anomali'
        : u.flagged && u.verified
          ? 'Terverifikasi'
          : 'Normal';
    lines.push([
      'INTERNAL',
      u.id,
      new Date(u.createdAt).toLocaleString('id-ID'),
      u.employeeName || '-',
      `${u.type === 'staff_meal' ? 'Staff Meal' : 'Kalibrasi'}: ${u.itemLabel}`,
      'Internal',
      'Non-Omzet',
      0,
      0,
      0,
      0,
      hpp,
      -hpp,
      statusLabel,
    ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','));
  });

  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function LaporanPage() {
  const [user, setUser] = useState(null);
  const [orders, setOrders] = useState([]);
  const [internalUsages, setInternalUsages] = useState([]);
  const [settings, setSettings] = useState({});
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
    Promise.all([
      api.getOrders(),
      api.getInternalUsages().catch(() => []),
      api.getSettings().catch(() => ({})),
    ])
      .then(([o, usages, st]) => {
        setOrders(Array.isArray(o) ? o : []);
        setInternalUsages(Array.isArray(usages) ? usages : []);
        setSettings(st || {});
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => orders.filter(o => {
    if (filterStatus !== 'all' && o.status !== filterStatus) return false;
    const d = o.createdAt.split('T')[0];
    if (dateFrom && d < dateFrom) return false;
    if (dateTo && d > dateTo) return false;
    if (search && !(`${o.id} ${o.customerName || ''} ${o.guestName || ''} ${o.cashierName || ''}`.toLowerCase().includes(search.toLowerCase()))) return false;
    return true;
  }), [orders, filterStatus, dateFrom, dateTo, search]);

  const filteredInternal = useMemo(() => internalUsages.filter(u => {
    const d = u.createdAt.split('T')[0];
    if (dateFrom && d < dateFrom) return false;
    if (dateTo && d > dateTo) return false;
    return true;
  }), [internalUsages, dateFrom, dateTo]);

  const activeInternal = useMemo(
    () => filteredInternal.filter(u => u.status !== 'voided'),
    [filteredInternal]
  );
  const voidedInternalCount = filteredInternal.length - activeInternal.length;

  const completed = filtered.filter(o => o.status === 'completed');
  const totalOmzet = completed.reduce((s, o) => s + o.total, 0);
  const totalOrderHpp = completed.reduce((s, o) => s + (o.totalHpp || 0), 0);
  const totalInternalHpp = activeInternal.reduce((s, u) => s + (Number(u.hppCost) || 0), 0);
  const totalAllHpp = totalOrderHpp + totalInternalHpp;
  const labaKotor = totalOmzet - totalAllHpp;
  const margin = totalOmzet ? Math.round((labaKotor / totalOmzet) * 100) : 0;

  async function doVoid() {
    if (!voidReason.trim()) {
      toast('Alasan void wajib diisi', 'error');
      return;
    }
    try {
      await api.voidOrder(voidModal.id, voidReason.trim(), user?.username || 'admin');
      toast(`Order ${voidModal.id} berhasil divoid & stok BOM dikembalikan`, 'success');
      setVoidModal(null);
      setInspectOrder(null);
      setVoidReason('');
      setOrders(await api.getOrders());
    } catch (e) {
      toast(e.message || 'Gagal void order', 'error');
    }
  }

  function handlePrintReport() {
    printSalesReport({
      orders: filtered,
      internalUsages: filteredInternal,
      filters: { status: filterStatus, dateFrom, dateTo, search },
      settings,
      printedBy: user?.name || user?.username || 'Admin',
    });
  }

  function handlePrintSingleReceipt(order) {
    const dt = new Date(order.createdAt);
    const clockLabel = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')} WIB`;
    printCustomerReceipt({
      ...order,
      businessName: settings?.businessName || 'Welasih Coffee',
      receiptFooter: settings?.receiptFooter || 'Terima kasih sudah mampir ke Welasih Coffee. Sampai jumpa lagi!',
      customerName: order.customerName || order.guestName || 'Tamu Umum',
      clockLabel,
    });
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300 }}>
        <div className="spin" style={{ width: 26, height: 26, border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%' }} />
      </div>
    );
  }

  const inspectBreakdown = inspectOrder ? resolveReceiptBreakdown(inspectOrder) : null;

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
          <div className="stat-value" style={{ color: 'var(--warning)' }}>{formatCurrency(Math.round(totalAllHpp))}</div>
          <div className="stat-label">
            HPP Order {formatCurrency(Math.round(totalOrderHpp))} · Internal {formatCurrency(Math.round(totalInternalHpp))}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon success"><BarChart2 size={18} /></div>
          <div className="stat-value" style={{ color: 'var(--success)' }}>{formatCurrency(Math.round(labaKotor))}</div>
          <div className="stat-label">Laba Kotor Bersih</div>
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
              <button key={k} type="button" className={`seg-tab${filterStatus === k ? ' active' : ''}`} onClick={() => setFilterStatus(k)}>
                {lbl}
              </button>
            ))}
          </div>
          <input type="date" className="form-control" style={{ width: 148, height: 38 }} value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
          <input type="date" className="form-control" style={{ width: 148, height: 38 }} value={dateTo} onChange={e => setDateTo(e.target.value)} />
          <div style={{ position: 'relative', flex: 1, minWidth: 180 }}>
            <Search size={14} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--text-dim)' }} />
            <input
              className="form-control"
              style={{ paddingLeft: 34, height: 38 }}
              placeholder="Cari ID order, pelanggan, atau kasir..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm btn-pill"
            onClick={() => downloadCsv(filtered, filteredInternal, 'welasih-laporan.csv')}
          >
            <Download size={14} /> Unduh CSV
          </button>
          <button type="button" className="btn btn-primary btn-sm btn-pill" onClick={handlePrintReport}>
            <Printer size={14} /> Cetak Laporan / PDF
          </button>
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden', marginBottom: filteredInternal.length > 0 ? 18 : 0 }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Waktu</th>
                <th>Pelanggan</th>
                <th>Tipe</th>
                <th>Pembayaran</th>
                <th className="num">Total</th>
                <th className="num">HPP</th>
                <th className="num">Laba Kotor</th>
                <th>Status</th>
                <th className="no-print">Detail</th>
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, 100).map(o => {
                const laba = o.total - (o.totalHpp || 0);
                return (
                  <tr key={o.id} onClick={() => setInspectOrder(o)} style={{ cursor: 'pointer' }}>
                    <td className="tabular" style={{ fontWeight: 800 }}>{o.id}</td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{formatDate(o.createdAt)}</td>
                    <td style={{ fontWeight: 600 }}>{o.customerName || o.guestName || 'Tamu Umum'}</td>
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
                        <button type="button" className="btn btn-secondary btn-xs btn-pill" onClick={() => setInspectOrder(o)}>
                          <Eye size={12} /> Detail
                        </button>
                        {o.status === 'completed' && (
                          <button type="button" className="btn btn-danger btn-xs btn-pill" onClick={() => setVoidModal(o)}>
                            <Ban size={12} /> Void
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!filtered.length && (
                <tr>
                  <td colSpan={10} style={{ textAlign: 'center', color: 'var(--text-dim)', padding: 28 }}>
                    Tidak ada transaksi yang cocok dengan filter ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {filteredInternal.length > 0 && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="card-header" style={{ padding: '16px 20px 12px', marginBottom: 0 }}>
            <div>
              <div className="card-title">Beban HPP Pemakaian Internal (Staff Meal &amp; Kalibrasi Espresso)</div>
              <div className="card-subtitle">
                Tercatat terpisah dari omzet penjualan dan catatan Void otomatis dikeluarkan dari total beban HPP
              </div>
            </div>
            <span className="badge badge-warning">
              {activeInternal.length} aktif{voidedInternalCount > 0 ? ` (${voidedInternalCount} void)` : ''} · {formatCurrency(Math.round(totalInternalHpp))}
            </span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Waktu</th>
                  <th>Jenis</th>
                  <th>Item &amp; Bahan Terpotong</th>
                  <th>Staf</th>
                  <th className="num">Beban HPP</th>
                  <th>Audit</th>
                </tr>
              </thead>
              <tbody>
                {filteredInternal.slice(0, 50).map(u => {
                  const isVoid = u.status === 'voided';
                  return (
                    <tr key={u.id} style={{ opacity: isVoid ? 0.58 : 1 }}>
                      <td className="tabular" style={{ fontWeight: 700, fontSize: 12 }}>{u.id}</td>
                      <td style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{formatDate(u.createdAt)}</td>
                      <td>
                        <span className={`badge ${u.type === 'staff_meal' ? 'badge-accent' : 'badge-info'}`}>
                          {u.type === 'staff_meal' ? 'Staff Meal' : 'Kalibrasi'}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 700, textDecoration: isVoid ? 'line-through' : 'none' }}>{u.itemLabel}</div>
                        {u.ingredients?.length > 0 && (
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            {u.ingredients.map(i => `${i.name} -${i.qty}${i.unit}`).join(', ')}
                          </div>
                        )}
                        {isVoid && u.voidReason && (
                          <div style={{ fontSize: 11, color: 'var(--danger)', fontWeight: 700 }}>
                            Dibatalkan: {u.voidReason}
                          </div>
                        )}
                      </td>
                      <td style={{ fontWeight: 600 }}>{u.employeeName}</td>
                      <td
                        className="num"
                        style={{
                          color: isVoid ? 'var(--text-dim)' : 'var(--warning)',
                          fontWeight: 700,
                          textDecoration: isVoid ? 'line-through' : 'none',
                        }}
                      >
                        {formatCurrency(Math.round(Number(u.hppCost) || 0))}
                      </td>
                      <td>
                        {isVoid ? (
                          <span className="badge badge-danger">Void</span>
                        ) : u.flagged && !u.verified ? (
                          <span className="badge badge-danger" title={u.flagReason || 'Anomali kuota'}>
                            <AlertTriangle size={10} /> Anomali
                          </span>
                        ) : u.flagged && u.verified ? (
                          <span className="badge badge-info" title={u.verifiedNote || 'Sudah diverifikasi Admin'}>
                            <CheckCircle2 size={10} /> Terverifikasi
                          </span>
                        ) : (
                          <span className="badge badge-success">Normal</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {inspectOrder && inspectBreakdown && (
        <div className="modal-overlay" onClick={() => setInspectOrder(null)}>
          <div className="modal modal-md" onClick={e => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <div className="modal-header">
              <div>
                <div className="modal-title">Rincian Transaksi {inspectOrder.id}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {formatDate(inspectOrder.createdAt)} · Kasir: {inspectOrder.cashierName}
                </div>
              </div>
              <button type="button" className="modal-close" onClick={() => setInspectOrder(null)}><X size={15} /></button>
            </div>
            <div className="modal-body">
              <div style={{ background: 'var(--surface-subtle)', borderRadius: 16, padding: 16, fontSize: 12.5 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ color: 'var(--text-muted)' }}>Pelanggan</span>
                  <strong>{inspectOrder.customerName || inspectOrder.guestName || 'Tamu Umum'} ({inspectOrder.orderType})</strong>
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
                  <span style={{ color: 'var(--text-muted)' }}>Subtotal</span>
                  <span className="tabular">{formatCurrency(inspectBreakdown.subtotal)}</span>
                </div>
                {inspectBreakdown.promoDiscount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, color: 'var(--success)' }}>
                    <span>{inspectBreakdown.discountName ? `Diskon (${inspectBreakdown.discountName})` : 'Diskon Promo'}</span>
                    <span className="tabular">-{formatCurrency(inspectBreakdown.promoDiscount)}</span>
                  </div>
                )}
                {inspectBreakdown.pointsDiscount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, color: 'var(--success)' }}>
                    <span>Potongan Poin</span>
                    <span className="tabular">-{formatCurrency(inspectBreakdown.pointsDiscount)}</span>
                  </div>
                )}
                {inspectBreakdown.packagingFee > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ color: 'var(--text-muted)' }}>Biaya Kemasan</span>
                    <span className="tabular">{formatCurrency(inspectBreakdown.packagingFee)}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span>Modal HPP Resep</span>
                  <span className="tabular" style={{ color: 'var(--warning)', fontWeight: 700 }}>{formatCurrency(Math.round(inspectOrder.totalHpp || 0))}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 15, marginTop: 6 }}>
                  <span>Total Bayar</span>
                  <span className="tabular" style={{ color: 'var(--accent)' }}>{formatCurrency(inspectBreakdown.finalTotal)}</span>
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
                <button type="button" className="btn btn-danger btn-pill btn-sm" onClick={() => setVoidModal(inspectOrder)}>
                  <Ban size={13} /> Void Transaksi
                </button>
              ) : <span />}
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-secondary btn-pill btn-sm" onClick={() => handlePrintSingleReceipt(inspectOrder)}>
                  <Printer size={13} /> Cetak Struk
                </button>
                <button type="button" className="btn btn-primary btn-pill btn-sm" onClick={() => setInspectOrder(null)}>
                  Tutup
                </button>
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
              <button type="button" className="modal-close" onClick={() => setVoidModal(null)}><X size={15} /></button>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 12, lineHeight: 1.55 }}>
                Membatalkan transaksi <strong>{formatCurrency(voidModal.total)}</strong> akan mengembalikan stok bahan baku BOM, menarik tiket dari Antrian Live, dan mencatat hash di Audit Log.
              </p>
              <label className="form-label">Alasan Void *</label>
              <textarea
                className="form-control"
                value={voidReason}
                onChange={e => setVoidReason(e.target.value)}
                placeholder="Contoh: Salah input varian / permintaan batal pelanggan..."
                autoFocus
              />
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary btn-pill" onClick={() => setVoidModal(null)}>Batal</button>
              <button type="button" className="btn btn-danger btn-pill" onClick={doVoid} disabled={!voidReason.trim()}>
                <Ban size={14} /> Konfirmasi Void
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}