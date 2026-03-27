'use client';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { formatCurrency, getUser } from '@/lib/api';
import { toast } from '@/components/Toast';
import {
  Clock, DoorOpen, DoorClosed, Plus, Trash2, Wallet,
  ArrowLeft, LayoutDashboard, AlertTriangle
} from 'lucide-react';

const SHIFT_KEY = 'welasih_active_shift';

function formatInputRupiah(val) {
  const num = (val||'').replace(/\D/g, '');
  if (!num) return '';
  return Number(num).toLocaleString('id-ID');
}
function parseRupiah(val) {
  return Number((val || '').replace(/\D/g, '')) || 0;
}

function getShift() { try { return JSON.parse(localStorage.getItem(SHIFT_KEY) || 'null'); } catch { return null; } }
function saveShift(d) { localStorage.setItem(SHIFT_KEY, JSON.stringify(d)); }
function clearShift() { localStorage.removeItem(SHIFT_KEY); }

function getCashSalesTotal(shift) {
  if (!shift) return 0;
  try {
    const orders = JSON.parse(localStorage.getItem('welasih_orders')||'[]');
    return orders.filter(o=>o.createdAt>=shift.openedAt && o.paymentMethod==='Tunai').reduce((s,o)=>s+o.total,0);
  } catch { return 0; }
}
function getShiftTransactionCount(shift) {
  if (!shift) return 0;
  try {
    const orders = JSON.parse(localStorage.getItem('welasih_orders')||'[]');
    return orders.filter(o=>o.createdAt>=shift.openedAt).length;
  } catch { return 0; }
}
function getShiftRevenue(shift) {
  if (!shift) return 0;
  try {
    const orders = JSON.parse(localStorage.getItem('welasih_orders')||'[]');
    return orders.filter(o=>o.createdAt>=shift.openedAt).reduce((s,o)=>s+o.total,0);
  } catch { return 0; }
}

