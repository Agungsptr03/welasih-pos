'use client';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import ToastContainer from './Toast';
import { getUser } from '@/lib/api';
import { canAccess, DEFAULT_ROUTE, ROLE_LABEL } from '@/lib/rbac';
import { ShieldOff } from 'lucide-react';

const PUBLIC_ROUTES = ['/login'];

const PAGE_META = {
  '/dashboard':  { title: 'Dashboard',          subtitle: 'Ringkasan performa bisnis Welasih' },
  '/kasir':      { title: 'Kasir',              subtitle: 'Mode transaksi aktif' },
  '/produk':     { title: 'Manajemen Produk',   subtitle: 'Kelola produk dan kategori' },
  '/inventori':  { title: 'Inventori Bahan Baku', subtitle: 'Monitor dan kelola stok bahan baku (BOM System)' },
  '/diskon':     { title: 'Program Diskon',     subtitle: 'Kelola promosi & diskon otomatis' },
  '/laporan':    { title: 'Laporan & Analitik', subtitle: 'Pantau performa bisnis Anda' },
  '/pelanggan':  { title: 'Pelanggan',          subtitle: 'Database & loyalitas pelanggan' },
  '/karyawan':   { title: 'Karyawan',           subtitle: 'Manajemen tim Welasih' },
  '/pengaturan': { title: 'Pengaturan',         subtitle: 'Konfigurasi bisnis' },
};

function ForbiddenPage({ role }) {
  const router = useRouter();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '60vh', gap: 16, textAlign: 'center' }}>
      <div style={{ width: 72, height: 72, borderRadius: '50%', background: 'rgba(184,64,64,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <ShieldOff size={36} color="var(--danger)" />
      </div>
      <div style={{ fontSize: 22, fontWeight: 800 }}>Akses Ditolak</div>
      <div style={{ fontSize: 14, color: 'var(--text-muted)', maxWidth: 340 }}>
        Role <strong style={{ color: 'var(--text)' }}>{ROLE_LABEL[role] || role}</strong> tidak memiliki izin untuk mengakses halaman ini.
      </div>
      <button className="btn btn-primary" onClick={() => router.push(DEFAULT_ROUTE[role] || '/kasir')} style={{ marginTop: 8 }}>
        Kembali ke halaman utama
      </button>
    </div>
  );
}

export default function AppShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const isPublic = PUBLIC_ROUTES.some(r => pathname.startsWith(r));
    const u = getUser();
    if (!isPublic && !u) { router.replace('/login'); }
    else if (isPublic && u && pathname === '/login') { router.replace(DEFAULT_ROUTE[u.role] || '/kasir'); }
    else { setUser(u); setReady(true); }
  }, [pathname]);

  // Close sidebar when route changes (mobile)
  useEffect(() => { setSidebarOpen(false); }, [pathname]);

  const isPublic = PUBLIC_ROUTES.some(r => pathname.startsWith(r));
  const meta = PAGE_META[pathname] || { title: 'Welasih POS', subtitle: '' };

  if (!ready) return null;

  if (isPublic) return <><ToastContainer />{children}</>;

  const hasAccess = user ? canAccess(user.role, pathname) : false;

  return (
    <>
      <ToastContainer />
      <div className="app-shell">
        {/* Sidebar Overlay for mobile */}
        <div
          className={`sidebar-overlay${sidebarOpen ? ' active' : ''}`}
          onClick={() => setSidebarOpen(false)}
        />
        <Sidebar user={user} mobileOpen={sidebarOpen} />
        <div className="main-area">
          <Topbar
            title={meta.title}
            subtitle={meta.subtitle}
            onHamburger={() => setSidebarOpen(v => !v)}
          />
          <main className="page-content">
            {hasAccess ? children : <ForbiddenPage role={user?.role} />}
          </main>
        </div>
      </div>
    </>
  );
}
