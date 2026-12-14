'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, formatCurrency, formatNumber, formatDate, getUser } from '@/lib/api';
import { formatRupiah } from '@/lib/posRevisionConfig';
import { toast } from '@/components/Toast';
import craft from '@/components/welasihCraft.module.css';
import { Clock, CheckCircle2, X, PauseCircle, CupSoda } from 'lucide-react';

function parseRupiah(val) {
  return Number(String(val || '').replace(/\D/g, '')) || 0;
}

function formatInputRupiah(val) {
  const n = String(val).replace(/\D/g, '');
  return n ? Number(n).toLocaleString('id-ID') : '';
}

function formatSignedRupiah(diff) {
  const n = Number(diff) || 0;
  if (n > 0) return `+${formatRupiah(n)}`;
  if (n < 0) return `-${formatRupiah(Math.abs(n))}`;
  return formatRupiah(0);
}

function computeShiftTotals(shift, orders) {
  const shiftOrders = orders.filter(o =>
    o.status === 'completed' &&
    o.createdAt >= shift.startTime &&
    (!shift.endTime || o.createdAt <= shift.endTime)
  );
  const cashTotal = shiftOrders.reduce((s, o) => (o.paymentMethod === 'Tunai' ? s + o.total : s), 0);
  const qrisTotal = shiftOrders.reduce((s, o) => (o.paymentMethod === 'QRIS' ? s + o.total : s), 0);
  const edcTotal  = shiftOrders.reduce((s, o) => (o.paymentMethod === 'EDC' ? s + o.total : s), 0);
  const expectedCash = (shift.openingCash || 0) + cashTotal;
  return { shiftOrders, cashTotal, qrisTotal, edcTotal, expectedCash };
}

