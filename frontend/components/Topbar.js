'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Bell, X, Sun, Moon, RotateCcw } from 'lucide-react';
import { api, getUser } from '@/lib/api';

export default function Topbar({ title, subtitle, theme, onThemeToggle, onRequestReset }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState(null);
  const [dateStr, setDateStr] = useState('');
  const [showNotif, setShowNotif] = useState(false);
  const [notifs, setNotifs] = useState([]);
  const [readCount, setReadCount] = useState(0);
  const [activeShift, setActiveShift] = useState(null);
  const notifRef = useRef(null);

  const loadStatus = useCallback(async () => {
    try {
      const u = getUser();
      setUser(u);
      const shifts = await api.getShifts();
      setActiveShift((shifts || []).find(s => s.status === 'active') || null);

      if (u?.role === 'admin') {
        const rms = await api.getRawMaterials();
        const list = [];
        const oos = (rms || []).filter(m => m.stock <= 0);
        const low = (rms || []).filter(m => m.stock > 0 && m.stock < m.minStock);
        if (oos.length) {
          list.push({
            id: 'oos',
            text: `${oos.length} bahan baku habis`,
            sub: oos.map(x => x.name).slice(0, 3).join(', '),
          });
        }
        if (low.length) {
          list.push({
            id: 'low',
            text: `${low.length} bahan baku menipis`,
            sub: low.map(x => x.name).slice(0, 3).join(', '),
          });
        }
        setNotifs(list);
      } else {
        setNotifs([]);
      }
    } catch {}
  }, []);

  useEffect(() => {
    const now = new Date();
    setDateStr(now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
    loadStatus();
    const iv = setInterval(loadStatus, 10000);
    return () => clearInterval(iv);
  }, [pathname, loadStatus]);

  useEffect(() => {
    function out(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) setShowNotif(false);
    }
    document.addEventListener('mousedown', out);
    return () => document.removeEventListener('mousedown', out);
  }, []);

  const isAdmin = user?.role === 'admin';
  const unread = Math.max(0, notifs.length - readCount);

  return (
    <header className="day-topbar">
      <div>
        <div className="day-topbar-title">{title}</div>
        <div className="day-topbar-sub">{subtitle || dateStr}</div>
      </div>

      <div className="day-topbar-right">
        {!isAdmin && activeShift && (
          <button
            type="button"
            className="pill-chip live-green"
            onClick={() => router.push('/shift')}
            title="Buka Shift Aktif"
          >
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'currentColor' }} />
            <span>Shift: {activeShift.cashierName?.split(' ')[0]}</span>
          </button>
        )}

        {onRequestReset && (
          <button type="button" className="pill-chip" onClick={onRequestReset} title="Reset Data Demo">
            <RotateCcw size={13} strokeWidth={2} />
            <span className="hide-mobile">Reset Demo</span>
          </button>
        )}

        {onThemeToggle && (
          <button type="button" className="icon-circle-btn" onClick={onThemeToggle} title="Ubah Tema Layar">
            {theme === 'dark' ? <Sun size={16} strokeWidth={1.9} /> : <Moon size={16} strokeWidth={1.9} />}
          </button>
        )}

        {isAdmin && (
          <div ref={notifRef} style={{ position: 'relative' }}>
            <button
              type="button"
              className="icon-circle-btn"
              onClick={() => {
                const next = !showNotif;
                setShowNotif(next);
                if (next) {
                  loadStatus();
                  setReadCount(notifs.length);
                }
              }}
              aria-label="Notifikasi Stok"
            >
              <Bell size={16} strokeWidth={1.9} />
              {unread > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: 7,
                    right: 8,
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: 'var(--accent)',
                    border: '2px solid var(--surface)',
                  }}
                />
              )}
            </button>

            {showNotif && (
              <div className="notif-panel">
                <div className="notif-header">
                  <span>Peringatan Stok Gudang</span>
                  <button
                    type="button"
                    className="modal-close"
                    style={{ width: 28, height: 28 }}
                    onClick={() => setShowNotif(false)}
                    aria-label="Tutup peringatan stok"
                  >
                    <X size={14} />
                  </button>
                </div>
                {notifs.length === 0 ? (
                  <div className="notif-empty">Semua stok bahan baku aman</div>
                ) : notifs.map(n => (
                  <div
                    key={n.id}
                    className="notif-item"
                    onClick={() => {
                      setShowNotif(false);
                      router.push('/inventori');
                    }}
                  >
                    <div style={{ fontSize: 13, fontWeight: 700 }}>{n.text}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>{n.sub}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}