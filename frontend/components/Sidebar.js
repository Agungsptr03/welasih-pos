'use client';
import { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { getUser, clearSession, api } from '@/lib/api';
import { canAccess } from '@/lib/rbac';
import { groupQueueTicketsByStation } from '@/lib/orderRouting';
import AccountProfilePopover from './AccountProfilePopover';
import {
  Home, ShoppingBag, Coffee, Clock, CupSoda, Utensils, FlaskConical,
  ReceiptText, TicketPercent, Users, ShieldCheck, Settings, LogOut, UserCog, X,
} from 'lucide-react';

export const RAIL_ITEMS = [
  { icon: Home,          label: 'Home',     href: '/dashboard' },
  { icon: ShoppingBag,   label: 'Kasir',    href: '/kasir' },
  { icon: Coffee,        label: 'Antrian',  href: '/barista', badgeKey: 'queue' },
  { icon: Clock,         label: 'Shift',    href: '/shift' },
  { icon: CupSoda,       label: 'Internal', href: '/internal', badgeKey: 'internal' },
  { icon: Utensils,      label: 'Menu',     href: '/produk' },
  { icon: FlaskConical,  label: 'Stok',     href: '/inventori', badgeKey: 'stock' },
  { icon: ReceiptText,   label: 'Riwayat',  href: '/laporan' },
  { icon: TicketPercent, label: 'Promo',    href: '/diskon' },
  { icon: Users,         label: 'Member',   href: '/pelanggan' },
  { icon: UserCog,       label: 'Staf',     href: '/karyawan' },
  { icon: ShieldCheck,   label: 'Audit',    href: '/audit' },
  { icon: Settings,      label: 'Setelan',  href: '/pengaturan' },
];

export default function Sidebar({ user: userProp }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState(userProp || null);
  const [imgErr, setImgErr] = useState(false);
  const [badges, setBadges] = useState({ queue: 0, stock: 0, internal: 0 });
  const [activeShift, setActiveShift] = useState(null);
  const [logoutModal, setLogoutModal] = useState(false);

  useEffect(() => { setUser(userProp || getUser()); }, [userProp]);

  useEffect(() => {
    async function syncCounts() {
      try {
        const u = userProp || getUser();
        const isAdmin = u?.role === 'admin';
        const [q, ps, cats, shifts, rms, usages] = await Promise.all([
          api.getBaristaQueue(),
          api.getProducts().catch(() => []),
          api.getCategoryList().catch(() => []),
          api.getShifts(),
          isAdmin ? api.getRawMaterials() : Promise.resolve([]),
          isAdmin ? api.getInternalUsages().catch(() => []) : Promise.resolve([]),
        ]);
        const currentShift = (shifts || []).find(s => s.status === 'active') || null;
        const grouped = groupQueueTicketsByStation(q || [], ps || [], cats || []);
        const activeQ = grouped.filter(g => g.stage !== 'Selesai').length;
        const lowS = isAdmin ? (rms || []).filter(m => m.stock < m.minStock).length : 0;
        const pendingAnomalies = isAdmin
          ? (usages || []).filter(
              x => x.flagged && !x.verified && x.status !== 'voided' && (!currentShift || x.shiftId === currentShift.id)
            ).length
          : 0;
        setBadges({ queue: activeQ, stock: lowS, internal: pendingAnomalies });
        setActiveShift(currentShift);
      } catch {}
    }
    syncCounts();
    const iv = setInterval(syncCounts, 8000);
    return () => clearInterval(iv);
  }, [pathname, userProp]);

  const role = user?.role;
  const visible = RAIL_ITEMS.filter(item => !role || canAccess(role, item.href));

  function confirmLogout() {
    clearSession();
    setLogoutModal(false);
    router.push('/login');
  }

  return (
    <>
      <aside className="slim-rail" aria-label="Navigasi Utama">
        <div
          className="rail-brand"
          onClick={() => router.push(role === 'admin' ? '/dashboard' : '/kasir')}
          title="Welasih Coffee POS"
        >
          {!imgErr ? (
            <img src="/welasih-logo.jpg" alt="welasih" onError={() => setImgErr(true)} />
          ) : (
            <span style={{ color: '#EFE3CA', fontWeight: 800 }}>W</span>
          )}
        </div>

        <nav className="rail-nav">
          {visible.map(item => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(item.href + '/');
            const count = item.badgeKey ? badges[item.badgeKey] : 0;
            return (
              <a
                key={item.href}
                href={item.href}
                className={`rail-item${active ? ' active' : ''}`}
                onClick={e => { e.preventDefault(); router.push(item.href); }}
              >
                <Icon size={19} strokeWidth={active ? 2.2 : 1.8} />
                <span className="rail-item-label">{item.label}</span>
                {count > 0 && <span className="rail-badge">{count}</span>}
              </a>
            );
          })}
        </nav>

        <div className="rail-footer">
          <AccountProfilePopover
            user={user}
            shiftStatus={activeShift ? `Shift aktif: ${activeShift.cashierName?.split(' ')[0]}` : ''}
            onLogout={() => setLogoutModal(true)}
          />
        </div>
      </aside>

      {logoutModal && (
        <div className="modal-overlay" onClick={() => setLogoutModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 380 }}>
            <div className="modal-header">
              <div className="modal-title">Keluar dari Aplikasi?</div>
              <button className="modal-close" onClick={() => setLogoutModal(false)}><X size={15} /></button>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                Sesi <strong>{user?.name}</strong> akan ditutup. Shift kasir yang sedang berjalan tetap tersimpan aman sampai ditutup di menu Shift.
              </p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary btn-pill" onClick={() => setLogoutModal(false)}>Batal</button>
              <button className="btn btn-danger btn-pill" onClick={confirmLogout}>
                <LogOut size={14} /> Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}