'use client';
import { useEffect, useState, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Sidebar, { RAIL_ITEMS } from './Sidebar';
import Topbar from './Topbar';
import ToastContainer, { toast } from './Toast';
import { getUser, clearSession, api } from '@/lib/api';
import { canAccess, DEFAULT_ROUTE, ROLE_LABEL } from '@/lib/rbac';
import {
  ShieldOff, Home, ShoppingBag, Coffee, CupSoda, ReceiptText, LayoutGrid, Clock, RotateCcw, X, LogOut,
} from 'lucide-react';

const PUBLIC_ROUTES = ['/login'];

function getPageMeta(pathname, enableTableNumber) {
  const base = {
    '/dashboard':  { title: 'Welasih Coffee Resto',    subtitle: 'Ikhtisar penjualan harian, menu populer, dan stok bahan baku' },
    '/kasir':      { title: 'Kasir & Pesanan Baru',    subtitle: 'Pilih menu visual, kustomisasi cup, dan proses pembayaran instan' },
    '/barista':    { title: enableTableNumber ? 'Antrian Live & Meja' : 'Antrian Live', subtitle: 'Pantauan antrian Bar & Dapur dengan prioritas waktu tunggu' },
    '/shift':      { title: 'Shift & Laci Kasir',      subtitle: 'Rekonsiliasi uang tunai, QRIS, dan mesin EDC' },
    '/internal':   { title: 'Pemakaian Internal',      subtitle: 'Jatah staf (Staff Meal) & kalibrasi espresso dengan kontrol kuota dan BOM' },
    '/produk':     { title: 'Katalog Menu & BOM',      subtitle: 'Daftar produk, kategori, foto sajian, dan komposisi Harga Pokok Penjualan' },
    '/inventori':  { title: 'Stok Bahan Baku',         subtitle: 'Pemantauan 44 bahan baku kafe dan stock opname' },
    '/laporan':    { title: 'Riwayat & Laporan Order', subtitle: 'Jurnal transaksi selesai, void order, dan unduh CSV / cetak laporan PDF' },
    '/diskon':     { title: 'Voucer & Promosi',        subtitle: 'Program diskon otomatis dan kode promo kasir' },
    '/pelanggan':  { title: 'Member & Loyalitas',      subtitle: 'Data pelanggan tetap dan penukaran poin belanja' },
    '/karyawan':   { title: 'Tim & Hak Akses RBAC',    subtitle: 'Pengaturan staf Admin dan Kasir' },
    '/audit':      { title: 'Log Audit Keamanan',      subtitle: 'Verifikasi integritas rantai transaksi SHA-256' },
    '/pengaturan': { title: 'Pengaturan Outlet',       subtitle: 'Profil kedai, kemasan takeaway, dan catatan kaki struk' },
  };
  return base[pathname] || { title: 'Welasih Coffee POS', subtitle: '' };
}

function ForbiddenPage({ role }) {
  const router = useRouter();
  return (
    <div className="card" style={{ maxWidth: 420, margin: '60px auto', textAlign: 'center', padding: '36px 28px' }}>
      <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--danger-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
        <ShieldOff size={26} color="var(--danger)" />
      </div>
      <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 6 }}>Akses Dibatasi</div>
      <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6, marginBottom: 20 }}>
        Akun <strong>{ROLE_LABEL[role] || role}</strong> tidak memiliki izin membuka halaman manajemen ini.
      </p>
      <button className="btn btn-primary btn-pill" onClick={() => router.push(DEFAULT_ROUTE[role] || '/kasir')}>
        Kembali ke Kasir
      </button>
    </div>
  );
}