export default function ShiftPage() {
  const router = useRouter();
  const [, setUser] = useState(null);
  const [shifts, setShifts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [closeModal, setCloseModal] = useState(false);
  const [countedCash, setCountedCash] = useState('');

  useEffect(() => {
    setUser(getUser());
    Promise.all([api.getShifts(), api.getOrders()])
      .then(([s, o]) => {
        setShifts(s);
        setOrders(o);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const activeShift = shifts.find(s => s.status === 'active');

  async function closeShift() {
    if (!activeShift) return;
    if (countedCash.trim() === '') {
      toast('Masukkan nominal uang fisik yang dihitung di laci', 'warning');
      return;
    }
    const { expectedCash } = computeShiftTotals(activeShift, orders);
    const counted = parseRupiah(countedCash);
    const diff = counted - expectedCash;
    await api.closeShift(activeShift.id, { closingCash: counted, expectedCash, difference: diff });
    toast('Shift ditutup', 'success');
    setCloseModal(false);
    setCountedCash('');
    const [s, o] = await Promise.all([api.getShifts(), api.getOrders()]);
    setShifts(s);
    setOrders(o);
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300 }}>
        <div className="spin" style={{ width: 24, height: 24, border: '2px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%' }} />
      </div>
    );
  }

  return (
    <div>
      {activeShift ? (() => {
        const { shiftOrders, cashTotal, qrisTotal, edcTotal, expectedCash } = computeShiftTotals(activeShift, orders);
        const voidCount = orders.filter(o => o.status === 'voided' && o.createdAt >= activeShift.startTime).length;
        return (
          <div>
            <div className={craft.shiftBanner}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="stat-icon success" style={{ width: 38, height: 38, marginBottom: 0 }}>
                  <Clock size={18} strokeWidth={1.75} />
                </div>
                <div>
                  <div style={{ fontWeight: 800 }}>Shift Aktif</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {activeShift.cashierName} · dibuka {formatDate(activeShift.startTime)}
                  </div>
                </div>
                <span className="badge badge-success" style={{ marginLeft: 6 }}>Aktif</span>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-pill btn-sm"
                  onClick={() => router.push('/internal')}
                >
                  <CupSoda size={14} strokeWidth={1.75} /> Pemakaian Internal
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-pill btn-sm"
                  onClick={() => setCloseModal(true)}
                >
                  <CheckCircle2 size={14} strokeWidth={1.75} /> Tutup Shift
                </button>
              </div>
            </div>

            <div className={craft.shiftKpiGrid}>
              {[
                { label: 'Modal Awal', value: formatRupiah(activeShift.openingCash || 0) },
                { label: 'Penjualan Tunai', value: formatRupiah(cashTotal) },
                { label: 'Penjualan QRIS', value: formatRupiah(qrisTotal) },
                { label: 'Penjualan EDC', value: formatRupiah(edcTotal) },
                { label: 'Ekspektasi Kas Fisik', value: formatRupiah(expectedCash) },
                { label: 'Jumlah Transaksi', value: formatNumber(shiftOrders.length) },
                { label: 'Void Order', value: formatNumber(voidCount) },
              ].map((s, idx) => (
                <div
                  key={s.label}
                  style={{ animationDelay: `${idx * 28}ms` }}
                  className={craft.shiftKpiCard}
                >
                  <div className={craft.shiftKpiValue}>{s.value}</div>
                  <div className={craft.shiftKpiLabel}>{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        );
      })() : (
        <div className="empty-state">
          <PauseCircle size={40} strokeWidth={1.25} />
          <p style={{ marginTop: 8 }}>Tidak ada shift aktif.<br />Buka Kasir untuk memulai shift baru.</p>
        </div>
      )}

      <div className="card" style={{ marginTop: activeShift ? 0 : 20 }}>
        <div className="card-header">
          <div className="card-title">Riwayat Shift</div>
        </div>
        <div className="table-wrap" style={{ border: 'none' }}>
          <table>
            <thead>
              <tr>
                <th>Kasir</th>
                <th>Mulai</th>
                <th>Selesai</th>
                <th className="num">Modal</th>
                <th className="num">Tunai</th>
                <th className="num">QRIS</th>
                <th className="num">EDC</th>
                <th className="num">Ekspektasi</th>
                <th className="num">Dihitung</th>
                <th className="num">Selisih</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {shifts.slice().reverse().map(s => {
                const { cashTotal: ct, qrisTotal: qt, edcTotal: et, expectedCash: exp } = computeShiftTotals(s, orders);
                return (
                  <tr key={s.id}>
                    <td style={{ fontWeight: 700 }}>{s.cashierName}</td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{formatDate(s.startTime)}</td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{s.endTime ? formatDate(s.endTime) : '-'}</td>
                    <td className="num">{formatRupiah(s.openingCash || 0)}</td>
                    <td className="num">{formatRupiah(ct)}</td>
                    <td className="num">{formatRupiah(qt)}</td>
                    <td className="num">{formatRupiah(et)}</td>
                    <td className="num">{s.expectedCash != null ? formatRupiah(s.expectedCash) : formatRupiah(exp)}</td>
                    <td className="num">{s.closingCash != null ? formatRupiah(s.closingCash) : '-'}</td>
                    <td
                      className="num"
                      style={{
                        fontWeight: s.difference != null && s.difference !== 0 ? 700 : 400,
                        color: s.difference > 0 ? 'var(--success)' : s.difference < 0 ? 'var(--danger)' : 'var(--text-muted)',
                      }}
                    >
                      {s.difference != null ? formatSignedRupiah(s.difference) : '-'}
                    </td>
                    <td>
                      <span className={`badge ${s.status === 'active' ? 'badge-success' : 'badge-muted'}`}>
                        {s.status === 'active' ? 'Aktif' : 'Tutup'}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {!shifts.length && (
                <tr>
                  <td colSpan={11} style={{ textAlign: 'center', color: 'var(--text-dim)', padding: 24 }}>
                    Belum ada riwayat shift
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {closeModal && activeShift && (() => {
        const { expectedCash } = computeShiftTotals(activeShift, orders);
        const counted = parseRupiah(countedCash);
        const diff = counted - expectedCash;
        return (
          <div className="modal-overlay" onClick={() => setCloseModal(false)}>
            <div className={`modal ${craft.modalAnimated}`} onClick={e => e.stopPropagation()}>
              <div className="modal-header">
                <div>
                  <div className="modal-title">Tutup Shift</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Rekonsiliasi kas laci</div>
                </div>
                <button type="button" className="modal-close" onClick={() => setCloseModal(false)} aria-label="Tutup">
                  <X size={15} strokeWidth={1.75} />
                </button>
              </div>
              <div className="modal-body">
                <div style={{ background: 'var(--surface-subtle)', borderRadius: 'var(--radius-sm)', padding: 14, marginBottom: 16, fontSize: 13 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ color: 'var(--text-muted)' }}>Ekspektasi kas fisik laci</span>
                    <span className="tabular" style={{ fontWeight: 700 }}>{formatCurrency(expectedCash)}</span>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Uang Dihitung di Laci (Rp)</label>
                  <input
                    className="form-control"
                    inputMode="numeric"
                    value={countedCash}
                    onChange={e => setCountedCash(formatInputRupiah(e.target.value))}
                    placeholder="0"
                    style={{ textAlign: 'right', fontSize: 16, fontWeight: 700, fontFamily: 'var(--font-mono)' }}
                    autoFocus
                  />
                  {countedCash && (
                    <div style={{ marginTop: 6, fontSize: 13, display: 'flex', justifyContent: 'space-between' }}>
                      <span>Selisih</span>
                      <span
                        style={{
                          fontWeight: 700,
                          color: diff >= 0 ? 'var(--success)' : 'var(--danger)',
                          fontFamily: 'var(--font-mono)',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {formatSignedRupiah(diff)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary btn-pill" onClick={() => setCloseModal(false)}>Batal</button>
                <button type="button" className="btn btn-primary btn-pill" onClick={closeShift}>Tutup Shift</button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}