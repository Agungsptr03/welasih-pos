'use client';
import { useEffect, useState, useCallback, useMemo } from 'react';
import { api } from '@/lib/api';
import { toast } from '@/components/Toast';
import {
  groupQueueTicketsByStation,
  normalizeDrinkMods,
  printBarStickers,
  printKitchenTicket,
  getTicketSlaMeta,
  sortGroupedTicketsByPriority,
} from '@/lib/orderRouting';
import craft from '@/components/welasihCraft.module.css';
import { Coffee, ChevronRight, RotateCw, CheckCircle2, Printer } from 'lucide-react';

const STAGE_NEXT = {
  Menunggu: 'Diracik',
  Diracik: 'Siap Diambil',
  'Siap Diambil': 'Selesai',
};

const SLA_CARD_STYLE = {
  over: {
    background: 'var(--danger-bg)',
    borderColor: 'var(--danger-border)',
    borderTopColor: 'var(--danger)',
  },
  warn: {
    background: 'var(--warning-bg)',
    borderColor: 'rgba(245, 158, 11, 0.38)',
    borderTopColor: 'var(--warning)',
  },
  ok: {
    background: 'var(--success-bg)',
    borderColor: 'rgba(16, 185, 129, 0.34)',
    borderTopColor: 'var(--success)',
  },
  done: {
    background: 'var(--surface)',
    borderColor: 'var(--border)',
    borderTopColor: 'var(--success)',
  },
};