export default function ShiftPage() {
  const router = useRouter();
  const [shift, setShift] = useState(null);
  const [step, setStep] = useState('dashboard'); // dashboard | buka | tutup
  const [modalKas, setModalKas] = useState('');

  // Tutup shift state
  const [fisikCash, setFisikCash] = useState('');
  const [pettyCash, setPettyCash] = useState([]);
  const [pcDesc, setPcDesc] = useState('');
  const [pcAmount, setPcAmount] = useState('');
  const [tutupStep, setTutupStep] = useState('input'); // input | recap

  useEffect(() => {
    const s = getShift();
    setShift(s);
    if (s && s.pettyCash) setPettyCash(s.pettyCash);
  }, []);

  /* ─ Buka Shift ─*/
  function handleBukaShift(e) {
    e.preventDefault();
    const v = parseRupiah(modalKas);
    if (isNaN(v)||v<0){toast('Modal tidak valid!','error');return;}
    const ns = { modalAwal: v, openedAt: new Date().toISOString(), cashierName: getUser()?.name||'Kasir', pettyCash: [] };
    saveShift(ns); setShift(ns); setPettyCash([]);
    setStep('dashboard'); setModalKas('');
    toast(`Shift dibuka. Modal: ${formatCurrency(v)}`, 'success');
  }

  /* ─ Petty Cash — persists immediately ─*/
  function addPetty(e) {
    e.preventDefault();
    const pcVal = parseRupiah(pcAmount);
    if (!pcDesc||!pcVal||pcVal<=0){toast('Isi deskripsi & nominal!','error');return;}
    const updated = [...pettyCash, {id:Date.now(),desc:pcDesc,amount:pcVal}];
    setPettyCash(updated);
    // Save instantly to localStorage
    const updShift = {...shift, pettyCash:updated};
    saveShift(updShift); setShift(updShift);
    setPcDesc(''); setPcAmount('');
    toast('Pengeluaran ditambahkan','success');
  }
  function removePetty(id) {
    const updated = pettyCash.filter(p=>p.id!==id);
    setPettyCash(updated);
    const updShift = {...shift, pettyCash:updated};
    saveShift(updShift); setShift(updShift);
  }

  /* ─ Tutup Shift ─*/
  const cashSalesTotal = getCashSalesTotal(shift);
  const totalPetty = pettyCash.reduce((s,p) => s + (p.amount||0), 0);
  const expectedCash = shift ? shift.modalAwal + cashSalesTotal - totalPetty : 0;
  const fisik = parseRupiah(fisikCash);
  const diff = fisik - expectedCash;
  const diffAbs = Math.abs(diff);
  const diffLabel = diff===0 ? 'PAS ✅' : diff>0 ? `Lebih Rp ${formatCurrency(diffAbs)}` : `Kurang Rp ${formatCurrency(diffAbs)}`;
  const diffColor = diff===0 ? 'exact' : diff>0 ? 'surplus' : 'deficit';

  function handleTutupConfirm() {
    clearShift(); setShift(null);
    setStep('dashboard'); setTutupStep('input');
    setFisikCash(''); setPettyCash([]);
    toast(`Shift ditutup. Selisih: ${diff>=0?'+':''}${formatCurrency(diff)}`, diff===0?'success':diff>0?'info':'error');
  }

  const txCount = shift ? getShiftTransactionCount(shift) : 0;
  const revenue = shift ? getShiftRevenue(shift) : 0;

  // No shift — show Buka Shift form
  if (!shift) {
    return (
      <div style={{maxWidth:500,margin:'40px auto'}}>
        <div className="card" style={{textAlign:'center',padding:40}}>
          <div style={{fontSize:56,marginBottom:16}}>🔓</div>
          <div style={{fontSize:22,fontWeight:800,marginBottom:8}}>Buka Shift Kasir</div>
          <div style={{fontSize:14,color:'var(--text-muted)',marginBottom:24}}>Hitung uang di laci dan masukkan modal awal sebelum memulai transaksi.</div>
          <form onSubmit={handleBukaShift}>
            <div className="form-group">
              <label className="form-label">Modal Awal Laci Kasir (Rp)</label>
              <input className="form-control" type="text" inputMode="numeric" value={modalKas} onChange={e=>setModalKas(formatInputRupiah(e.target.value))} placeholder="Contoh: 500.000" style={{fontSize:20,fontWeight:700,textAlign:'right'}} autoFocus required />
            </div>
            <div style={{fontSize:12,color:'var(--text-muted)',background:'var(--surface)',borderRadius:8,padding:'10px 14px',marginBottom:20}}>💡 Modal awal digunakan untuk rekap kas saat tutup shift.</div>
            <button type="submit" className="btn btn-primary btn-block"><DoorOpen size={16}/> Buka Shift & Mulai Transaksi</button>
          </form>
        </div>
      </div>
    );
  }

  // Tutup Shift Flow
  if (step === 'tutup') {
    return (
      <div style={{maxWidth:500,margin:'40px auto'}}>
        <div className="card" style={{padding:0}}>
          <div style={{padding:'24px 28px 0',textAlign:'center'}}>
            <div style={{fontSize:48}}>🔒</div>
            <div style={{fontSize:20,fontWeight:800,color:'var(--text)',marginTop:8}}>Tutup Shift Kasir</div>
            <div style={{fontSize:13,color:'var(--text-muted)',marginTop:6}}>Hitung uang fisik di laci untuk rekonsiliasi.</div>
          </div>

          {tutupStep === 'input' ? (
            <div style={{padding:'24px 28px'}}>
              {/* Petty Cash Section */}
              <div style={{marginBottom:20}}>
                <div style={{fontSize:13,fontWeight:700,color:'var(--text)',marginBottom:10,display:'flex',alignItems:'center',gap:6}}><Wallet size={14}/> Pengeluaran Dadakan</div>
                {pettyCash.map(p=>(
                  <div key={p.id} style={{display:'flex',justifyContent:'space-between',alignItems:'center',fontSize:13,padding:'6px 0',borderBottom:'1px solid var(--border-subtle)'}}>
                    <span>{p.desc}</span>
                    <div style={{display:'flex',alignItems:'center',gap:8}}>
                      <span style={{color:'var(--danger)',fontWeight:600}}>-{formatCurrency(p.amount)}</span>
                      <button type="button" onClick={()=>removePetty(p.id)} style={{background:'none',border:'none',color:'var(--text-dim)',cursor:'pointer'}}><Trash2 size={12}/></button>
                    </div>
                  </div>
                ))}
                <form onSubmit={addPetty} style={{display:'grid',gridTemplateColumns:'1fr 120px auto',gap:6,marginTop:10,alignItems:'flex-end'}}>
                  <input className="form-control" value={pcDesc} onChange={e=>setPcDesc(e.target.value)} placeholder="Deskripsi" style={{fontSize:12}} />
                  <input className="form-control" type="text" inputMode="numeric" value={pcAmount} onChange={e=>setPcAmount(formatInputRupiah(e.target.value))} placeholder="Rp" style={{fontSize:12}} />
                  <button type="submit" className="btn btn-secondary btn-sm" style={{height:38}}><Plus size={14}/></button>
                </form>
                {totalPetty>0 && <div style={{marginTop:8,fontSize:12,color:'var(--danger)',fontWeight:700}}>Total Pengeluaran: -{formatCurrency(totalPetty)}</div>}
              </div>

              {/* Cash Count */}
              <div className="form-group">
                <label className="form-label">Total Uang Fisik di Laci (Rp)</label>
                <input className="form-control" type="text" inputMode="numeric" value={fisikCash} onChange={e=>setFisikCash(formatInputRupiah(e.target.value))} placeholder="Hitung & masukkan total uang fisik" style={{fontSize:20,fontWeight:700,textAlign:'right'}} autoFocus required />
              </div>

              <div style={{display:'flex',gap:12}}>
                <button className="btn btn-secondary" onClick={()=>{setStep('dashboard');setTutupStep('input');}} style={{flex:1}}><ArrowLeft size={14}/> Kembali</button>
                <button className="btn btn-primary" onClick={()=>setTutupStep('recap')} disabled={!fisikCash} style={{flex:1}}>Lihat Rekap →</button>
              </div>
            </div>
          ) : (
            <div style={{padding:'24px 28px'}}>
              <div className="shift-recap-row"><span className="shift-recap-label">Modal Awal</span><span className="shift-recap-value">{formatCurrency(shift.modalAwal)}</span></div>
              <div className="shift-recap-row"><span className="shift-recap-label">Penjualan Tunai</span><span className="shift-recap-value">{formatCurrency(cashSalesTotal)}</span></div>
              {totalPetty>0&&<div className="shift-recap-row"><span className="shift-recap-label">Pengeluaran</span><span className="shift-recap-value" style={{color:'var(--danger)'}}>-{formatCurrency(totalPetty)}</span></div>}
              <div className="shift-recap-row"><span className="shift-recap-label">Kas Diharapkan</span><span className="shift-recap-value" style={{fontWeight:800}}>{formatCurrency(expectedCash)}</span></div>
              <div className="shift-recap-row"><span className="shift-recap-label">Uang Fisik</span><span className="shift-recap-value">{formatCurrency(fisik)}</span></div>
              <div style={{textAlign:'center',padding:'16px 0'}}>
                <div className={`shift-recap-diff ${diffColor}`}>{diffLabel}</div>
              </div>
              <div style={{display:'flex',gap:12}}>
                <button className="btn btn-secondary" onClick={()=>setTutupStep('input')} style={{flex:1}}>← Edit</button>
                <button className="btn btn-danger" onClick={handleTutupConfirm} style={{flex:1,background:'var(--danger)',color:'white',borderColor:'var(--danger)'}}><DoorClosed size={14}/> Konfirmasi Tutup Shift</button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Dashboard — active shift
  return (
    <div style={{maxWidth:600,margin:'0 auto'}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:20}}>
        <div>
          <div style={{fontSize:14,color:'var(--text-muted)',display:'flex',alignItems:'center',gap:6}}><Clock size={14}/> Shift aktif sejak</div>
          <div style={{fontSize:18,fontWeight:700,marginTop:4}}>{new Date(shift.openedAt).toLocaleString('id-ID',{weekday:'short',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})}</div>
          <div style={{fontSize:13,color:'var(--text-muted)',marginTop:2}}>Kasir: {shift.cashierName}</div>
        </div>
        <div style={{background:'rgba(22,163,74,0.08)',color:'var(--success)',padding:'6px 14px',borderRadius:20,fontSize:12,fontWeight:700}}>● Aktif</div>
      </div>

      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:12,marginBottom:24}}>
        <div className="card" style={{textAlign:'center',padding:16}}>
          <div style={{fontSize:11,color:'var(--text-muted)',marginBottom:4}}>Modal Awal</div>
          <div style={{fontSize:18,fontWeight:800,color:'var(--primary)'}}>{formatCurrency(shift.modalAwal)}</div>
        </div>
        <div className="card" style={{textAlign:'center',padding:16}}>
          <div style={{fontSize:11,color:'var(--text-muted)',marginBottom:4}}>Transaksi</div>
          <div style={{fontSize:18,fontWeight:800}}>{txCount}</div>
        </div>
        <div className="card" style={{textAlign:'center',padding:16}}>
          <div style={{fontSize:11,color:'var(--text-muted)',marginBottom:4}}>Pendapatan</div>
          <div style={{fontSize:18,fontWeight:800,color:'var(--success)'}}>{formatCurrency(revenue)}</div>
        </div>
      </div>

      {/* Petty Cash Section */}
      <div className="card" style={{marginBottom:16}}>
        <div style={{fontSize:14,fontWeight:700,marginBottom:12,display:'flex',alignItems:'center',gap:8}}><Wallet size={16}/> Pengeluaran Dadakan (Petty Cash)</div>
        {pettyCash.length === 0 && <div style={{fontSize:13,color:'var(--text-dim)',padding:12,textAlign:'center',background:'var(--surface)',borderRadius:8}}>Belum ada pengeluaran</div>}
        {pettyCash.map(p=>(
          <div key={p.id} style={{display:'flex',justifyContent:'space-between',alignItems:'center',fontSize:13,padding:'8px 0',borderBottom:'1px solid var(--border-subtle)'}}>
            <span>{p.desc}</span>
            <div style={{display:'flex',alignItems:'center',gap:8}}>
              <span style={{color:'var(--danger)',fontWeight:600}}>-{formatCurrency(p.amount)}</span>
              <button onClick={()=>removePetty(p.id)} style={{background:'none',border:'none',color:'var(--text-dim)',cursor:'pointer'}}><Trash2 size={12}/></button>
            </div>
          </div>
        ))}
        <form onSubmit={addPetty} style={{display:'grid',gridTemplateColumns:'1fr 120px auto',gap:8,marginTop:12,alignItems:'flex-end'}}>
          <input className="form-control" value={pcDesc} onChange={e=>setPcDesc(e.target.value)} placeholder="Deskripsi pengeluaran" style={{fontSize:13}} />
          <input className="form-control" type="text" inputMode="numeric" value={pcAmount} onChange={e=>setPcAmount(formatInputRupiah(e.target.value))} placeholder="Nominal" style={{fontSize:13}} />
          <button type="submit" className="btn btn-primary btn-sm" style={{height:40}}><Plus size={14}/></button>
        </form>
        {totalPetty>0 && <div style={{marginTop:10,fontSize:13,color:'var(--danger)',fontWeight:700}}>Total: -{formatCurrency(totalPetty)}</div>}
      </div>

      {/* Actions */}
      <div style={{display:'flex',gap:12}}>
        <button className="btn btn-primary" onClick={()=>router.push('/kasir')} style={{flex:1}}><LayoutDashboard size={14}/> Ke Halaman Kasir</button>
        <button className="btn btn-danger" onClick={()=>{setStep('tutup');setTutupStep('input');}} style={{flex:1,background:'var(--danger)',color:'white',borderColor:'var(--danger)'}}><DoorClosed size={14}/> Tutup Shift</button>
      </div>
    </div>
  );
}
