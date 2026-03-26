'use client';
import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { toast } from '@/components/Toast';
import { Save, Store, Percent, CreditCard, FileText, Database, RefreshCw } from 'lucide-react';

export default function PengaturanPage() {
  const [settings, setSettings] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => { api.getSettings().then(setSettings).catch(console.error); }, []);

  async function handleSave(e) {
    e.preventDefault(); setSaving(true);
    try { await api.updateSettings(settings); toast('Pengaturan disimpan!', 'success'); }
    catch (e) { toast(e.message, 'error'); } finally { setSaving(false); }
  }

  function handleResetData() {
    if (!confirm('⚠️ RESET SEMUA DATA?\n\nIni akan menghapus semua data (produk, bahan baku, transaksi, pelanggan) dan mengembalikan ke data default Welasih Cafe.\n\nLanjutkan?')) return;
    if (typeof window !== 'undefined') {
      // Remove initialized flag so initStore() seeds fresh data
      const keysToRemove = Object.keys(localStorage).filter(k => k.startsWith('welasih_'));
      keysToRemove.forEach(k => localStorage.removeItem(k));
      toast('Data direset. Halaman akan dimuat ulang...', 'success');
      setTimeout(() => window.location.reload(), 1200);
    }
  }

  if (!settings) return <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-muted)' }}>Memuat pengaturan...</div>;

  const Section = ({ icon: Icon, title, children }) => (
    <div className="card" style={{ marginBottom: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20, paddingBottom: 16, borderBottom: '1px solid var(--border)' }}>
        <div style={{ width: 36, height: 36, borderRadius: 8, background: 'var(--primary-light)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon size={18} /></div>
        <div className="card-title">{title}</div>
      </div>
      {children}
    </div>
  );

  return (
    <form onSubmit={handleSave}>
      <Section icon={Store} title="Informasi Bisnis">
        <div className="grid-2">
          <div className="form-group"><label className="form-label">Nama Bisnis</label><input className="form-control" value={settings.businessName} onChange={e => setSettings(s => ({...s, businessName: e.target.value}))} /></div>
          <div className="form-group"><label className="form-label">No. Telepon</label><input className="form-control" value={settings.phone} onChange={e => setSettings(s => ({...s, phone: e.target.value}))} /></div>
        </div>
        <div className="form-group"><label className="form-label">Alamat</label><textarea className="form-control" value={settings.address} onChange={e => setSettings(s => ({...s, address: e.target.value}))} /></div>
      </Section>

      <Section icon={Percent} title="Pajak & Mata Uang">
        <div className="grid-2">
          <div className="form-group">
            <label className="form-label">Tarif Pajak (%)</label>
            <input className="form-control" type="number" value={settings.taxRate} onChange={e => setSettings(s => ({...s, taxRate: Number(e.target.value)}))} min={0} max={100} />
          </div>
          <div className="form-group">
            <label className="form-label">Mata Uang</label>
            <select className="form-control" value={settings.currency} onChange={e => setSettings(s => ({...s, currency: e.target.value}))}>
              <option value="IDR">IDR — Rupiah Indonesia</option>
              <option value="USD">USD — US Dollar</option>
              <option value="MYR">MYR — Ringgit Malaysia</option>
            </select>
          </div>
        </div>
        <div style={{ background: 'rgba(6,182,212,0.1)', borderRadius: 8, padding: 12, fontSize: 13, color: 'var(--text-muted)', marginTop: 8 }}>
          💡 Pajak saat ini: <strong style={{ color: 'var(--text)' }}>{settings.taxRate}%</strong> — akan diterapkan otomatis di setiap transaksi.
        </div>
      </Section>

      <Section icon={CreditCard} title="Metode Pembayaran">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[['💵','Tunai (Cash)','Selalu aktif'],['💳','Kartu Debit/Kredit','Terminal kartu'],['📱','QRIS','GoPay, OVO, Dana, dll']].map(([icon, name, desc]) => (
            <div key={name} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '12px 16px', borderRadius: 8, background: 'var(--surface)', border: '1px solid var(--border)' }}>
              <span style={{ fontSize: 24 }}>{icon}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{name}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{desc}</div>
              </div>
              <span className="badge badge-success">Aktif</span>
            </div>
          ))}
        </div>
      </Section>

      <Section icon={FileText} title="Struk & Nota">
        <div className="form-group">
          <label className="form-label">Pesan di Footer Struk</label>
          <textarea className="form-control" value={settings.receiptFooter} onChange={e => setSettings(s => ({...s, receiptFooter: e.target.value}))} />
        </div>
      </Section>

      <Section icon={Database} title="Data Offline">
        <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>
          Aplikasi ini berjalan sepenuhnya <strong>offline</strong> menggunakan LocalStorage. Tidak ada koneksi ke server. Data semua tersimpan di perangkat ini.
        </div>
        <div style={{ padding: '12px 16px', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8 }}>
          <div style={{ fontWeight: 600, marginBottom: 6, color: 'var(--danger)' }}>⚠️ Reset Data (Berbahaya)</div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 12 }}>Menghapus semua data dan mengembalikan ke data default bahan baku & produk Welasih Cafe. Semua transaksi, pelanggan, dan karyawan akan hilang.</div>
          <button type="button" className="btn btn-danger btn-sm" onClick={handleResetData}>
            <RefreshCw size={14} /> Reset Semua Data
          </button>
        </div>
      </Section>

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button id="save-settings-btn" type="submit" className="btn btn-primary" disabled={saving}>
          <Save size={16} /> {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
        </button>
      </div>
    </form>
  );
}