function formatTimer(secs) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function BaristaPage() {
  const [queue, setQueue] = useState([]);
  const [products, setProducts] = useState([]);
  const [categoryList, setCategoryList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStage, setFilterStage] = useState('active');
  const [filterStation, setFilterStation] = useState('all');
  const [settings, setSettings] = useState({});
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadQueue = useCallback(async () => {
    const [q, ps, cats] = await Promise.all([
      api.getBaristaQueue(),
      api.getProducts().catch(() => []),
      api.getCategoryList().catch(() => []),
    ]);
    setQueue(Array.isArray(q) ? q : []);
    if (Array.isArray(ps) && ps.length > 0) setProducts(ps);
    if (Array.isArray(cats)) setCategoryList(cats);
    setLoading(false);
  }, []);

  useEffect(() => {
    api.getSettings().then((s) => setSettings(s || {}));
    loadQueue();
    const poll = setInterval(loadQueue, 8000);
    const clock = setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      clearInterval(poll);
      clearInterval(clock);
    };
  }, [loadQueue]);

  async function advanceGroup(group, toStage) {
    try {
      await Promise.all(group.ticketIds.map((id) => api.advanceBaristaTicket(id, toStage)));
      await loadQueue();
      const label = toStage === 'Diracik' ? 'Diproses' : toStage;
      toast(`Tiket ${group.id} dipindah ke tahap ${label}`, 'success');
    } catch (e) {
      toast(e.message || 'Gagal memperbarui tiket', 'error');
    }
  }

  const groupedAll = useMemo(
    () => groupQueueTicketsByStation(queue, products, categoryList),
    [queue, products, categoryList]
  );

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300 }}>
        <div className="spin" style={{ width: 24, height: 24, border: '2px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%' }} />
      </div>
    );
  }

  const enableTable = !!settings.enableTableNumber;
  const stationFiltered = filterStation === 'all'
    ? groupedAll
    : groupedAll.filter((g) => g.station === filterStation);

  const counts = { Menunggu: 0, Diracik: 0, 'Siap Diambil': 0, Selesai: 0 };
  stationFiltered.forEach((g) => {
    if (counts[g.stage] != null) counts[g.stage] += 1;
  });

  const barCount = groupedAll.filter((g) => g.station === 'bar' && g.stage !== 'Selesai').length;
  const kitchenCount = groupedAll.filter((g) => g.station === 'kitchen' && g.stage !== 'Selesai').length;

  const rawDisplayed = filterStage === 'active'
    ? stationFiltered.filter((g) => g.stage !== 'Selesai')
    : filterStage === 'Selesai'
      ? stationFiltered.filter((g) => g.stage === 'Selesai').slice(0, 20)
      : stationFiltered.filter((g) => g.stage === filterStage);

  const displayed = sortGroupedTicketsByPriority(rawDisplayed, nowMs);

  return (
    <div>
      <div className={craft.kdsHeader}>
        <div>
          <h1 className={craft.kdsTitle}>
            {enableTable ? 'Antrian Bar, Dapur & Meja' : 'Antrian Bar & Dapur'}
          </h1>
          <p className={craft.kdsSubtitle}>
            Pesanan otomatis dipisah ke stasiun Bar (minuman) dan Dapur (makanan) untuk cetak stiker maupun tiket masak
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-pill btn-sm" onClick={loadQueue}>
          <RotateCw size={13} strokeWidth={1.8} /> Segarkan
        </button>
      </div>

      <div className="filter-bar" style={{ justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
        <div className="seg-tabs">
          {[
            { key: 'active', label: `Semua Aktif (${stationFiltered.filter((g) => g.stage !== 'Selesai').length})` },
            { key: 'Menunggu', label: `Menunggu (${counts.Menunggu})` },
            { key: 'Diracik', label: `Diproses (${counts.Diracik})` },
            { key: 'Siap Diambil', label: `Siap Diambil (${counts['Siap Diambil']})` },
            { key: 'Selesai', label: `Selesai (${counts.Selesai})` },
          ].map((f) => (
            <button
              key={f.key}
              type="button"
              className={`seg-tab${filterStage === f.key ? ' active' : ''}`}
              onClick={() => setFilterStage(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="seg-tabs">
          {[
            { key: 'all', label: `Semua Stasiun (${barCount + kitchenCount})` },
            { key: 'bar', label: `Bar (${barCount})` },
            { key: 'kitchen', label: `Dapur (${kitchenCount})` },
          ].map((st) => (
            <button
              key={st.key}
              type="button"
              className={`seg-tab${filterStation === st.key ? ' active' : ''}`}
              onClick={() => setFilterStation(st.key)}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {!displayed.length ? (
        <div className="card empty-state">
          <Coffee size={36} strokeWidth={1.4} />
          <p style={{ marginTop: 8 }}>Belum ada tiket pesanan pada filter ini.</p>
        </div>
      ) : (
        <div
          className="kds-grid"
          style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 14 }}
        >
          {displayed.map((group, idx) => {
            const nextStage = STAGE_NEXT[group.stage];
            const isBar = group.station === 'bar';
            const totalUnits = group.items.reduce((sum, it) => sum + it.qty, 0);
            const hasTable = enableTable && group.orderType === 'Dine-in' && group.tableTag;
            const heading = hasTable ? group.tableTag : (group.customerName || 'Tamu Umum');
            const subline = hasTable && group.customerName ? `${group.id} · ${group.customerName}` : group.id;
            const stageDisplay = group.stage === 'Diracik' ? 'Diproses' : group.stage;
            const nextActionLabel = nextStage === 'Diracik'
              ? (isBar ? 'Mulai Racik' : 'Mulai Masak')
              : nextStage === 'Selesai'
                ? 'Selesaikan'
                : nextStage;

            const sla = getTicketSlaMeta(group.paidAt, group.station, nowMs);
            const toneStyle = group.stage === 'Selesai'
              ? SLA_CARD_STYLE.done
              : (SLA_CARD_STYLE[sla.level] || SLA_CARD_STYLE.ok);

            return (
              <div
                key={group.groupKey}
                style={{
                  animationDelay: `${Math.min(idx, 9) * 25}ms`,
                  minWidth: 0,
                  overflow: 'hidden',
                  ...toneStyle,
                }}
                className={`kds-card ${craft.kdsTicketCard}`}
              >
                <div className="kds-head">
                  <div style={{ minWidth: 0 }}>
                    <div
                      className="kds-ticket"
                      style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                    >
                      {heading}
                    </div>
                    <div style={{ fontSize: 10.5, color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
                      {subline}
                    </div>
                  </div>
                  {group.stage !== 'Selesai' ? (
                    <span className={`kds-sla ${sla.level}${sla.level === 'over' ? ` ${craft.kdsOverPulse}` : ''}`}>
                      {formatTimer(sla.secs)}
                    </span>
                  ) : (
                    <span className="kds-sla ok">
                      <CheckCircle2 size={12} strokeWidth={2} /> Selesai
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                  <span className={`badge ${isBar ? 'badge-accent' : 'badge-warning'}`}>
                    {isBar ? 'BAR' : 'DAPUR'}
                  </span>
                  <span className={`badge ${group.stage === 'Menunggu' ? 'badge-muted' : group.stage === 'Diracik' ? 'badge-warning' : 'badge-success'}`}>
                    {stageDisplay}
                  </span>
                  <span className="badge badge-muted">{group.orderType}</span>
                </div>

                <div
                  className="kds-drink-box"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    background: 'var(--surface)',
                    border: '1px solid var(--border)',
                  }}
                >
                  {group.items.map((item) => {
                    const mods = isBar ? normalizeDrinkMods(item, { uppercase: true }) : [];
                    return (
                      <div key={item.id}>
                        <div className="kds-items" style={{ lineHeight: 1.35 }}>
                          <span className="tabular" style={{ fontWeight: 800, color: 'var(--accent)' }}>
                            {item.qty}x
                          </span>{' '}
                          {item.itemName}
                        </div>
                        {isBar && mods.length > 0 && (
                          <div className="kds-note">{mods.join(' · ')}</div>
                        )}
                        {item.note && (
                          <div className="kds-note" style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>
                            Catatan: {item.note}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: nextStage ? 'auto minmax(0, 1fr)' : '1fr',
                    gap: 8,
                    marginTop: 'auto',
                    paddingTop: 6,
                    alignItems: 'center',
                  }}
                >
                  <button
                    type="button"
                    className="btn btn-secondary btn-pill btn-sm"
                    style={{
                      whiteSpace: 'nowrap',
                      padding: '0 12px',
                      flexShrink: 0,
                      background: 'var(--surface)',
                    }}
                    onClick={() => {
                      const payload = {
                        id: group.orderId,
                        customerName: group.customerName || 'Tamu Umum',
                        orderType: hasTable ? group.tableTag : group.orderType,
                        items: group.items,
                      };
                      if (isBar) printBarStickers(payload);
                      else printKitchenTicket(payload);
                    }}
                  >
                    <Printer size={13} strokeWidth={1.8} />
                    <span>{isBar ? `Stiker (${totalUnits})` : 'Tiket Dapur'}</span>
                  </button>

                  {nextStage && (
                    <button
                      type="button"
                      className="btn btn-primary btn-pill btn-sm"
                      style={{ width: '100%', justifyContent: 'center', whiteSpace: 'nowrap', minWidth: 0 }}
                      onClick={() => advanceGroup(group, nextStage)}
                    >
                      <span>{nextActionLabel}</span>
                      <ChevronRight size={13} strokeWidth={2.2} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}