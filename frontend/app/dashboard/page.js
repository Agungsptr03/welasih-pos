'use client';
import { useState, useEffect } from 'react';
import { api, formatCurrency, formatDate } from '@/lib/api';
import { TrendingUp, ShoppingBag, Users, Package, ArrowUpRight, Clock, FlaskConical } from 'lucide-react';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, LineElement, PointElement, Title, Tooltip, Legend, Filler } from 'chart.js';
import { Bar, Line } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Title, Tooltip, Legend, Filler);

const chartOptions = {
  responsive: true, maintainAspectRatio: false,
  plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => 'Rp ' + ctx.raw.toLocaleString('id-ID') } } },
  scales: {
    x: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8', font: { size: 11 } } },
    y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8', font: { size: 11 }, callback: v => 'Rp ' + (v / 1000) + 'k' } },
  },
};

export default function DashboardPage() {
  const [summary, setSummary] = useState(null);
  const [daily, setDaily] = useState([]);
  const [recentOrders, setRecentOrders] = useState([]);
  const [period, setPeriod] = useState(7);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [s, d, o] = await Promise.all([api.getSummary(), api.getDailyReport(period), api.getOrders({ limit: 5 })]);
        setSummary(s);
        setDaily(d);
        setRecentOrders(o);
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    })();
  }, [period]);

  const chartData = {
    labels: daily.map(d => d.label),
    datasets: [{
      data: daily.map(d => d.revenue),
      backgroundColor: 'rgba(6,182,212,0.25)',
      borderColor: '#06b6d4',
      borderWidth: 2,
      fill: true,
      tension: 0.4,
      pointBackgroundColor: '#06b6d4',
      pointRadius: 4,
    }]
  };

  if (loading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300, color: 'var(--text-muted)' }}>Memuat data...</div>;

  return (
    <div>
      {/* Stats Grid */}
      <div className="stats-grid">
        <div className="stat-card cyan">
          <div className="stat-icon cyan"><TrendingUp size={22} /></div>
          <div className="stat-value">{formatCurrency(summary?.todayRevenue || 0)}</div>
          <div className="stat-label">Omzet Hari Ini</div>
          <div className="stat-change up"><ArrowUpRight size={14} /> Total: {formatCurrency(summary?.totalRevenue || 0)}</div>
        </div>
        <div className="stat-card green">
          <div className="stat-icon green"><ShoppingBag size={22} /></div>
          <div className="stat-value">{summary?.todayTransactions || 0}</div>
          <div className="stat-label">Transaksi Hari Ini</div>
          <div className="stat-change up"><ArrowUpRight size={14} /> Total: {summary?.totalTransactions || 0} transaksi</div>
        </div>
        <div className="stat-card orange">
          <div className="stat-icon orange"><Users size={22} /></div>
          <div className="stat-value">{summary?.totalCustomers || 0}</div>
          <div className="stat-label">Total Pelanggan</div>
          <div className="stat-change up"><ArrowUpRight size={14} /> Rata-rata {formatCurrency(summary?.avgOrderValue || 0)}/order</div>
        </div>
        <div className="stat-card purple">
          <div className="stat-icon purple"><Package size={22} /></div>
          <div className="stat-value">{summary?.totalProducts || 0}</div>
          <div className="stat-label">Produk Aktif</div>
          <div className="stat-change down">{summary?.lowStockProducts || 0} bahan menipis · {summary?.outOfStockProducts || 0} habis</div>
        </div>
      </div>

      {/* BOM Alert */}
      {(summary?.outOfStockProducts || 0) > 0 && (
        <div style={{ marginBottom: 20, padding: '12px 16px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 10, display: 'flex', alignItems: 'center', gap: 12, fontSize: 13 }}>
          <FlaskConical size={16} style={{ color: 'var(--danger)', flexShrink: 0 }} />
          <span><strong style={{ color: 'var(--danger)' }}>{summary.outOfStockProducts} bahan baku habis!</strong> Beberapa menu di kasir mungkin tidak bisa dibuat. Pergi ke <a href="/inventori" style={{ color: 'var(--primary)', fontWeight: 700, textDecoration: 'none' }}>Inventori Bahan Baku</a> untuk restok.</span>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 20 }}>
        {/* Chart */}
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Grafik Penjualan</div>
              <div className="card-subtitle">Pendapatan per hari</div>
            </div>
            <div className="filter-tabs">
              {[7, 14, 30].map(d => (
                <button key={d} className={`filter-tab${period === d ? ' active' : ''}`} onClick={() => setPeriod(d)}>{d} Hari</button>
              ))}
            </div>
          </div>
          <div className="chart-wrap"><Line data={chartData} options={chartOptions} /></div>
        </div>

        {/* Top Products */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">Produk Terlaris</div>
          </div>
          {(summary?.topProducts || []).length === 0
            ? <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-dim)', fontSize: 13 }}>Belum ada transaksi</div>
            : (summary?.topProducts || []).map((p, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <div style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--primary-light)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 14, flexShrink: 0 }}>{i + 1}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{p.qty} terjual</div>
              </div>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--primary)', flexShrink: 0 }}>{formatCurrency(p.revenue)}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Orders */}
      <div className="card" style={{ marginTop: 20 }}>
        <div className="card-header">
          <div className="card-title">Transaksi Terbaru</div>
          <a href="/laporan" style={{ fontSize: 13, color: 'var(--primary)', textDecoration: 'none' }}>Lihat semua →</a>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>No. Struk</th><th>Waktu</th><th>Items</th><th>Metode</th><th>Total</th></tr></thead>
            <tbody>
              {recentOrders.length === 0
                ? <tr><td colSpan={5} style={{ textAlign: 'center', padding: 40, color: 'var(--text-dim)' }}>Belum ada transaksi hari ini</td></tr>
                : recentOrders.map(o => (
                <tr key={o.id}>
                  <td><span style={{ fontFamily: 'monospace', color: 'var(--primary)' }}>{o.receiptNo}</span></td>
                  <td><div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Clock size={14} style={{ color: 'var(--text-muted)' }} />{formatDate(o.createdAt)}</div></td>
                  <td>{o.items.length} item</td>
                  <td><span className={`badge ${o.paymentMethod === 'Tunai' ? 'badge-success' : o.paymentMethod === 'QRIS' ? 'badge-info' : 'badge-purple'}`}>{o.paymentMethod}</span></td>
                  <td><strong>{formatCurrency(o.total)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment Breakdown */}
      {summary?.paymentBreakdown && Object.keys(summary.paymentBreakdown).length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16, marginTop: 20 }}>
          {Object.entries(summary.paymentBreakdown).map(([method, amount]) => (
            <div key={method} className="card" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{ fontSize: 28 }}>{method === 'Tunai' ? '💵' : method === 'Kartu' ? '💳' : '📱'}</div>
              <div>
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{method}</div>
                <div style={{ fontSize: 16, fontWeight: 700 }}>{formatCurrency(amount)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
