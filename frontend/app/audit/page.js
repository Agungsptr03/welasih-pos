'use client';
import { useEffect, useState, useMemo } from 'react';
import { api, formatDate } from '@/lib/api';
import { verifyAuditChain } from '@/lib/posLogic';
import {
  ShieldCheck, KeyRound, Ban, FlaskConical, Tag, UserCog, ShieldAlert, Search,
  CheckCircle2, XCircle, Loader2, Utensils, Coffee, AlertTriangle, UserPlus, Pencil, Users,
} from 'lucide-react';

const EVENT_META = {
  AUTH:             { icon: KeyRound,      variant: 'badge-accent',  label: 'AUTH' },
  STAFF_CLOCK_IN:   { icon: KeyRound,      variant: 'badge-success', label: 'STAFF_CLOCK_IN' },
  ORDER_CREATED:    { icon: ShieldCheck,   variant: 'badge-info',    label: 'ORDER_CREATED' },
  ORDER_VOID:       { icon: Ban,           variant: 'badge-danger',  label: 'ORDER_VOID' },
  STOCK_OPNAME:     { icon: FlaskConical,  variant: 'badge-warning', label: 'STOCK_OPNAME' },
  STAFF_MEAL:       { icon: Utensils,      variant: 'badge-accent',  label: 'STAFF_MEAL' },
  CALIBRATION:      { icon: Coffee,        variant: 'badge-info',    label: 'CALIBRATION' },
  INTERNAL_ANOMALY: { icon: AlertTriangle, variant: 'badge-danger',  label: 'INTERNAL_ANOMALY' },
  INTERNAL_UPDATE:  { icon: Pencil,        variant: 'badge-muted',   label: 'INTERNAL_UPDATE' },
  INTERNAL_VERIFY:  { icon: CheckCircle2,  variant: 'badge-success', label: 'INTERNAL_VERIFY' },
  INTERNAL_VOID:    { icon: Ban,           variant: 'badge-danger',  label: 'INTERNAL_VOID' },
  SHIFT_ROSTER:     { icon: Users,         variant: 'badge-info',    label: 'SHIFT_ROSTER' },
  MEMBER_REGISTER:  { icon: UserPlus,      variant: 'badge-success', label: 'MEMBER_REGISTER' },
  DISCOUNT:         { icon: Tag,           variant: 'badge-info',    label: 'DISCOUNT' },
  EMPLOYEE_RBAC:    { icon: UserCog,       variant: 'badge-muted',   label: 'EMPLOYEE_RBAC' },
  RBAC_CHANGE:      { icon: UserCog,       variant: 'badge-muted',   label: 'RBAC_CHANGE' },
};

export default function AuditPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState(null);

  useEffect(() => {
    api.getAuditLogs().then(l => {
      setLogs(Array.isArray(l) ? [...l].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)) : []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => logs.filter(l => {
    if (filter !== 'all' && l.event !== filter) return false;
    if (search && !`${l.actor} ${l.details}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  }), [logs, filter, search]);

  const anomalyCount = useMemo(
    () => logs.filter(l => l.event === 'INTERNAL_ANOMALY').length,
    [logs]
  );

  async function runVerify() {
    setVerifying(true);
    setVerifyResult(null);
    const sorted = [...logs].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    const result = await verifyAuditChain(sorted);
    setVerifyResult(result);
    setVerifying(false);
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
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="badge badge-accent" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <ShieldAlert size={11} strokeWidth={1.75} /> {logs.length} entri
          </span>
          {anomalyCount > 0 && (
            <button
              type="button"
              className="badge badge-danger"
              style={{ border: 'none', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
              onClick={() => setFilter('INTERNAL_ANOMALY')}
            >
              <AlertTriangle size={11} strokeWidth={1.9} /> {anomalyCount} anomali pemakaian internal
            </button>
          )}
        </div>
        <button type="button" className="btn btn-secondary btn-pill btn-sm" onClick={runVerify} disabled={verifying}>
          {verifying ? <Loader2 size={14} strokeWidth={1.75} className="spin" /> : <ShieldCheck size={14} strokeWidth={1.75} />}
          Verifikasi Integritas Rantai Audit
        </button>
      </div>

      {verifyResult && (
        <div className="card" style={{ marginBottom: 14, borderColor: verifyResult.valid ? 'var(--success)' : 'var(--danger)', borderWidth: 1.5 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {verifyResult.valid
              ? <CheckCircle2 size={20} strokeWidth={1.75} color="var(--success)" />
              : <XCircle size={20} strokeWidth={1.75} color="var(--danger)" />}
            <div>
              <div style={{ fontWeight: 700, color: verifyResult.valid ? 'var(--success)' : 'var(--danger)', fontSize: 14 }}>
                {verifyResult.valid
                  ? `Integritas Terverifikasi (${verifyResult.checked}/${verifyResult.checked} Blok Valid)`
                  : `Integritas Gagal - ${verifyResult.reason}`}
              </div>
              {verifyResult.failing && (
                <div className="audit-hash">Blok gagal: {verifyResult.failing}</div>
              )}
              {logs.filter(l => l.entryHash).slice(0, 3).map(l => (
                <div key={l.id} className="audit-hash" style={{ marginTop: 2 }}>
                  {l.id}: {l.entryHash?.slice(0, 16)}...
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="filter-bar">
        <div className="seg-tabs">
          {[['all', 'Semua'], ...Object.keys(EVENT_META).map(k => [k, EVENT_META[k].label])].map(([v, l]) => (
            <button key={v} type="button" className={`seg-tab${filter === v ? ' active' : ''}`} onClick={() => setFilter(v)}>
              {l}
            </button>
          ))}
        </div>
        <div style={{ position: 'relative', flex: 1, minWidth: 180 }}>
          <Search size={14} strokeWidth={1.75} style={{ position: 'absolute', left: 10, top: 10, color: 'var(--text-dim)' }} />
          <input
            className="form-control"
            style={{ paddingLeft: 30 }}
            placeholder="Cari aktor atau detail..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div className="table-wrap" style={{ border: 'none', borderRadius: 0 }}>
          <table>
            <thead>
              <tr><th>Waktu</th><th>Aktor</th><th>Role</th><th>Event</th><th>Detail</th><th>Hash</th></tr>
            </thead>
            <tbody>
              {filtered.map(l => {
                const meta = EVENT_META[l.event] || { icon: ShieldCheck, variant: 'badge-muted', label: l.event };
                const Icon = meta.icon;
                return (
                  <tr key={l.id}>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                      {formatDate(l.createdAt)}
                    </td>
                    <td style={{ fontWeight: 600, fontSize: 13 }}>{l.actor}</td>
                    <td><span className="badge badge-muted">{l.role}</span></td>
                    <td>
                      <span className={`badge ${meta.variant}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Icon size={10} strokeWidth={1.75} /> {meta.label}
                      </span>
                    </td>
                    <td style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{l.details}</td>
                    <td>
                      {l.entryHash
                        ? <span className="audit-hash" title={l.entryHash}>{l.entryHash.slice(0, 8)}...</span>
                        : <span style={{ color: 'var(--text-dim)', fontSize: 11 }}>-</span>}
                    </td>
                  </tr>
                );
              })}
              {!filtered.length && (
                <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-dim)', padding: 32 }}>Tidak ada log audit</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}