export default function AppShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState(null);
  const [theme, setTheme] = useState('light');
  const [moreSheet, setMoreSheet] = useState(false);
  const [resetModal, setResetModal] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [enableTableNumber, setEnableTableNumber] = useState(false);
  const themeTimerRef = useRef(null);

  useEffect(() => {
    const saved = localStorage.getItem('welasih_ui_theme_v3') || 'light';
    setTheme(saved);
    document.documentElement.setAttribute('data-theme', saved);
    return () => {
      if (themeTimerRef.current) clearTimeout(themeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    api.getSettings().then(s => setEnableTableNumber(!!(s && s.enableTableNumber))).catch(() => {});
  }, [pathname]);

  function toggleTheme() {
    const next = theme === 'light' ? 'dark' : 'light';
    const root = document.documentElement;
    root.classList.add('theme-transitioning');
    setTheme(next);
    localStorage.setItem('welasih_ui_theme_v3', next);
    root.setAttribute('data-theme', next);

    if (themeTimerRef.current) clearTimeout(themeTimerRef.current);
    themeTimerRef.current = setTimeout(() => {
      root.classList.remove('theme-transitioning');
    }, 450);
  }

  async function doReset() {
    setResetting(true);
    await api.resetDemoData();
    setResetModal(false);
    toast('Data demo berhasil disegarkan', 'success');
    window.location.reload();
  }

  useEffect(() => {
    const isPublic = PUBLIC_ROUTES.some(r => pathname.startsWith(r));
    const u = getUser();
    if (!isPublic && !u) router.replace('/login');
    else if (isPublic && u && pathname === '/login') router.replace(DEFAULT_ROUTE[u.role] || '/kasir');
    else { setUser(u); setReady(true); }
  }, [pathname, router]);

  useEffect(() => { setMoreSheet(false); }, [pathname]);

  const isPublic = PUBLIC_ROUTES.some(r => pathname.startsWith(r));
  if (!ready) return null;
  if (isPublic) return <><ToastContainer />{children}</>;

  const role = user?.role;
  const hasAccess = user ? canAccess(role, pathname) : false;
  const meta = getPageMeta(pathname, enableTableNumber);

  const mobileTabs = role === 'admin'
    ? [
        { icon: Home,        label: 'Home',    href: '/dashboard' },
        { icon: ShoppingBag, label: 'Kasir',   href: '/kasir' },
        { icon: Coffee,      label: 'Antrian', href: '/barista' },
        { icon: ReceiptText, label: 'Riwayat', href: '/laporan' },
      ]
    : [
        { icon: ShoppingBag, label: 'Kasir',    href: '/kasir' },
        { icon: Coffee,      label: 'Antrian',  href: '/barista' },
        { icon: Clock,       label: 'Shift',    href: '/shift' },
        { icon: CupSoda,     label: 'Internal', href: '/internal' },
      ];

  const allowedModules = RAIL_ITEMS.filter(i => !role || canAccess(role, i.href));

  return (
    <>
      <ToastContainer />
      <div className="app-shell">
        <Sidebar user={user} />
        <div className="main-area">
          <Topbar
            title={meta.title}
            subtitle={meta.subtitle}
            theme={theme}
            onThemeToggle={toggleTheme}
            onRequestReset={() => setResetModal(true)}
          />
          <main className={`page-content${pathname === '/kasir' ? ' pos-page-content' : ''}`}>
            {hasAccess ? children : <ForbiddenPage role={role} />}
          </main>

          <nav className="fummo-bottom-dock no-print" aria-label="Navigasi Mobile">
            {mobileTabs.map(t => {
              const Icon = t.icon;
              const active = pathname === t.href || pathname.startsWith(t.href + '/');
              return (
                <button key={t.href} type="button" className={`fummo-dock-btn${active ? ' active' : ''}`} onClick={() => router.push(t.href)}>
                  <Icon size={20} strokeWidth={active ? 2.3 : 1.8} />
                  <span>{t.label}</span>
                </button>
              );
            })}
            <button type="button" className={`fummo-dock-btn${moreSheet ? ' active' : ''}`} onClick={() => setMoreSheet(true)}>
              <LayoutGrid size={20} strokeWidth={1.8} />
              <span>Menu Lain</span>
            </button>
          </nav>
        </div>
      </div>

      {moreSheet && (
        <div className="mobile-rail-drawer" onClick={() => setMoreSheet(false)}>
          <div className="mobile-rail-sheet" onClick={e => e.stopPropagation()}>
            {allowedModules.map(m => {
              const Icon = m.icon;
              const active = pathname === m.href;
              return (
                <button
                  key={m.href}
                  type="button"
                  className={`rail-item${active ? ' active' : ''}`}
                  style={{ width: '100%' }}
                  onClick={() => router.push(m.href)}
                >
                  <Icon size={20} />
                  <span className="rail-item-label">{m.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              className="rail-item"
              style={{ width: '100%', color: 'var(--danger)' }}
              onClick={() => { clearSession(); router.push('/login'); }}
            >
              <LogOut size={20} />
              <span className="rail-item-label">Keluar</span>
            </button>
          </div>
        </div>
      )}

      {resetModal && (
        <div className="modal-overlay" onClick={() => !resetting && setResetModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
            <div className="modal-header">
              <div className="modal-title">Segarkan Data Demo</div>
              <button className="modal-close" onClick={() => setResetModal(false)}><X size={15} /></button>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                Kembalikan seluruh histori transaksi, stok bahan baku BOM, kategori, dan antrian ke kondisi awal demo Welasih Coffee?
              </p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary btn-pill" onClick={() => setResetModal(false)}>Batal</button>
              <button className="btn btn-primary btn-pill" onClick={doReset} disabled={resetting}>
                <RotateCcw size={14} className={resetting ? 'spin' : ''} />
                {resetting ? 'Memuat...' : 'Ya, Segarkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}