'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { toast } from '@/components/Toast';
import { Save } from 'lucide-react';

export default function PengaturanPage() {
  const [settings, setSettings] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.getSettings().then(data => {
      setSettings({
        takeawayPackagingFee: 2000,
        staffMealQuotaPerShift: 1,
        calibrationLimitPerShift: 3,
        ...(data || {}),
      });
    });
  }, []);

  function set(k, v) {
    setSettings(s => ({ ...s, [k]: v }));
  }

  async function save() {
    setSaving(true);
    try {
      const rawFee = Number(settings.takeawayPackagingFee);
      const safeFee = Number.isFinite(rawFee)
        ? Math.max(0, Math.min(100000, Math.round(rawFee)))
        : 2000;
      const safeMealQuota = Math.max(1, Math.min(5, parseInt(settings.staffMealQuotaPerShift, 10) || 1));
      const safeCalLimit = Math.max(1, Math.min(10, parseInt(settings.calibrationLimitPerShift, 10) || 3));

      const payload = {
        ...settings,
        takeawayPackagingFee: safeFee,
        staffMealQuotaPerShift: safeMealQuota,
        calibrationLimitPerShift: safeCalLimit,
      };
      await api.updateSettings(payload);
      setSettings(payload);
      toast('Pengaturan outlet berhasil disimpan', 'success');
    } catch (e) {
      toast(e.message, 'error');
    }
    setSaving(false);
  }

  if (!settings) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300 }}>
        <div className="spin" style={{ width: 26, height: 26, border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%' }} />
      </div>
    );
  }

  const activePackagingFee = Math.max(0, Math.min(100000, Math.round(Number(settings.takeawayPackagingFee ?? 2000) || 0)));

  return (
    <div className="grid-2" style={{ alignItems: 'start', gap: 20 }}>
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Identitas Outlet &amp; Kebijakan Operasional</div>
            <div className="card-subtitle">Perubahan langsung tampil pada pratinjau struk di sebelah kanan</div>
          </div>
          <button type="button" className="btn btn-primary btn-pill btn-sm" onClick={save} disabled={saving}>
            <Save size={14} /> {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
          </button>
        </div>

        <div className="form-group">
          <label className="form-label">Nama Kedai / Bisnis</label>
          <input className="form-control" value={settings.businessName || ''} onChange={e => set('businessName', e.target.value)} />
        </div>
        <div className="form-group">
          <label className="form-label">Alamat Lengkap</label>
          <textarea className="form-control" value={settings.address || ''} onChange={e => set('address', e.target.value)} />
        </div>
        <div className="grid-2">
          <div className="form-group">
            <label className="form-label">Nomor Telepon</label>
            <input className="form-control" value={settings.phone || ''} onChange={e => set('phone', e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">Nilai Tukar 1 Poin Member (Rp)</label>
            <input className="form-control tabular" type="number" value={settings.pointsValue || 1000} onChange={e => set('pointsValue', Number(e.target.value) || 1000)} />
          </div>
        </div>
        <div className="form-group">
          <label className="form-label">Biaya Kemasan Takeaway per Item (Cup / Box)</label>
          <input
            className="form-control tabular"
            type="number"
            min={0}
            max={100000}
            step={500}
            value={settings.takeawayPackagingFee ?? 2000}
            onChange={e => {
              const raw = e.target.value;
              if (raw === '') {
                set('takeawayPackagingFee', 0);
                return;
              }
              const parsed = Math.max(0, Math.min(100000, Math.round(Number(raw) || 0)));
              set('takeawayPackagingFee', parsed);
            }}
          />
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
            Dihitung per satuan item Takeaway (minuman Bar maupun makanan Kitchen). Isi 0 untuk menonaktifkan.
          </div>
        </div>

        <div className="grid-2">
          <div className="form-group">
            <label className="form-label">Kuota Jatah Staf (per Staf / Shift)</label>
            <input
              className="form-control tabular"
              type="number"
              min={1}
              max={5}
              value={settings.staffMealQuotaPerShift ?? 1}
              onChange={e => set('staffMealQuotaPerShift', Math.max(1, Math.min(5, parseInt(e.target.value, 10) || 1)))}
            />
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3 }}>
              Kasir dikunci otomatis sesuai batas ini.
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Batas Wajar Kalibrasi (per Shift)</label>
            <input
              className="form-control tabular"
              type="number"
              min={1}
              max={10}
              value={settings.calibrationLimitPerShift ?? 3}
              onChange={e => set('calibrationLimitPerShift', Math.max(1, Math.min(10, parseInt(e.target.value, 10) || 3)))}
            />
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3 }}>
              Di atas batas ini otomatis ditandai Anomali.
            </div>
          </div>
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Catatan Kaki Struk (Receipt Footer)</label>
          <textarea className="form-control" value={settings.receiptFooter || ''} onChange={e => set('receiptFooter', e.target.value)} />
        </div>
        <div className="form-group" style={{ marginTop: 16, marginBottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 13.5, fontWeight: 700 }}>Nomor Meja</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>Tampilkan input nomor meja pada Kasir (ganti nama panggilan/antrean)</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={!!settings.enableTableNumber}
            onClick={() => set('enableTableNumber', !settings.enableTableNumber)}
            style={{
              width: 44,
              height: 24,
              borderRadius: 12,
              border: 'none',
              cursor: 'pointer',
              background: settings.enableTableNumber ? 'var(--accent)' : 'var(--border)',
              position: 'relative',
              flexShrink: 0,
              transition: 'background 0.2s',
            }}
          >
            <span
              style={{
                position: 'absolute',
                top: 2,
                left: settings.enableTableNumber ? 22 : 2,
                width: 20,
                height: 20,
                borderRadius: '50%',
                background: '#fff',
                transition: 'left 0.2s',
              }}
            />
          </button>
        </div>
      </div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div style={{ width: '100%', marginBottom: 12 }}>
          <div className="card-title">Pratinjau Kertas Struk Thermal (58mm)</div>
          <div className="card-subtitle">Tampilan cetakan struk pelanggan secara real-time</div>
        </div>
        <div className="sticker" style={{ width: '100%', maxWidth: 330, padding: 20, lineHeight: 1.7 }}>
          <div style={{ textAlign: 'center', fontWeight: 800, fontSize: 15 }}>{settings.businessName || 'Welasih Coffee'}</div>
          <div style={{ textAlign: 'center', fontSize: 11, color: '#6E7787' }}>{settings.address}<br />Telp: {settings.phone}</div>
          <div className="sticker-line" />
          <div className="sticker-row"><span>Antrean: #014 (ORD-00014)</span><span>Takeaway</span></div>
          <div className="sticker-row"><span>Pelanggan: Kak Rina</span><span>Kasir: Ratna</span></div>
          <div className="sticker-line" />
          <div className="sticker-row"><strong>1x Welasih (Ice)</strong><strong>22.000</strong></div>
          <div style={{ fontSize: 10.5, color: '#EA580C' }}>+ Less Sugar 50%</div>
          <div className="sticker-row" style={{ marginTop: 4 }}><strong>1x Butter Croissant</strong><strong>24.000</strong></div>
          <div className="sticker-line" />
          {activePackagingFee > 0 && (
            <div className="sticker-row">
              <span>Biaya Kemasan (2x)</span>
              <span>{(activePackagingFee * 2).toLocaleString('id-ID')}</span>
            </div>
          )}
          <div className="sticker-row" style={{ fontSize: 13, fontWeight: 800 }}>
            <span>TOTAL</span>
            <span>Rp {(46000 + activePackagingFee * 2).toLocaleString('id-ID')}</span>
          </div>
          <div className="sticker-row"><span>Metode Bayar</span><span>QRIS</span></div>
          <div className="sticker-line" />
          <div style={{ textAlign: 'center', fontSize: 11, color: '#6E7787' }}>{settings.receiptFooter}</div>
        </div>
      </div>
    </div>
  );
}