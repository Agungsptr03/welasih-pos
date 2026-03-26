'use client';
import { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { getUser, clearSession } from '@/lib/api';
import { canAccess, ROLE_LABEL, ROLE_COLOR } from '@/lib/rbac';
import {
  LayoutDashboard, ShoppingCart, Package, BarChart3,
  Users, UserCog, Settings, LogOut, FlaskConical, ShieldCheck, Tag
} from 'lucide-react';

const navItems = [
  { label: 'MENU UTAMA', type: 'section' },
  { icon: LayoutDashboard, label: 'Dashboard',  href: '/dashboard' },
  { icon: ShoppingCart,   label: 'Kasir',       href: '/kasir' },
  { label: 'MANAJEMEN', type: 'section' },
  { icon: Package,        label: 'Produk',      href: '/produk' },
  { icon: FlaskConical,   label: 'Inventori BOM', href: '/inventori' },
  { icon: Tag,            label: 'Diskon',      href: '/diskon' },
  { icon: BarChart3,      label: 'Laporan',     href: '/laporan' },
  { label: 'PELANGGAN & TIM', type: 'section' },
  { icon: Users,          label: 'Pelanggan',   href: '/pelanggan' },
  { icon: UserCog,        label: 'Karyawan',    href: '/karyawan' },
  { label: 'LAINNYA', type: 'section' },
  { icon: Settings,       label: 'Pengaturan',  href: '/pengaturan' },
];

export default function Sidebar({ user: userProp, mobileOpen }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState(userProp || null);
  useEffect(() => { if (!user) setUser(getUser()); }, []);

  const role = user?.role;

  // Filter: only show accessible nav items, skip empty sections
  const visibleItems = [];
  let pendingSection = null;
  for (const item of navItems) {
    if (item.type === 'section') { pendingSection = item; continue; }
    if (!role || canAccess(role, item.href)) {
      if (pendingSection) { visibleItems.push(pendingSection); pendingSection = null; }
      visibleItems.push(item);
    }
  }

  return (
    <aside className={`sidebar${mobileOpen ? ' mobile-open' : ''}`}>
      <div className="sidebar-logo">
        <div className="brand">
          <img src="/logo.png" alt="Welasih" className="brand-logo-img" />
          <div>
            <div className="brand-name">Welasih</div>
            <div className="brand-sub">Point of Sale System</div>
          </div>
        </div>
      </div>

      <nav className="sidebar-nav">
        {visibleItems.map((item, i) => {
          if (item.type === 'section') return <div key={`s${i}`} className="nav-section-title">{item.label}</div>;
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(item.href + '/');
          return (
            <a key={item.href} href={item.href} className={`nav-item${active ? ' active' : ''}`}
              onClick={e => { e.preventDefault(); router.push(item.href); }}>
              <Icon className="nav-icon" size={18} />
              {item.label}
            </a>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        {role && (
          <div className="role-badge-bar">
            <ShieldCheck size={13} style={{ color: 'var(--text-dim)' }} />
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Role:</span>
            <span className={`role-badge ${role}`}>{ROLE_LABEL[role] || role}</span>
          </div>
        )}
        <div className="user-info" onClick={() => { clearSession(); router.push('/login'); }} title="Logout">
          <div className="user-avatar" style={{ background: ROLE_COLOR[role] || ROLE_COLOR.cashier }}>
            {user?.name?.charAt(0)?.toUpperCase() || 'U'}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="user-name">{user?.name || 'User'}</div>
            <div className="user-role">@{user?.username || '—'}</div>
          </div>
          <LogOut size={16} style={{ color: 'var(--text-dim)', flexShrink: 0 }} />
        </div>
      </div>
    </aside>
  );
}
