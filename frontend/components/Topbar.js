'use client';
import { useState, useEffect, useRef } from 'react';
import { Bell, X, Menu } from 'lucide-react';
import { api } from '@/lib/api';

function useNotifications() {
  const [notifs, setNotifs] = useState([]);

  async function build() {
    const items = [];
    try {
      // Low-stock from raw materials
      const rawMaterials = await api.getRawMaterials?.() || [];
      const lowStock = rawMaterials.filter(m => m.stock > 0 && m.stock < m.minStock);
      const outOfStock = rawMaterials.filter(m => m.stock <= 0);
      if (outOfStock.length > 0) {
        items.push({ id: 'oos', icon: '🚨', type: 'danger', text: `${outOfStock.length} bahan baku stok habis: ${outOfStock.slice(0,2).map(m=>m.name).join(', ')}${outOfStock.length>2?'...':''}`, time: 'Sekarang' });
      }
      if (lowStock.length > 0) {
        items.push({ id: 'low', icon: '⚠️', type: 'warning', text: `${lowStock.length} bahan baku stok menipis: ${lowStock.slice(0,2).map(m=>`${m.name} (${m.stock} ${m.unit})`).join(', ')}`, time: 'Sekarang' });
      }
      // Expiring discounts (expire in 3 days)
      const discounts = await api.getDiscounts?.() || [];
      const today = new Date().toISOString().split('T')[0];
      const expiringSoon = discounts.filter(d => d.isActive && d.endDate >= today && Math.ceil((new Date(d.endDate) - new Date()) / 86400000) <= 3);
      expiringSoon.forEach(d => items.push({ id: `disc-${d.id}`, icon: '🏷️', type: 'info', text: `Diskon "${d.name}" berakhir dalam ${Math.ceil((new Date(d.endDate) - new Date()) / 86400000)} hari`, time: 'Informasi' }));
      // Daily summary (if orders today)
      const orders = await api.getOrders({ limit: 100 });
      const todayOrders = orders.filter(o => o.createdAt?.startsWith(today));
      if (todayOrders.length > 0) {
        const revenue = todayOrders.reduce((s, o) => s + o.total, 0);
        items.push({ id: 'today', icon: '📊', type: 'success', text: `Hari ini: ${todayOrders.length} transaksi, total Rp ${revenue.toLocaleString('id-ID')}`, time: 'Laporan Harian' });
      }
    } catch (e) { /* silent */ }
    return items;
  }

  useEffect(() => {
    build().then(setNotifs);
    const iv = setInterval(() => build().then(setNotifs), 60000);
    return () => clearInterval(iv);
  }, []);

  return [notifs, setNotifs];
}

export default function Topbar({ title, subtitle, onHamburger }) {
  const [time, setTime] = useState('');
  const [showNotif, setShowNotif] = useState(false);
  const [readCount, setReadCount] = useState(0); // count of notifs already "read"
  const notifRef = useRef(null);
  const [notifications, setNotifications] = useNotifications();

  useEffect(() => {
    function tick() {
      const now = new Date();
      setTime(now.toLocaleDateString('id-ID', { weekday:'long', day:'numeric', month:'long', year:'numeric' }) + ' pukul ' + now.toLocaleTimeString('id-ID', { hour:'2-digit', minute:'2-digit' }));
    }
    tick();
    const iv = setInterval(tick, 30000);
    return () => clearInterval(iv);
  }, []);

  useEffect(() => {
    function handleClick(e) { if (notifRef.current && !notifRef.current.contains(e.target)) setShowNotif(false); }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  // When new notifications come in beyond what was read, bump the unread count
  useEffect(() => {
    // if notifications shrink (e.g. read), reset readCount accordingly
    if (readCount > notifications.length) setReadCount(notifications.length);
  }, [notifications]);

  // Unread = total notifs minus ones that were "read" by opening the panel
  const unread = Math.max(0, notifications.length - readCount);

  function handleBellClick() {
    const next = !showNotif;
    setShowNotif(next);
    if (next) {
      // Mark all as read when panel opens
      setReadCount(notifications.length);
    }
  }

  return (
    <div className="topbar">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {/* Hamburger — only visible on mobile via CSS */}
        <button className="hamburger-btn" onClick={onHamburger} id="hamburger-btn" aria-label="Toggle menu">
          <Menu size={20} />
        </button>
        <div>
          <div className="page-title">{title}</div>
          <div className="breadcrumb">{subtitle}</div>
        </div>
      </div>
      <div className="topbar-right">
        <span className="topbar-time">{time}</span>

        <div ref={notifRef} style={{ position: 'relative' }}>
          <button className="topbar-btn" id="notif-btn" onClick={handleBellClick} title={`${unread} notifikasi`}>
            <Bell size={18} />
            {unread > 0 && <span className="notif-count">{unread > 9 ? '9+' : unread}</span>}
          </button>

          {showNotif && (
            <div className="notif-panel">
              <div className="notif-header">
                <div className="notif-header-title">🔔 Notifikasi</div>
                <button onClick={() => setShowNotif(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}><X size={16} /></button>
              </div>
              {notifications.length === 0
                ? <div className="notif-empty">✅ Semua baik-baik saja!</div>
                : notifications.map(n => (
                  <div key={n.id} className="notif-item">
                    <div className="notif-icon">{n.icon}</div>
                    <div>
                      <div className="notif-text">{n.text}</div>
                      <div className="notif-time">{n.time}</div>
                    </div>
                  </div>
                ))}
              <div style={{ padding: '12px 20px', textAlign: 'center', fontSize: 12, color: 'var(--text-dim)', borderTop: '1px solid var(--border)' }}>
                Diperbarui otomatis setiap menit
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
