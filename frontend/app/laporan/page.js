'use client';
import { useState, useEffect } from 'react';
import { api, formatCurrency, formatDate, formatDateShort } from '@/lib/api';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { TrendingUp, ShoppingBag, CreditCard, Download, Printer, Calendar } from 'lucide-react';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const chartOptions = {
  responsive: true, maintainAspectRatio: false,
  plugins: { legend: { display: false } },
  scales: {
    x: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#A8876C', font: { size: 11 } } },
    y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#A8876C', font: { size: 11 }, callback: v => 'Rp ' + (v / 1000) + 'k' } },
  },
};

function exportCSV(orders) {
  const headers = ['No. Struk', 'Waktu', 'Kasir', 'Pelanggan', 'Items', 'Diskon Produk', 'Tukar Poin', 'Pajak', 'Metode Bayar', 'Total'];
  const rows = orders.map(o => [
    o.receiptNo,
    new Date(o.createdAt).toLocaleString('id-ID'),
    o.cashierName || '',
    o.customerName || 'Non-member',
    o.items.map(i => `${i.name} x${i.qty}`).join('; '),
    o.itemDiscount || o.discount || 0,
    o.pointsRedeemed ? `${o.pointsRedeemed} poin (-Rp ${(o.pointsRedeemed * 1000).toLocaleString('id-ID')})` : '',
    o.tax,
    o.paymentMethod,
    o.total,
  ]);
  const csv = [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `laporan-welasih-${new Date().toISOString().split('T')[0]}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function LaporanPage() {
  const [summary, setSummary] = useState(null);
  const [daily, setDaily] = useState([]);
  const [orders, setOrders] = useState([]);
  const [period, setPeriod] = useState(7);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [filterMode, setFilterMode] = useState('period'); // 'period' | 'custom'

  async function load() {
    const [s, d, o] = await Promise.all([api.getSummary(), api.getDailyReport(period), api.getOrders({ limit: 200 })]);
    setSummary(s); setDaily(d); setOrders(o);
  }
  useEffect(() => { load(); }, [period]);

  // Filter orders for custom date or period
  const filteredOrders = orders.filter(o => {
    if (filterMode === 'custom' && dateFrom && dateTo) {
      const d = o.createdAt.split('T')[0];
      return d >= dateFrom && d <= dateTo;
    }
    const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - period);
    return new Date(o.createdAt) >= cutoff;
  });

  const periodRevenue = filteredOrders.reduce((s, o) => s + o.total, 0);
  const periodTx = filteredOrders.length;
  const avgPerTx = periodTx ? Math.round(periodRevenue / periodTx) : 0;

  const revenueChartData = {
    labels: daily.map(d => d.label),
    datasets: [{ label: 'Pendapatan', data: daily.map(d => d.revenue), backgroundColor: 'rgba(160,82,45,0.65)', borderColor: 'var(--primary)', borderWidth: 2, borderRadius: 6 }]
  };
  const txChartData = {
    labels: daily.map(d => d.label),
    datasets: [{ label: 'Transaksi', data: daily.map(d => d.transactions), backgroundColor: 'rgba(201,136,46,0.65)', borderColor: 'var(--accent)', borderWidth: 2, borderRadius: 6 }]
  };

  return (
    <div>
      {/* Controls */}
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', marginBottom: 20 }}>
        <div className="filter-tabs">
          <button className={`filter-tab${filterMode === 'period' ? ' active' : ''}`} onClick={() => setFilterMode('period')}>Periode</button>
          <button className={`filter-tab${filterMode === 'custom' ? ' active' : ''}`} onClick={() => setFilterMode('custom')}><Calendar size={14} /> Pilih Tanggal</button>
        </div>

        {filterMode === 'period' && (
          <div className="filter-tabs">
            {[[7,'7 Hari'],[14,'14 Hari'],[30,'30 Hari']].map(([d,l]) => (
              <button key={d} className={`filter-tab${period === d ? ' active' : ''}`} onClick={() => setPeriod(d)}>{l}</button>
            ))}
          </div>
        )}

        {filterMode === 'custom' && (
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <input className="form-control" type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} style={{ width: 160 }} />
            <span style={{ color: 'var(--text-muted)' }}>→</span>
            <input className="form-control" type="date" value={dateTo} min={dateFrom} onChange={e => setDateTo(e.target.value)} style={{ width: 160 }} />
          </div>
        )}

        <div style={{ marginLeft: 'auto', display: 'flex', gap: 10 }} className="no-print">
          <button className="btn btn-secondary btn-sm" onClick={() => exportCSV(filteredOrders)}><Download size={14} /> Export CSV</button>
          <button className="btn btn-amber btn-sm" onClick={() => window.print()}><Printer size={14} /> Cetak PDF</button>
        </div>
      </div>

      {/* Stats */}
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>
        <div className="stat-card brown">
          <div className="stat-icon brown"><TrendingUp size={20} /></div>
          <div className="stat-value">{formatCurrency(periodRevenue)}</div>
          <div className="stat-label">Total Pendapatan</div>
        </div>
        <div className="stat-card amber">
          <div className="stat-icon amber"><ShoppingBag size={20} /></div>
          <div className="stat-value">{periodTx}</div>
          <div className="stat-label">Total Transaksi</div>
        </div>
        <div className="stat-card green">
          <div className="stat-icon green"><CreditCard size={20} /></div>
          <div className="stat-value">{formatCurrency(avgPerTx)}</div>
          <div className="stat-label">Rata-rata / Transaksi</div>
        </div>
      </div>

      {/* Charts */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
        <div className="card">
          <div className="card-header"><div className="card-title">Pendapatan Harian</div></div>
          <div className="chart-wrap"><Bar data={revenueChartData} options={chartOptions} /></div>
        </div>
        <div className="card">
          <div className="card-header"><div className="card-title">Jumlah Transaksi</div></div>
          <div className="chart-wrap"><Bar data={txChartData} options={{ ...chartOptions, scales: { ...chartOptions.scales, y: { ...chartOptions.scales.y, ticks: { color: '#A8876C', font: { size: 11 } } } } }} /></div>
        </div>
      </div>

      {/* Top Products + Payment Breakdown */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
        <div className="card">
          <div className="card-title" style={{ marginBottom: 16 }}>Produk Terlaris</div>
          {(summary?.topProducts || []).map((p, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
              <div style={{ width: 28, height: 28, borderRadius: 6, background: 'var(--primary-light)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 13, flexShrink: 0 }}>{i + 1}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{p.name}</div>
                <div style={{ height: 4, borderRadius: 2, background: 'var(--surface)', marginTop: 4 }}>
                  <div style={{ height: '100%', borderRadius: 2, background: 'var(--primary)', width: `${Math.min(100, (p.qty / (summary?.topProducts[0]?.qty || 1)) * 100)}%` }} />
                </div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 700 }}>{formatCurrency(p.revenue)}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{p.qty} terjual</div>
              </div>
            </div>
          ))}
        </div>
        <div className="card">
          <div className="card-title" style={{ marginBottom: 16 }}>Metode Pembayaran</div>
          {Object.entries(summary?.paymentBreakdown || {}).map(([method, amount]) => (
            <div key={method} style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 16 }}>
              <div style={{ fontSize: 28 }}>{method === 'Tunai' ? '💵' : method === 'Kartu' ? '💳' : '📱'}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{method}</div>
                <div style={{ height: 6, borderRadius: 3, background: 'var(--surface)' }}>
                  <div style={{ height: '100%', borderRadius: 3, background: method === 'Tunai' ? 'var(--success)' : method === 'Kartu' ? 'var(--primary)' : 'var(--accent)', width: `${Math.min(100, (amount / (summary?.totalRevenue || 1)) * 100)}%` }} />
                </div>
              </div>
              <div style={{ fontWeight: 700, flexShrink: 0, fontSize: 14 }}>{formatCurrency(amount)}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Transactions Table */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div className="card-title">Detail Transaksi ({filteredOrders.length})</div>
          {filterMode === 'custom' && dateFrom && dateTo && (
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{formatDateShort(dateFrom)} — {formatDateShort(dateTo)}</div>
          )}
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>No. Struk</th><th>Waktu</th><th>Kasir</th><th>Items</th><th>Diskon</th><th>Pajak</th><th>Metode</th><th>Total</th></tr></thead>
            <tbody>
              {filteredOrders.length === 0
                ? <tr><td colSpan={8} style={{ textAlign: 'center', padding: 40, color: 'var(--text-dim)' }}>Tidak ada transaksi di periode ini</td></tr>
                : filteredOrders.map(o => (
                  <tr key={o.id}>
                    <td><span style={{ fontFamily: 'monospace', color: 'var(--primary)', fontSize: 13 }}>{o.receiptNo}</span></td>
                    <td style={{ fontSize: 13 }}>{formatDate(o.createdAt)}</td>
                    <td><span className="badge badge-info">{o.cashierName}</span></td>
                    <td style={{ fontSize: 12, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.items.map(i => `${i.name} x${i.qty}`).join(', ')}</td>
                    <td style={{ color: 'var(--success)' }}>{(o.discount || 0) > 0 ? `-${formatCurrency(o.discount)}` : '—'}</td>
                    <td>{formatCurrency(o.tax)}</td>
                    <td><span className={`badge ${o.paymentMethod === 'Tunai' ? 'badge-success' : o.paymentMethod === 'QRIS' ? 'badge-amber' : 'badge-primary'}`}>{o.paymentMethod}</span></td>
                    <td><strong>{formatCurrency(o.total)}</strong></td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
