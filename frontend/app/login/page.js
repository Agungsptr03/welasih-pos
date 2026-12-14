'use client';
/* eslint-disable @next/next/no-img-element */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, setSession } from '@/lib/api';
import { DEFAULT_ROUTE } from '@/lib/rbac';
import { toast } from '@/components/Toast';
import craft from '@/components/welasihCraft.module.css';
import { ShieldCheck, Coffee, ArrowRight, Loader2, User, Lock, Eye, EyeOff } from 'lucide-react';

const QUICK_ROLES = [
  {
    key: 'admin',
    title: 'Manager & Owner',
    desc: 'Dashboard finansial, resep HPP & BOM, stok gudang, laporan, void & audit',
    username: 'admin',
    password: 'admin123',
    icon: ShieldCheck,
    pill: 'Admin',
  },
  {
    key: 'cashier',
    title: 'Barista & Kasir',
    desc: 'Terminal pesanan Dine-in & Takeaway, daftar member, KDS barista, & shift',
    username: 'ratna',
    password: 'kasir123',
    icon: Coffee,
    pill: 'POS Floor',
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(null);

  async function loginWith(u, p, tag) {
    if (!u || !p) {
      toast('Masukkan username dan password staf', 'warning');
      return;
    }
    setLoading(tag);
    try {
      const res = await api.login({ username: u, password: p });
      setSession(res.user, res.token);
      router.push(DEFAULT_ROUTE[res.user.role] || '/kasir');
    } catch (e) {
      toast(e.message || 'Kredensial tidak valid', 'error');
      setLoading(null);
    }
  }

  return (
    <div className={craft.loginStage}>
      <div className={craft.loginFrame}>
        <div className={craft.loginRoastPanel}>
          <img
            src="/welasih-logo.jpg"
            alt="welasih"
            className={craft.loginLogoImg}
          />
        </div>

        <div className={craft.loginPane}>
          <h1 className={craft.loginHeading}>Selamat Datang</h1>
          <p className={craft.loginSub}>
            Pilih akses simulasi instan atau masuk menggunakan akun staf bertugas.
          </p>

          <div className={craft.roleList}>
            {QUICK_ROLES.map(r => {
              const Icon = r.icon;
              const busy = loading === r.key;
              return (
                <button
                  key={r.key}
                  type="button"
                  className={craft.roleTicket}
                  onClick={() => loginWith(r.username, r.password, r.key)}
                  disabled={!!loading}
                >
                  <span className={craft.roleStamp}>
                    {busy ? <Loader2 size={19} className="spin" /> : <Icon size={20} strokeWidth={2} />}
                  </span>
                  <span className={craft.roleMeta}>
                    <span className={craft.roleTitleRow}>
                      <span className={craft.roleTitle}>{r.title}</span>
                      <span className={craft.rolePill}>{r.pill}</span>
                    </span>
                    <span className={craft.roleDesc}>{r.desc}</span>
                  </span>
                  <span className={craft.roleArrow}>
                    <ArrowRight size={15} strokeWidth={2.2} />
                  </span>
                </button>
              );
            })}
          </div>

          <div className={craft.loginDivider}>
            <span className={craft.loginDividerLine} />
            <span>MASUK AKUN STAF</span>
            <span className={craft.loginDividerLine} />
          </div>

          <form
            onSubmit={e => {
              e.preventDefault();
              loginWith(username, password, 'manual');
            }}
          >
            <div className={craft.loginFormGrid}>
              <div>
                <label className={craft.fieldLabel} htmlFor="login-username">Username</label>
                <div className={craft.inputWrap}>
                  <User size={15} className={craft.inputIcon} />
                  <input
                    id="login-username"
                    className={craft.craftInput}
                    value={username}
                    onChange={e => setUsername(e.target.value)}
                    placeholder="admin / ratna"
                    autoComplete="username"
                  />
                </div>
              </div>
              <div>
                <label className={craft.fieldLabel} htmlFor="login-password">Password</label>
                <div className={craft.inputWrap}>
                  <Lock size={15} className={craft.inputIcon} />
                  <input
                    id="login-password"
                    className={`${craft.craftInput} ${craft.craftInputPassword}`}
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Password staf"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className={craft.eyeBtn}
                    onClick={() => setShowPw(v => !v)}
                    tabIndex={-1}
                    aria-label={showPw ? 'Sembunyikan password' : 'Lihat password'}
                  >
                    {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              className={craft.submitBtn}
              disabled={!!loading}
            >
              {loading === 'manual' ? <Loader2 size={17} className="spin" /> : null}
              <span>Masuk ke Workspace</span>
              {loading !== 'manual' && <ArrowRight size={16} strokeWidth={2.2} />}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}