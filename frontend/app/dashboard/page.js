'use client';
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, formatCurrency, formatNumber } from '@/lib/api';
import { getProductPhoto, getProductRemoteFallback } from '@/lib/menuMedia';
import { DollarSign, ShoppingBag, Utensils, TrendingUp, ArrowRight, FlaskConical } from 'lucide-react';
import { Chart, registerables } from 'chart.js';
import { Line, Doughnut } from 'react-chartjs-2';

Chart.register(...registerables);

const MILK_BASE_IDS = new Set(['rm-003', 'rm-004', 'rm-005']);

export default function Dashboard() {
  const router = useRouter();
  const [summary, setSummary] = useState(null);
  const [daily, setDaily] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState(14);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.getSummary(),
      api.getDailyReport(days),
      api.getRawMaterials(),
      api.getProducts(),
      api.getOrders(),
    ]).then(([s, d, m, p, o]) => {
      setSummary(s);
      setDaily(d);
      setMaterials(m);
      setProducts(p);
      setOrders(o);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [days]);

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 320 }}>
        <div className="spin" style={{ width: 28, height: 28, border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%' }} />
      </div>
    );
  }

  const sum = (arr, k) => arr.reduce((s, d) => s + (d[k] || 0), 0);
  const half = Math.floor(daily.length / 2) || 1;
  const prevHalf = daily.slice(0, half);
  const currHalf = daily.slice(half);
  const pctDelta = (prev, curr) => prev > 0 ? Math.round(((curr - prev) / prev) * 100) : 12;

  const windowRev = sum(daily, 'revenue');
  const windowHpp = sum(daily, 'hpp');
  const windowGp  = sum(daily, 'grossProfit') || (windowRev - windowHpp);
  const windowTx  = sum(daily, 'transactions');
  const marginPct = windowRev > 0 ? Math.round((windowGp / windowRev) * 100) : 74;

  const completed = orders.filter(o => o.status === 'completed');
  const dineInCount = completed.filter(o => o.orderType === 'Dine-in').length;
  const takeawayCount = completed.length - dineInCount;

  const kpis = [
    {
      title: `Omzet (${days} Hari)`,
      value: formatCurrency(windowRev),
      sub: `Laba kotor ${formatCurrency(windowGp)}`,
      delta: pctDelta(sum(prevHalf, 'revenue'), sum(currHalf, 'revenue')),
      bg: '#FFF1E6',
      fg: '#F97316',
      icon: DollarSign,
    },
    {
      title: 'Total Pesanan',
      value: formatNumber(windowTx),
      sub: `Rata-rata ${formatCurrency(windowTx ? Math.round(windowRev / windowTx) : 0)}`,
      delta: pctDelta(sum(prevHalf, 'transactions'), sum(currHalf, 'transactions')),
      bg: '#E8FBF3',
      fg: '#10B981',
      icon: ShoppingBag,
    },
    {
      title: 'Dine-in / Makan di Tempat',
      value: formatNumber(dineInCount),
      sub: `${formatNumber(takeawayCount)} Pesanan Takeaway`,
      delta: 10,
      bg: '#FEECEC',
      fg: '#EF4444',
      icon: Utensils,
    },
    {
      title: 'Gross Margin Resep',
      value: `${marginPct}%`,
      sub: `Modal HPP ${formatCurrency(windowHpp)}`,
      delta: 5,
      bg: '#FEF5E6',
      fg: '#F59E0B',
      icon: TrendingUp,
    },
  ];

  const splineData = {
    labels: daily.map(d => d.label),
    datasets: [
      {
        label: 'Penjualan',
        data: daily.map(d => d.revenue),
        borderColor: '#F97316',
        borderWidth: 2.8,
        tension: 0.44,
        fill: true,
        pointRadius: 3,
        pointHoverRadius: 6,
        pointBackgroundColor: '#FFFFFF',
        pointBorderColor: '#F97316',
        pointBorderWidth: 2.5,
        backgroundColor: (context) => {
          const chart = context.chart;
          const { ctx, chartArea } = chart;
          if (!chartArea) return 'rgba(249, 115, 22, 0.16)';
          const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
          gradient.addColorStop(0, 'rgba(249, 115, 22, 0.28)');
          gradient.addColorStop(1, 'rgba(249, 115, 22, 0.00)');
          return gradient;
        },
      },
    ],
  };

  const splineOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#181C25',
        titleColor: '#9AA2B1',
        bodyColor: '#FFFFFF',
        padding: 10,
        cornerRadius: 12,
        displayColors: false,
        callbacks: { label: (ctx) => 'Rp ' + formatNumber(ctx.raw) },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: '#8A93A2', font: { size: 11, weight: '600' }, maxTicksLimit: 8 },
      },
      y: {
        border: { display: false },
        grid: { color: 'rgba(148, 163, 184, 0.14)' },
        ticks: {
          color: '#8A93A2',
          font: { size: 11, weight: '600' },
          callback: (v) => v >= 1000000 ? `Rp ${(v / 1000000).toFixed(1)}Jt` : `Rp ${formatNumber(v / 1000)}rb`,
        },
      },
    },
  };

  const RING_COLORS = {
    'Tunai':      '#10B981',
    'QRIS':       '#F97316',
    'EDC':        '#FBBF24',
    'Tunai+QRIS': '#6366F1',
    'Tunai+EDC':  '#EC4899',
  };
  const payEntries = Object.entries(summary?.paymentBreakdown || {}).sort((a, b) => b[1] - a[1]);
  const totalIncome = payEntries.reduce((s, [, v]) => s + v, 0);
  const compactIncome = totalIncome >= 1000000
    ? `Rp ${(totalIncome / 1000000).toFixed(1)}Jt`
    : formatCurrency(totalIncome);

  const ringData = {
    labels: payEntries.map(([k]) => k),
    datasets: [{
      data: payEntries.map(([, v]) => v),
      backgroundColor: payEntries.map(([k]) => RING_COLORS[k] || '#F97316'),
      borderWidth: 0,
      borderRadius: 6,
      spacing: 3,
    }],
  };

  const trendingWithPhotos = (summary?.topProducts || []).slice(0, 4).map(tp => {
    const cleanName = tp.name.replace(/\s*\((Ice|Hot)\)$/i, '');
    const matched = products.find(p => p.name === cleanName) || products[0];
    return { ...tp, product: matched };
  });

  const lowMaterials = materials
    .filter(m => m.stock < m.minStock)
    .map(m => {
      const affected = products.filter(p => {
        const recipes = p.variants ? p.variants.map(v => v.recipe) : [p.recipe || []];
        if (m.id === 'rm-044') return recipes.some(r => (r || []).some(ri => ri.rawMaterialId === m.id || MILK_BASE_IDS.has(ri.rawMaterialId)));
        return recipes.some(r => (r || []).some(ri => ri.rawMaterialId === m.id));
      });
      return { ...m, affectedCount: affected.length, sampleProduct: affected[0] };
    });

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-muted)' }}>
          Ringkasan performa finansial & dapur <strong style={{ color: 'var(--text)' }}>{days} hari terakhir</strong>
        </div>
        <div className="seg-tabs">
          {[7, 14, 30].map(d => (
            <button key={d} className={`seg-tab${days === d ? ' active' : ''}`} onClick={() => setDays(d)}>
              {d} Hari
            </button>
          ))}
        </div>
      </div>

      <div className="cheseto-kpi-bar">
        {kpis.map(k => {
          const Icon = k.icon;
          return (
            <div key={k.title} className="cheseto-kpi-card">
              <div className="cheseto-kpi-head">
                <span className="cheseto-kpi-title">{k.title}</span>
                <span className={`cheseto-kpi-delta${k.delta < 0 ? ' neg' : ''}`}>
                  {k.delta >= 0 ? `+${k.delta}%` : `${k.delta}%`}
                </span>
              </div>
              <div className="cheseto-kpi-body">
                <div className="cheseto-kpi-circle" style={{ background: k.bg, color: k.fg }}>
                  <Icon size={19} strokeWidth={2.2} />
                </div>
                <div>
                  <div className="cheseto-kpi-val">{k.value}</div>
                  <div className="cheseto-kpi-sub">{k.sub}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="cheseto-mid-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Penjualan Harian (Daily Sales)</div>
              <div className="card-subtitle">Tren pergerakan omzet harian kafe</div>
            </div>
            <button className="view-all-link" onClick={() => router.push('/laporan')}>
              Detail Laporan <ArrowRight size={14} />
            </button>
          </div>
          <div style={{ height: 225 }}>
            <Line data={splineData} options={splineOptions} />
          </div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div className="card-header" style={{ marginBottom: 4 }}>
            <div>
              <div className="card-title">Total Pemasukan</div>
              <div className="card-subtitle">Berdasarkan kanal pembayaran</div>
            </div>
          </div>

          <div className="cheseto-ring-stage">
            <Doughnut
              data={ringData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                cutout: '73%',
                plugins: {
                  legend: { display: false },
                  tooltip: { callbacks: { label: (ctx) => ` ${ctx.label}: ${formatCurrency(ctx.raw)}` } },
                },
              }}
            />
            <div className="cheseto-ring-center">
              <strong className="tabular">{compactIncome}</strong>
              <span>Semua Kanal</span>
            </div>
          </div>

          <div className="cheseto-ring-legend">
            {payEntries.map(([method]) => (
              <span key={method} className="cheseto-legend-item">
                <i className="cheseto-legend-dot" style={{ background: RING_COLORS[method] || '#F97316' }} />
                {method}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="cheseto-bottom-grid">
        <div className="card">
          <div className="card-header">
            <div className="card-title">Menu Terpopuler (Trending)</div>
            <button className="view-all-link" onClick={() => router.push('/kasir')}>
              Buka Kasir <ArrowRight size={14} />
            </button>
          </div>
          <div className="cheseto-dish-grid">
            {trendingWithPhotos.map(item => (
              <div key={item.name} className="cheseto-dish-item" onClick={() => router.push('/kasir')} style={{ cursor: 'pointer' }}>
                <img
                  className="cheseto-dish-thumb"
                  src={getProductPhoto(item.product)}
                  alt={item.name}
                  onError={e => { e.currentTarget.onerror = null; e.currentTarget.src = getProductRemoteFallback(item.product); }}
                />
                <div style={{ minWidth: 0 }}>
                  <div className="cheseto-dish-name" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {item.name}
                  </div>
                  <div className="cheseto-dish-meta">Pesanan: {formatNumber(item.qty)}x</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{formatCurrency(item.revenue)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">Bahan Baku Menipis (BOM Alert)</div>
            <button className="view-all-link" onClick={() => router.push('/inventori')}>
              Restock <ArrowRight size={14} />
            </button>
          </div>
          {lowMaterials.length > 0 ? (
            <div className="cheseto-dish-grid">
              {lowMaterials.slice(0, 4).map(mat => (
                <div key={mat.id} className="cheseto-dish-item" onClick={() => router.push('/inventori')} style={{ cursor: 'pointer' }}>
                  {mat.sampleProduct ? (
                    <img
                      className="cheseto-dish-thumb"
                      src={getProductPhoto(mat.sampleProduct)}
                      alt={mat.name}
                      onError={e => { e.currentTarget.onerror = null; e.currentTarget.src = getProductRemoteFallback(mat.sampleProduct); }}
                    />
                  ) : (
                    <div className="cheseto-dish-thumb" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--danger-bg)', color: 'var(--danger)' }}>
                      <FlaskConical size={20} />
                    </div>
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div className="cheseto-dish-name" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {mat.name}
                    </div>
                    <div style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--danger)', marginTop: 2 }}>
                      Sisa {formatNumber(mat.stock)} / {formatNumber(mat.minStock)} {mat.unit}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Terkait {mat.affectedCount} menu</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state" style={{ padding: 24 }}>
              <p>Seluruh 44 bahan baku berada di level aman.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}