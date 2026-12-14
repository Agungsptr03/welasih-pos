'use client';
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { api, formatCurrency, formatNumber } from '@/lib/api';
import { getProductPhoto, getProductRemoteFallback } from '@/lib/menuMedia';
import {
  DollarSign, ShoppingBag, Utensils, TrendingUp, ArrowRight, FlaskConical, Search, X,
} from 'lucide-react';
import { Chart, registerables } from 'chart.js';
import { Line, Doughnut } from 'react-chartjs-2';

Chart.register(...registerables);

const MILK_BASE_IDS = new Set(['rm-003', 'rm-004', 'rm-005']);

const RING_COLORS = {
  Tunai: '#1F9D6B',
  QRIS:  '#C86428',
  EDC:   '#D99B26',
};

function dateKeyOffset(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().split('T')[0];
}

function formatCompactRp(value) {
  const n = Number(value) || 0;
  if (n >= 1000000) return `Rp ${(n / 1000000).toFixed(1)}Jt`;
  return formatCurrency(n);
}

export default function Dashboard() {
  const router = useRouter();
  const [daily, setDaily] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState(14);
  const [hoveredMethod, setHoveredMethod] = useState(null);

  const [menuSalesOpen, setMenuSalesOpen] = useState(false);
  const [menuSearch, setMenuSearch] = useState('');
  const [menuCat, setMenuCat] = useState('');
  const [menuSort, setMenuSort] = useState('qty');

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.getDailyReport(days),
      api.getRawMaterials(),
      api.getProducts(),
      api.getOrders(),
    ]).then(([d, m, p, o]) => {
      setDaily(Array.isArray(d) ? d : []);
      setMaterials(Array.isArray(m) ? m : []);
      setProducts(Array.isArray(p) ? p : []);
      setOrders(Array.isArray(o) ? o : []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [days]);

  const analytics = useMemo(() => {
    const startDate = dateKeyOffset(days - 1);
    const prevStart = dateKeyOffset(days * 2 - 1);
    const prevEnd = dateKeyOffset(days);

    const completed = orders.filter(o => o.status === 'completed');
    const inWindow = completed.filter(o => o.createdAt.split('T')[0] >= startDate);
    const inPrev = completed.filter(o => {
      const d = o.createdAt.split('T')[0];
      return d >= prevStart && d <= prevEnd;
    });

    const sumKey = (list, fn) => list.reduce((s, x) => s + fn(x), 0);
    const pctDelta = (prev, curr) => {
      if (prev <= 0) return null;
      return Math.round(((curr - prev) / prev) * 100);
    };

    const windowRev = sumKey(inWindow, o => Number(o.total) || 0);
    const windowHpp = sumKey(inWindow, o => Number(o.totalHpp) || 0);
    const windowGp = windowRev - windowHpp;
    const windowTx = inWindow.length;
    const marginPct = windowRev > 0 ? Math.round((windowGp / windowRev) * 100) : 0;

    const prevRev = sumKey(inPrev, o => Number(o.total) || 0);
    const prevHpp = sumKey(inPrev, o => Number(o.totalHpp) || 0);
    const prevTx = inPrev.length;
    const prevMargin = prevRev > 0 ? Math.round(((prevRev - prevHpp) / prevRev) * 100) : 0;

    const dineInCount = inWindow.filter(o => o.orderType === 'Dine-in').length;
    const takeawayCount = windowTx - dineInCount;
    const prevDineIn = inPrev.filter(o => o.orderType === 'Dine-in').length;

    const payMap = { Tunai: 0, QRIS: 0, EDC: 0 };
    inWindow.forEach(o => {
      const m = o.paymentMethod;
      if (m === 'Tunai' || m === 'QRIS' || m === 'EDC') {
        payMap[m] += Number(o.total) || 0;
      } else if (m === 'Tunai+QRIS') {
        payMap.Tunai += Number(o.cashAmount) || 0;
        payMap.QRIS += Number(o.qrisAmount) || 0;
      } else if (m === 'Tunai+EDC') {
        const cash = Number(o.cashAmount) || 0;
        payMap.Tunai += cash;
        payMap.EDC += Math.max(0, (Number(o.total) || 0) - cash);
      } else {
        payMap.Tunai += Number(o.total) || 0;
      }
    });

    const prodById = new Map(products.map(p => [p.id, p]));
    const prodByName = new Map(products.map(p => [p.name.toLowerCase(), p]));
    const salesMap = new Map();

    inWindow.forEach(o => {
      (o.items || []).forEach(it => {
        const cleanName = String(it.name || '').replace(/\s*\((Ice|Hot)\)$/i, '').trim();
        const key = it.variant ? `${cleanName} (${it.variant})` : cleanName;
        const matched = (it.productId && prodById.get(it.productId))
          || prodByName.get(cleanName.toLowerCase())
          || null;
        if (!salesMap.has(key)) {
          salesMap.set(key, {
            key,
            name: key,
            baseName: cleanName,
            category: it.category || matched?.category || 'Lainnya',
            qty: 0,
            revenue: 0,
            hpp: 0,
            product: matched,
          });
        }
        const entry = salesMap.get(key);
        const q = Number(it.qty) || 0;
        const rev = Number(it.subtotal) || (Number(it.price) || 0) * q;
        const hpp = (Number(it.hpp) || 0) * q;
        entry.qty += q;
        entry.revenue += rev;
        entry.hpp += hpp;
      });
    });

    const soldMenus = Array.from(salesMap.values()).map(item => ({
      ...item,
      grossProfit: item.revenue - item.hpp,
      margin: item.revenue > 0 ? Math.round(((item.revenue - item.hpp) / item.revenue) * 100) : 0,
    }));

    return {
      windowRev,
      windowHpp,
      windowGp,
      windowTx,
      marginPct,
      dineInCount,
      takeawayCount,
      revDelta: pctDelta(prevRev, windowRev),
      txDelta: pctDelta(prevTx, windowTx),
      dineInDelta: pctDelta(prevDineIn, dineInCount),
      marginDelta: prevRev > 0 ? (marginPct - prevMargin) : null,
      payEntries: Object.entries(payMap)
        .filter(([, v]) => v > 0)
        .sort((a, b) => b[1] - a[1]),
      soldMenus,
    };
  }, [orders, products, days]);

  const modalMenuCategories = useMemo(() => {
    return [...new Set(analytics.soldMenus.map(m => m.category))].sort();
  }, [analytics.soldMenus]);

  const filteredSoldMenus = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    return analytics.soldMenus
      .filter(m => {
        if (menuCat && m.category !== menuCat) return false;
        if (q && !`${m.name} ${m.category}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (menuSort === 'revenue') return b.revenue - a.revenue;
        if (menuSort === 'profit') return b.grossProfit - a.grossProfit;
        return b.qty - a.qty || b.revenue - a.revenue;
      });
  }, [analytics.soldMenus, menuSearch, menuCat, menuSort]);

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 320 }}>
        <div className="spin" style={{ width: 28, height: 28, border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%' }} />
      </div>
    );
  }

  const kpis = [
    {
      title: `Omzet (${days} Hari)`,
      value: formatCurrency(analytics.windowRev),
      sub: `Laba kotor ${formatCurrency(Math.round(analytics.windowGp))}`,
      delta: analytics.revDelta,
      bg: 'var(--kpi-accent-bg)',
      fg: 'var(--accent)',
      icon: DollarSign,
    },
    {
      title: 'Total Pesanan',
      value: formatNumber(analytics.windowTx),
      sub: `Rata-rata ${formatCurrency(analytics.windowTx ? Math.round(analytics.windowRev / analytics.windowTx) : 0)}`,
      delta: analytics.txDelta,
      bg: 'var(--kpi-success-bg)',
      fg: 'var(--success)',
      icon: ShoppingBag,
    },
    {
      title: 'Dine-in / Makan di Tempat',
      value: formatNumber(analytics.dineInCount),
      sub: `${formatNumber(analytics.takeawayCount)} Pesanan Takeaway`,
      delta: analytics.dineInDelta,
      bg: 'var(--kpi-danger-bg)',
      fg: 'var(--danger)',
      icon: Utensils,
    },
    {
      title: 'Gross Margin Resep',
      value: `${analytics.marginPct}%`,
      sub: `Modal HPP ${formatCurrency(Math.round(analytics.windowHpp))}`,
      delta: analytics.marginDelta,
      bg: 'var(--kpi-warning-bg)',
      fg: 'var(--warning)',
      icon: TrendingUp,
    },
  ];

  const splineData = {
    labels: daily.map(d => d.label),
    datasets: [
      {
        label: 'Penjualan',
        data: daily.map(d => d.revenue),
        borderColor: '#C86428',
        borderWidth: 2.8,
        tension: 0.4,
        fill: true,
        pointRadius: days > 14 ? 2.5 : 3.5,
        pointHoverRadius: 6,
        pointBackgroundColor: '#FFFDF9',
        pointBorderColor: '#C86428',
        pointBorderWidth: 2.2,
        backgroundColor: (context) => {
          const chart = context.chart;
          const { ctx, chartArea } = chart;
          if (!chartArea) return 'rgba(200, 100, 40, 0.16)';
          const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
          gradient.addColorStop(0, 'rgba(200, 100, 40, 0.25)');
          gradient.addColorStop(1, 'rgba(200, 100, 40, 0.00)');
          return gradient;
        },
      },
    ],
  };

  const splineOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#231A15',
        titleColor: '#C9BBAE',
        bodyColor: '#FFFDF9',
        padding: 10,
        cornerRadius: 12,
        displayColors: false,
        callbacks: { label: (ctx) => 'Rp ' + formatNumber(ctx.raw) },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: {
          color: '#8D8075',
          autoSkip: false,
          maxRotation: days > 14 ? 50 : 35,
          minRotation: days > 14 ? 45 : 0,
          font: { size: days > 14 ? 9.5 : 10.5, weight: '600' },
        },
      },
      y: {
        border: { display: false },
        grid: { color: 'rgba(141, 128, 117, 0.16)' },
        ticks: {
          color: '#8D8075',
          font: { size: 11, weight: '600' },
          callback: (v) => v >= 1000000 ? `Rp ${(v / 1000000).toFixed(1)}Jt` : `Rp ${formatNumber(v / 1000)}rb`,
        },
      },
    },
  };

  const totalIncome = analytics.payEntries.reduce((s, [, v]) => s + v, 0);
  const activeSlice = hoveredMethod
    ? analytics.payEntries.find(([k]) => k === hoveredMethod)
    : null;

  const ringData = {
    labels: analytics.payEntries.map(([k]) => k),
    datasets: [{
      data: analytics.payEntries.map(([, v]) => v),
      backgroundColor: analytics.payEntries.map(([k]) => RING_COLORS[k] || '#C86428'),
      borderWidth: 0,
      borderRadius: 6,
      spacing: 3,
      hoverOffset: 6,
    }],
  };

  const topFourTrending = [...analytics.soldMenus]
    .sort((a, b) => b.qty - a.qty || b.revenue - a.revenue)
    .slice(0, 4);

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
          Ringkasan performa finansial &amp; dapur <strong style={{ color: 'var(--text)' }}>{days} hari terakhir</strong>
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
                {k.delta !== null && (
                  <span className={`cheseto-kpi-delta${k.delta < 0 ? ' neg' : ''}`}>
                    {k.delta >= 0 ? `+${k.delta}%` : `${k.delta}%`}
                  </span>
                )}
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
              <div className="card-subtitle">Tren pergerakan omzet harian kafe ({days} hari penuh)</div>
            </div>
            <button className="view-all-link" onClick={() => router.push('/laporan')}>
              Detail Laporan <ArrowRight size={14} />
            </button>
          </div>
          <div style={{ height: 245 }}>
            <Line data={splineData} options={splineOptions} />
          </div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div className="card-header" style={{ marginBottom: 4 }}>
            <div>
              <div className="card-title">Total Pemasukan</div>
              <div className="card-subtitle">Berdasarkan 3 kanal pembayaran ({days} hari)</div>
            </div>
          </div>

          <div className="cheseto-ring-stage" onMouseLeave={() => setHoveredMethod(null)}>
            <Doughnut
              data={ringData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                cutout: '73%',
                onHover: (_evt, elements) => {
                  if (elements && elements.length > 0) {
                    const idx = elements[0].index;
                    const label = analytics.payEntries[idx]?.[0] || null;
                    setHoveredMethod(label);
                  } else {
                    setHoveredMethod(null);
                  }
                },
                plugins: {
                  legend: { display: false },
                  tooltip: { enabled: false },
                },
              }}
            />
            <div className="cheseto-ring-center">
              <strong
                className="tabular"
                style={{
                  fontSize: activeSlice ? 17 : 20,
                  color: activeSlice ? (RING_COLORS[activeSlice[0]] || 'var(--text)') : 'var(--text)',
                }}
              >
                {activeSlice ? formatCompactRp(activeSlice[1]) : formatCompactRp(totalIncome)}
              </strong>
              <span>
                {activeSlice
                  ? `${activeSlice[0]} (${totalIncome > 0 ? Math.round((activeSlice[1] / totalIncome) * 100) : 0}%)`
                  : 'Semua Kanal'}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
            {analytics.payEntries.map(([method, val]) => {
              const active = hoveredMethod === method;
              return (
                <div
                  key={method}
                  onMouseEnter={() => setHoveredMethod(method)}
                  onMouseLeave={() => setHoveredMethod(null)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '5px 10px',
                    borderRadius: 10,
                    fontSize: 12,
                    cursor: 'default',
                    background: active ? 'var(--surface-subtle)' : 'transparent',
                    transition: 'background 140ms ease',
                  }}
                >
                  <span className="cheseto-legend-item">
                    <i className="cheseto-legend-dot" style={{ background: RING_COLORS[method] || '#C86428' }} />
                    <span>{method}</span>
                  </span>
                  <strong className="tabular" style={{ color: 'var(--text)' }}>{formatCurrency(val)}</strong>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="cheseto-bottom-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Menu Terpopuler (Trending)</div>
              <div className="card-subtitle">{analytics.soldMenus.length} varian menu terjual dalam {days} hari</div>
            </div>
            <button
              type="button"
              className="view-all-link"
              onClick={() => {
                setMenuSearch('');
                setMenuCat('');
                setMenuSort('qty');
                setMenuSalesOpen(true);
              }}
            >
              Lihat Semua <ArrowRight size={14} />
            </button>
          </div>
          {topFourTrending.length > 0 ? (
            <div className="cheseto-dish-grid">
              {topFourTrending.map(item => (
                <div
                  key={item.key}
                  className="cheseto-dish-item"
                  onClick={() => {
                    setMenuSearch('');
                    setMenuCat('');
                    setMenuSort('qty');
                    setMenuSalesOpen(true);
                  }}
                  style={{ cursor: 'pointer' }}
                >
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
                    <div className="cheseto-dish-meta">Terjual: {formatNumber(item.qty)}x</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{formatCurrency(item.revenue)}</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state" style={{ padding: 24 }}>
              <p>Belum ada penjualan pada periode {days} hari terakhir.</p>
            </div>
          )}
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

      {/* Modal Rekap Seluruh Menu Terjual */}
      {menuSalesOpen && (
        <div className="modal-overlay" onClick={() => setMenuSalesOpen(false)}>
          <div className="modal modal-lg" onClick={e => e.stopPropagation()} style={{ maxWidth: 820 }}>
            <div className="modal-header">
              <div>
                <div className="modal-title">Rekap Penjualan Menu ({days} Hari Terakhir)</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Menampilkan seluruh produk terjual beserta total porsi, omzet, modal HPP, dan laba kotor
                </div>
              </div>
              <button type="button" className="modal-close" onClick={() => setMenuSalesOpen(false)} aria-label="Tutup">
                <X size={15} />
              </button>
            </div>

            <div className="modal-body" style={{ paddingTop: 14 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14, alignItems: 'center' }}>
                <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
                  <Search size={14} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--text-dim)' }} />
                  <input
                    className="form-control"
                    style={{ paddingLeft: 34, height: 38 }}
                    value={menuSearch}
                    onChange={e => setMenuSearch(e.target.value)}
                    placeholder="Cari nama menu atau kategori..."
                  />
                </div>
                <select
                  className="form-control"
                  style={{ width: 150, height: 38 }}
                  value={menuCat}
                  onChange={e => setMenuCat(e.target.value)}
                >
                  <option value="">Semua Kategori</option>
                  {modalMenuCategories.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <select
                  className="form-control"
                  style={{ width: 165, height: 38 }}
                  value={menuSort}
                  onChange={e => setMenuSort(e.target.value)}
                >
                  <option value="qty">Urut: Terlaris</option>
                  <option value="revenue">Urut: Omzet Tertinggi</option>
                  <option value="profit">Urut: Laba Tertinggi</option>
                </select>
              </div>

              <div className="table-wrap" style={{ maxHeight: '55vh', overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 14 }}>
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Menu</th>
                      <th>Kategori</th>
                      <th className="num">Terjual</th>
                      <th className="num">Omzet</th>
                      <th className="num">HPP</th>
                      <th className="num">Laba Kotor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSoldMenus.map((item, idx) => (
                      <tr key={item.key}>
                        <td className="tabular" style={{ color: 'var(--text-dim)', fontWeight: 700 }}>{idx + 1}</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <img
                              src={getProductPhoto(item.product)}
                              alt={item.name}
                              style={{ width: 34, height: 34, borderRadius: 10, objectFit: 'cover', flexShrink: 0 }}
                              onError={e => { e.currentTarget.onerror = null; e.currentTarget.src = getProductRemoteFallback(item.product); }}
                            />
                            <span style={{ fontWeight: 700 }}>{item.name}</span>
                          </div>
                        </td>
                        <td><span className="badge badge-muted">{item.category}</span></td>
                        <td className="num" style={{ fontWeight: 800, color: 'var(--accent)' }}>{formatNumber(item.qty)}x</td>
                        <td className="num" style={{ fontWeight: 700 }}>{formatCurrency(item.revenue)}</td>
                        <td className="num" style={{ color: 'var(--warning)' }}>{formatCurrency(Math.round(item.hpp))}</td>
                        <td className="num" style={{ color: 'var(--success)', fontWeight: 700 }}>{formatCurrency(Math.round(item.grossProfit))}</td>
                      </tr>
                    ))}
                    {!filteredSoldMenus.length && (
                      <tr>
                        <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-dim)', padding: 28 }}>
                          Tidak ada menu terjual yang cocok dengan filter ini.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="modal-footer" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                Total tampil: <strong style={{ color: 'var(--text)' }}>{formatNumber(filteredSoldMenus.reduce((s, m) => s + m.qty, 0))} porsi</strong> · Omzet <strong style={{ color: 'var(--accent)' }}>{formatCurrency(filteredSoldMenus.reduce((s, m) => s + m.revenue, 0))}</strong>
              </div>
              <button type="button" className="btn btn-primary btn-pill btn-sm" onClick={() => setMenuSalesOpen(false)}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}