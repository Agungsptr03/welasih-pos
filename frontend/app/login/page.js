'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, setSession } from '@/lib/api';
import { toast } from '@/components/Toast';
import { DEFAULT_ROUTE, ROLE_LABEL } from '@/lib/rbac';
import { Eye, EyeOff, LogIn } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [form, setForm] = useState({ username: '', password: '' });
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.username || !form.password) { toast('Isi semua field!', 'error'); return; }
    setLoading(true);
    try {
      const res = await api.login(form);
      setSession(res.user, res.token);
      toast('Selamat datang, ' + res.user.name + '!', 'success');
      router.push(DEFAULT_ROUTE[res.user.role] || '/kasir');
    } catch (err) { toast(err.message, 'error'); }
    finally { setLoading(false); }
  }

  return (
    <div className="login-page">
      <div className="login-bg" />
      <div className="login-card">
        <div className="login-logo">
          <img src="/logo.png" alt="Welasih" className="login-logo-img" onError={e => { e.target.style.display = 'none'; }} />
          <div style={{ fontSize: 32, fontWeight: 800, color: 'var(--primary)', letterSpacing: '-1px', fontFamily: 'Georgia, serif' }}>welasih</div>
          <div className="login-logo-sub">Sistem Kasir Modern — Welasih Cafe</div>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Username</label>
            <input id="username" className="form-control" type="text" placeholder="Masukkan username"
              value={form.username} onChange={e => setForm(f => ({ ...f, username: e.target.value }))} autoComplete="username" />
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <div style={{ position: 'relative' }}>
              <input id="password" className="form-control" type={showPw ? 'text' : 'password'}
                placeholder="Masukkan password" value={form.password}
                onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                autoComplete="current-password" style={{ paddingRight: 46 }} />
              <button type="button" onClick={() => setShowPw(!showPw)}
                style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          <button id="login-btn" type="submit" className="btn btn-primary btn-block" style={{ marginTop: 8 }} disabled={loading}>
            <LogIn size={18} /> {loading ? 'Memproses...' : 'Masuk'}
          </button>
        </form>
        <div className="login-hint">
          <div className="login-hint-title">Akun Default (Offline)</div>
          <div className="login-hint-row"><span>👑 admin / password123</span><span style={{ color: 'var(--primary)' }}>Admin/Owner</span></div>
          <div className="login-hint-row"><span>🟢 kasir1 / kasir123</span><span style={{ color: 'var(--accent)' }}>Kasir</span></div>
        </div>
      </div>
    </div>
  );
}
