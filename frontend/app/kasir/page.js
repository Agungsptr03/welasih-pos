'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { api, formatCurrency, CATEGORY_EMOJI, getUser } from '@/lib/api';
import { rawMaterialsStore } from '@/lib/store';
import { toast } from '@/components/Toast';
import {
  Search, ShoppingCart, Minus, Plus, Trash2, X, Printer,
  UserCheck, Star, FlaskConical, Clock, DoorOpen, DoorClosed,
  Thermometer, Snowflake, BookMarked, List, LayoutDashboard,
  Wallet, SplitSquareHorizontal, Bike, UtensilsCrossed, Package2
} from 'lucide-react';

const POINTS_VALUE = 1000;
const POINTS_RATE  = 10000;
const SHIFT_KEY = 'welasih_active_shift';
const HELD_KEY  = 'welasih_held_orders';
const GOFOOD_SURCHARGE = 0.20;

/* ─ Rupiah input helpers ─*/
function formatInputRupiah(val) {
  const num = val.replace(/\D/g, '');
  if (!num) return '';
  return Number(num).toLocaleString('id-ID');
}
function parseRupiah(val) {
  return Number((val || '').replace(/\D/g, '')) || 0;
}

/* ─ discount helpers ─*/
function getApplicableDiscounts(product, discounts, isMember) {
  const today = new Date().toISOString().split('T')[0];
  return discounts.filter(d =>
    d.isActive && d.startDate <= today && d.endDate >= today &&
    (!d.memberOnly || isMember) &&
    (d.productIds.length === 0 || d.productIds.includes(product.id))
  );
}
function calcBestDiscount(product, discounts, isMember) {
  const apps = getApplicableDiscounts(product, discounts, isMember);
  if (!apps.length) return { amount: 0, label: null };
  const best = apps.reduce((a, b) => {
    const aA = a.type === 'percent' ? product.price * a.value / 100 : Math.min(a.value, product.price);
    const bA = b.type === 'percent' ? product.price * b.value / 100 : Math.min(b.value, product.price);
    return bA > aA ? b : a;
  });
  const amount = best.type === 'percent' ? Math.round(product.price * best.value / 100) : Math.min(best.value, product.price);
  return { amount, label: best.type === 'percent' ? `${best.value}%` : formatCurrency(best.value), name: best.name, memberOnly: best.memberOnly };
}
function canMakeProduct(product, variantRecipe) {
  const recipe = variantRecipe || product.recipe;
  if (!recipe || recipe.length === 0) return true;
  const { ok } = rawMaterialsStore.checkRecipe(recipe, 1);
  return ok;
}

/* ─ Shift helpers ─*/
function getShift() { try { return JSON.parse(localStorage.getItem(SHIFT_KEY) || 'null'); } catch { return null; } }
function saveShift(d) { localStorage.setItem(SHIFT_KEY, JSON.stringify(d)); }
function clearShift() { localStorage.removeItem(SHIFT_KEY); }
function getHeld() { try { return JSON.parse(localStorage.getItem(HELD_KEY) || '[]'); } catch { return []; } }
function saveHeld(d) { localStorage.setItem(HELD_KEY, JSON.stringify(d)); }

/* ─ BukaShiftModal ─*/
function BukaShiftModal({ onConfirm }) {
  const [modalKas, setModalKas] = useState('');
  return (
    <div className="shift-modal-overlay">
      <div className="shift-modal">
        <div className="shift-modal-header">
          <span className="shift-modal-icon">🔓</span>
          <div className="shift-modal-title">Buka Shift Kasir</div>
          <div className="shift-modal-sub">Hitung uang di laci dan masukkan modal awal sebelum memulai transaksi.</div>
        </div>
        <form onSubmit={e => { e.preventDefault(); const v = parseRupiah(modalKas); if (isNaN(v)||v<0){toast('Modal tidak valid!','error');return;} onConfirm(v); }}>
          <div className="shift-modal-body">
            <div className="form-group">
              <label className="form-label">Modal Awal Laci Kasir (Rp)</label>
              <input className="form-control" type="text" inputMode="numeric" value={modalKas} onChange={e=>setModalKas(formatInputRupiah(e.target.value))} placeholder="Contoh: 500.000" style={{fontSize:20,fontWeight:700,textAlign:'right'}} autoFocus required />
            </div>
            <div style={{fontSize:12,color:'var(--text-muted)',background:'var(--surface)',borderRadius:8,padding:'10px 14px'}}>💡 Modal awal digunakan untuk rekap kas saat tutup shift.</div>
          </div>
          <div className="shift-modal-footer">
            <button type="submit" className="btn btn-primary btn-block"><DoorOpen size={16}/> Buka Shift & Mulai Transaksi</button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ─ TutupShiftModal with Petty Cash ─*/
function TutupShiftModal({ shift, cashSalesTotal, onClose, onConfirm }) {
  const [step, setStep] = useState('input');
  const [fisikCash, setFisikCash] = useState('');
  const [pettyCash, setPettyCash] = useState(shift.pettyCash || []);
  const [pcDesc, setPcDesc] = useState('');
  const [pcAmount, setPcAmount] = useState('');

  const totalPetty = pettyCash.reduce((s,p) => s + (p.amount||0), 0);
  const expectedCash = shift.modalAwal + cashSalesTotal - totalPetty;
  const fisik = parseRupiah(fisikCash);
  const diff = fisik - expectedCash;
  const diffAbs = Math.abs(diff);
  const diffLabel = diff===0 ? 'PAS ✅' : diff>0 ? `Lebih Rp ${formatCurrency(diffAbs)}` : `Kurang Rp ${formatCurrency(diffAbs)}`;
  const diffClass = diff===0 ? 'exact' : diff>0 ? 'surplus' : 'deficit';
  const shiftDuration = shift.openedAt ? Math.round((Date.now()-new Date(shift.openedAt).getTime())/60000) : 0;

  function addPetty(e) {
    e.preventDefault();
    const pcVal = parseRupiah(pcAmount);
    if (!pcDesc||!pcVal||pcVal<=0){toast('Isi deskripsi & nominal!','error');return;}
    const updated = [...pettyCash, {id:Date.now(),desc:pcDesc,amount:pcVal}];
    setPettyCash(updated);
    const updShift = {...shift, pettyCash:updated};
    saveShift(updShift);
    setPcDesc(''); setPcAmount('');
  }

  return (
    <div className="shift-modal-overlay">
      <div className="shift-modal" style={{maxWidth:500}}>
        {step==='input' ? (
          <>
            <div className="shift-modal-header">
              <span className="shift-modal-icon">🔐</span>
              <div className="shift-modal-title">Tutup Shift</div>
              <div className="shift-modal-sub">Catat pengeluaran & hitung kas sebelum tutup.</div>
            </div>
            <div className="shift-modal-body">
              {/* Petty Cash */}
              <div style={{marginBottom:16,background:'var(--surface)',borderRadius:10,padding:14}}>
                <div style={{fontWeight:700,fontSize:13,marginBottom:10,display:'flex',alignItems:'center',gap:6}}><Wallet size={14}/> Pengeluaran Dadakan</div>
                {pettyCash.length>0 && pettyCash.map(p=>(
                  <div key={p.id} style={{display:'flex',justifyContent:'space-between',fontSize:12,marginBottom:4,color:'var(--text-muted)'}}>
                    <span>• {p.desc}</span><span style={{color:'var(--danger)',fontWeight:700}}>-{formatCurrency(p.amount)}</span>
                  </div>
                ))}
                <form onSubmit={addPetty} style={{display:'grid',gridTemplateColumns:'1fr 120px auto',gap:6,marginTop:8,alignItems:'flex-end'}}>
                  <input className="form-control" value={pcDesc} onChange={e=>setPcDesc(e.target.value)} placeholder="Deskripsi" style={{fontSize:12}} />
                  <input className="form-control" type="text" inputMode="numeric" value={pcAmount} onChange={e=>setPcAmount(formatInputRupiah(e.target.value))} placeholder="Rp" style={{fontSize:12}} />
                  <button type="submit" className="btn btn-secondary btn-sm" style={{height:38}}><Plus size={14}/></button>
                </form>
                {totalPetty>0 && <div style={{marginTop:8,fontSize:12,color:'var(--danger)',fontWeight:700}}>Total Pengeluaran: -{formatCurrency(totalPetty)}</div>}
              </div>
              <div className="form-group">
                <label className="form-label">Total Uang Fisik di Laci (Rp)</label>
                <input className="form-control" type="text" inputMode="numeric" value={fisikCash} onChange={e=>setFisikCash(formatInputRupiah(e.target.value))} placeholder="Hitung & masukkan total uang fisik" style={{fontSize:20,fontWeight:700,textAlign:'right'}} autoFocus required />
              </div>
            </div>
            <div className="shift-modal-footer">
              <button type="button" className="btn btn-secondary" style={{flex:1}} onClick={onClose}>Batal</button>
              <button type="button" className="btn btn-primary" style={{flex:2}} onClick={()=>{ if(!fisikCash)return; setStep('recap'); }}>Lihat Rekap</button>
            </div>
          </>
        ) : (
          <>
            <div className="shift-modal-header">
              <span className="shift-modal-icon">📊</span>
              <div className="shift-modal-title">Rekap Tutup Shift</div>
              <div className="shift-modal-sub">Durasi shift: {shiftDuration} menit</div>
            </div>
            <div className="shift-modal-body">
              <div className="shift-recap-row"><span className="shift-recap-label">Modal Awal</span><span className="shift-recap-value">{formatCurrency(shift.modalAwal)}</span></div>
              <div className="shift-recap-row"><span className="shift-recap-label">Penjualan Tunai</span><span className="shift-recap-value" style={{color:'var(--success)'}}>+{formatCurrency(cashSalesTotal)}</span></div>
              {totalPetty>0 && <div className="shift-recap-row"><span className="shift-recap-label">Pengeluaran Dadakan</span><span className="shift-recap-value" style={{color:'var(--danger)'}}>-{formatCurrency(totalPetty)}</span></div>}
              <div className="shift-recap-row" style={{borderTop:'2px solid var(--border)',marginTop:8,paddingTop:12}}>
                <span className="shift-recap-label" style={{fontWeight:700,color:'var(--text)'}}>Kas Seharusnya</span>
                <span className="shift-recap-value" style={{color:'var(--primary)',fontSize:18}}>{formatCurrency(expectedCash)}</span>
              </div>
              <div className="shift-recap-row"><span className="shift-recap-label">Uang Fisik (Kasir)</span><span className="shift-recap-value">{formatCurrency(fisik)}</span></div>
              <div style={{marginTop:16,background:'var(--surface)',borderRadius:10,padding:16,textAlign:'center'}}>
                <div style={{fontSize:12,color:'var(--text-muted)',marginBottom:8}}>SELISIH KAS</div>
                <div className={`shift-recap-diff ${diffClass}`}>{diffLabel}</div>
              </div>
              {diff!==0 && <div style={{marginTop:12,fontSize:12,color:'var(--text-muted)',background:'var(--surface)',borderRadius:8,padding:'10px 14px'}}>{diff<0 ? '⚠️ Kas kurang. Laporkan ke supervisor.' : '💡 Kas lebih. Setor selisih ke supervisor.'}</div>}
            </div>
            <div className="shift-modal-footer">
              <button className="btn btn-secondary" style={{flex:1}} onClick={()=>setStep('input')}>← Kembali</button>
              <button className="btn btn-primary" style={{flex:2}} onClick={()=>onConfirm({fisik,expectedCash,diff,pettyCash})}><DoorClosed size={16}/> Tutup Shift</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ─ ShiftDashboardModal ─*/
function ShiftDashboardModal({ shift, cashSalesTotal, totalTransactions, onClose, onTutup }) {
  const shiftDur = shift.openedAt ? Math.round((Date.now()-new Date(shift.openedAt).getTime())/60000) : 0;
  const pettyCash = shift.pettyCash||[];
  const totalPetty = pettyCash.reduce((s,p)=>s+(p.amount||0),0);
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{maxWidth:460}} onClick={e=>e.stopPropagation()}>
        <div className="modal-header"><div className="modal-title"><LayoutDashboard size={16} style={{verticalAlign:'middle',marginRight:8}}/>Manajemen Shift</div><button className="modal-close" onClick={onClose}><X size={16}/></button></div>
        <div className="modal-body">
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12,marginBottom:16}}>
            {[
              ['👤 Kasir',shift.cashierName||'—'],
              ['⏱️ Durasi',`${shiftDur} menit`],
              ['💰 Modal Awal',formatCurrency(shift.modalAwal)],
              ['🧾 Transaksi',`${totalTransactions} order`],
              ['📈 Penjualan Tunai',formatCurrency(cashSalesTotal)],
              ['💸 Pengeluaran',`-${formatCurrency(totalPetty)}`],
            ].map(([l,v])=>(
              <div key={l} style={{background:'var(--surface)',borderRadius:8,padding:'10px 14px'}}>
                <div style={{fontSize:11,color:'var(--text-muted)'}}>{l}</div>
                <div style={{fontWeight:700,fontSize:15,marginTop:2}}>{v}</div>
              </div>
            ))}
          </div>
          <div style={{fontSize:12,color:'var(--text-muted)',marginBottom:4,fontWeight:600}}>Mulai Shift:</div>
          <div style={{fontSize:13,marginBottom:16}}>{shift.openedAt ? new Date(shift.openedAt).toLocaleString('id-ID') : '—'}</div>
          {pettyCash.length>0 && (
            <div style={{background:'var(--surface)',borderRadius:8,padding:12}}>
              <div style={{fontWeight:700,fontSize:12,marginBottom:8}}>Pengeluaran Dadakan:</div>
              {pettyCash.map(p=>(
                <div key={p.id} style={{display:'flex',justifyContent:'space-between',fontSize:12,marginBottom:4}}>
                  <span>{p.desc}</span><span style={{color:'var(--danger)',fontWeight:600}}>-{formatCurrency(p.amount)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Tutup</button>
          <button className="btn btn-danger" onClick={onTutup}><DoorClosed size={14}/> Tutup Shift</button>
        </div>
      </div>
    </div>
  );
}

/* ─ VariantModal ─*/
function VariantModal({ product, onSelect, onClose }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{maxWidth:380}} onClick={e=>e.stopPropagation()}>
        <div className="modal-header"><div className="modal-title">{CATEGORY_EMOJI[product.category]||'☕'} {product.name}</div><button className="modal-close" onClick={onClose}><X size={16}/></button></div>
        <div className="modal-body">
          <p style={{fontSize:13,color:'var(--text-muted)',marginBottom:16}}>Pilih varian minuman:</p>
          <div className="variant-grid">
            {product.variants.map(v=>(
              <button key={v.name} className="variant-btn" onClick={()=>onSelect(v)}>
                <span className="variant-icon">{v.name==='Hot'?'☕':'🧊'}</span>
                <div className="variant-name">{v.name}</div>
                <div className="variant-price">{formatCurrency(v.price)}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─ ModifierModal ─*/
function ModifierModal({ product, variant, onConfirm, onClose }) {
  const modifiers = product.modifiers || [];
  const [selected, setSelected] = useState([]);
  function toggle(mod) {
    setSelected(prev => prev.find(m=>m.id===mod.id) ? prev.filter(m=>m.id!==mod.id) : [...prev, mod]);
  }
  const basePrice = variant ? variant.price : product.price;
  const modTotal = selected.reduce((s,m)=>s+(m.priceAdj||0),0);
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{maxWidth:420}} onClick={e=>e.stopPropagation()}>
        <div className="modal-header"><div className="modal-title">✨ Kustomisasi — {variant?`${product.name} (${variant.name})`:product.name}</div><button className="modal-close" onClick={onClose}><X size={16}/></button></div>
        <div className="modal-body">
          <p style={{fontSize:13,color:'var(--text-muted)',marginBottom:12}}>Pilih modifier (opsional):</p>
          <div style={{display:'flex',flexDirection:'column',gap:8}}>
            {modifiers.map(mod=>{
              const isOn = !!selected.find(m=>m.id===mod.id);
              return (
                <button key={mod.id} onClick={()=>toggle(mod)} style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'12px 16px',borderRadius:10,border:`2px solid ${isOn?'var(--primary)':'var(--border)'}`,background:isOn?'var(--primary-light)':'var(--surface)',cursor:'pointer',transition:'all 0.2s'}}>
                  <span style={{fontWeight:600,color:isOn?'var(--primary)':'var(--text)'}}>{mod.name}</span>
                  <span style={{fontSize:13,color:isOn?'var(--primary)':'var(--text-muted)',fontWeight:700}}>{mod.priceAdj>0?`+${formatCurrency(mod.priceAdj)}`:mod.priceAdj<0?`-${formatCurrency(Math.abs(mod.priceAdj))}`:'Gratis'}</span>
                </button>
              );
            })}
          </div>
          <div style={{marginTop:16,padding:'12px 16px',background:'var(--surface)',borderRadius:8,display:'flex',justifyContent:'space-between',fontWeight:700}}>
            <span>Total Harga:</span><span style={{color:'var(--primary)',fontSize:18}}>{formatCurrency(basePrice+modTotal)}</span>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={()=>onConfirm([])}>Lewati</button>
          <button className="btn btn-primary" onClick={()=>onConfirm(selected)}>Tambah ke Keranjang</button>
        </div>
      </div>
    </div>
  );
}

/* ─ SplitPaymentModal ─*/
function SplitPaymentModal({ total, onConfirm, onClose }) {
  const [splits, setSplits] = useState([{method:'Tunai',amount:''}]);
  const paid = splits.reduce((s,p)=>s+(parseFloat(p.amount)||0),0);
  const remaining = total - paid;
  function addSplit() { setSplits(prev=>[...prev,{method:'QRIS',amount:''}]); }
  function updateSplit(i,field,val) { setSplits(prev=>prev.map((s,idx)=>idx===i?{...s,[field]:val}:s)); }
  function removeSplit(i) { if(splits.length>1) setSplits(prev=>prev.filter((_,idx)=>idx!==i)); }
  function handleConfirm() {
    if(Math.abs(remaining)>1){toast(`Kurang ${formatCurrency(remaining)} untuk memenuhi total!`,'error');return;}
    onConfirm(splits);
  }
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e=>e.stopPropagation()}>
        <div className="modal-header"><div className="modal-title"><SplitSquareHorizontal size={16} style={{verticalAlign:'middle',marginRight:8}}/>Split Payment</div><button className="modal-close" onClick={onClose}><X size={16}/></button></div>
        <div className="modal-body">
          <div style={{background:'var(--surface)',borderRadius:8,padding:14,marginBottom:16,display:'flex',justifyContent:'space-between',alignItems:'center'}}>
            <span style={{color:'var(--text-muted)'}}>Total Tagihan</span>
            <span style={{fontWeight:800,fontSize:22,color:'var(--primary)'}}>{formatCurrency(total)}</span>
          </div>
          {splits.map((sp,i)=>(
            <div key={i} style={{display:'grid',gridTemplateColumns:'140px 1fr auto',gap:8,marginBottom:10,alignItems:'flex-end'}}>
              <div className="form-group" style={{marginBottom:0}}>
                <label className="form-label">Metode</label>
                <select className="form-control" value={sp.method} onChange={e=>updateSplit(i,'method',e.target.value)}>
                  {['Tunai','Kartu','QRIS'].map(m=><option key={m}>{m}</option>)}
                </select>
              </div>
              <div className="form-group" style={{marginBottom:0}}>
                <label className="form-label">Jumlah (Rp)</label>
                <input className="form-control" type="number" value={sp.amount} onChange={e=>updateSplit(i,'amount',e.target.value)} placeholder="0" min={0} />
              </div>
              <button onClick={()=>removeSplit(i)} style={{background:'none',border:'none',color:'var(--danger)',cursor:'pointer',padding:8,marginBottom:1}}><X size={16}/></button>
            </div>
          ))}
          <button onClick={addSplit} className="btn btn-secondary btn-sm" style={{marginBottom:16}}><Plus size={14}/> Tambah Metode</button>
          <div style={{padding:'12px 16px',background:Math.abs(remaining)<1?'rgba(90,138,60,0.1)':'rgba(184,64,64,0.1)',borderRadius:8,display:'flex',justifyContent:'space-between',fontWeight:700}}>
            <span>Sisa:</span><span style={{color:Math.abs(remaining)<1?'var(--success)':'var(--danger)'}}>{formatCurrency(Math.abs(remaining))} {remaining>1?'kurang':remaining<-1?'lebih':'PAS ✅'}</span>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Batal</button>
          <button className="btn btn-primary" onClick={handleConfirm} disabled={Math.abs(remaining)>1}>✓ Konfirmasi</button>
        </div>
      </div>
    </div>
  );
}

/* ─ HoldOrderModal ─*/
function HoldOrderModal({ cart, orderType, onConfirm, onClose }) {
  const [name, setName] = useState('');
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{maxWidth:380}} onClick={e=>e.stopPropagation()}>
        <div className="modal-header"><div className="modal-title"><BookMarked size={16} style={{verticalAlign:'middle',marginRight:8}}/>Simpan Tagihan</div><button className="modal-close" onClick={onClose}><X size={16}/></button></div>
        <div className="modal-body">
          <p style={{fontSize:13,color:'var(--text-muted)',marginBottom:16}}>Masukkan nama pelanggan untuk menyimpan tagihan ini:</p>
          <div className="form-group">
            <label className="form-label">Nama Pelanggan / Meja</label>
            <input className="form-control" value={name} onChange={e=>setName(e.target.value)} placeholder="Contoh: Meja 3, Ahmad, dll." autoFocus />
          </div>
          <div style={{background:'var(--surface)',borderRadius:8,padding:12,fontSize:13,color:'var(--text-muted)'}}>
            🛒 {cart.length} item · Tipe: {orderType}
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Batal</button>
          <button className="btn btn-primary" onClick={()=>{ if(!name.trim()){toast('Masukkan nama!','error');return;} onConfirm(name.trim()); }}>Simpan</button>
        </div>
      </div>
    </div>
  );
}

/* ─ RecallOrderModal ─*/
function RecallOrderModal({ held, onRecall, onDelete, onClose }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{maxWidth:440}} onClick={e=>e.stopPropagation()}>
        <div className="modal-header"><div className="modal-title"><List size={16} style={{verticalAlign:'middle',marginRight:8}}/>Daftar Tagihan Tersimpan</div><button className="modal-close" onClick={onClose}><X size={16}/></button></div>
        <div className="modal-body">
          {held.length===0
            ? <div style={{textAlign:'center',padding:24,color:'var(--text-dim)'}}>Tidak ada tagihan tersimpan.</div>
            : held.map(h=>(
              <div key={h.id} style={{background:'var(--surface)',borderRadius:10,padding:14,marginBottom:10}}>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
                  <div>
                    <div style={{fontWeight:700}}>{h.customerName}</div>
                    <div style={{fontSize:11,color:'var(--text-muted)'}}>{new Date(h.savedAt).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})} · {h.orderType} · {h.cart.length} item</div>
                  </div>
                  <div style={{fontWeight:800,color:'var(--primary)'}}>{formatCurrency(h.cart.reduce((s,i)=>s+i.subtotal,0))}</div>
                </div>
                <div style={{display:'flex',gap:8}}>
                  <button className="btn btn-primary btn-sm" style={{flex:1}} onClick={()=>onRecall(h)}>Lanjutkan →</button>
                  <button className="btn btn-danger btn-sm btn-icon" onClick={()=>onDelete(h.id)}><Trash2 size={13}/></button>
                </div>
              </div>
            ))
          }
        </div>
        <div className="modal-footer"><button className="btn btn-secondary" onClick={onClose}>Tutup</button></div>
      </div>
    </div>
  );
}

/* ─ Main KasirPage ─*/
export default function KasirPage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [discounts, setDiscounts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerSearch, setCustomerSearch] = useState('');
  const [showCustomerDrop, setShowCustomerDrop] = useState(false);
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('Semua');
  const [cart, setCart] = useState([]);
  const [orderType, setOrderType] = useState('Dine-in');
  const [showPayment, setShowPayment] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('Tunai');
  const [cashAmount, setCashAmount] = useState('');
  const [pointsToRedeem, setPointsToRedeem] = useState(0);
  const [showReceipt, setShowReceipt] = useState(false);
  const [lastOrder, setLastOrder] = useState(null);
  const [, setRawTick] = useState(0);
  const [showMobileCart, setShowMobileCart] = useState(false);
  const [shift, setShift] = useState(null);
  const [showTutupShift, setShowTutupShift] = useState(false);
  const [showShiftDash, setShowShiftDash] = useState(false);
  const [variantProduct, setVariantProduct] = useState(null);
  const [modifierState, setModifierState] = useState(null); // {product, variant}
  const [showHoldModal, setShowHoldModal] = useState(false);
  const [showRecallModal, setShowRecallModal] = useState(false);
  const [heldOrders, setHeldOrders] = useState([]);
  const [showSplitPayment, setShowSplitPayment] = useState(false);
  const [splitPayments, setSplitPayments] = useState([]);
  const [shiftTransactions, setShiftTransactions] = useState(0);
  const [taxRate, setTaxRate] = useState(0.11);
  const [noteEditKey, setNoteEditKey] = useState(null);
  const [noteText, setNoteText] = useState('');

  const isMember = !!selectedCustomer;

  useEffect(() => { const s = getShift(); setShift(s); setHeldOrders(getHeld()); }, []);

  const loadData = useCallback(async () => {
    const [p, c, d, custs, settings] = await Promise.all([api.getProducts(), api.getCategories(), api.getActiveDiscounts(), api.getCustomers(), api.getSettings()]);
    setProducts(p); setCategories(['Semua',...c]); setDiscounts(d); setCustomers(custs);
    if (settings && settings.taxRate !== undefined) setTaxRate(settings.taxRate / 100);
    setRawTick(t=>t+1);
  }, []);
  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    setCart(prev => prev.map(item => {
      const prod = products.find(p=>p.id===item.productId);
      if (!prod) return item;
      const disc = calcBestDiscount(prod, discounts, isMember);
      const effectivePrice = (item.variantPrice !== undefined ? item.variantPrice : prod.price) - disc.amount + (item.modifierAdj||0);
      return {...item, effectivePrice, discountAmount:disc.amount, discountLabel:disc.label, discountName:disc.name, subtotal:item.qty*effectivePrice};
    }));
    setPointsToRedeem(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCustomer]);

  const filtered = products.filter(p =>
    (cat==='Semua' || p.category===cat) && (!search || p.name.toLowerCase().includes(search.toLowerCase()))
  );

  /* ─ Shift ─*/
  function handleBukaShift(modalAwal) {
    const ns = { modalAwal, openedAt: new Date().toISOString(), cashierName: getUser()?.name||'Kasir', pettyCash: [] };
    saveShift(ns); setShift(ns);
    toast(`Shift dibuka. Modal: ${formatCurrency(modalAwal)}`, 'success');
  }
  function handleTutupShift({ fisik, expectedCash, diff, pettyCash }) {
    clearShift(); setShift(null); setShowTutupShift(false); setShowShiftDash(false); setCart([]);
    toast(`Shift ditutup. Selisih: ${diff>=0?'+':''}${formatCurrency(diff)}`, diff===0?'success':diff>0?'info':'error');
  }
  function getCashSalesTotal() {
    if (!shift) return 0;
    try {
      const orders = JSON.parse(localStorage.getItem('welasih_orders')||'[]');
      return orders.filter(o=>o.createdAt>=shift.openedAt && o.paymentMethod==='Tunai').reduce((s,o)=>s+o.total,0);
    } catch { return 0; }
  }
  function getShiftTransactions() {
    if (!shift) return 0;
    try {
      const orders = JSON.parse(localStorage.getItem('welasih_orders')||'[]');
      return orders.filter(o=>o.createdAt>=shift.openedAt).length;
    } catch { return 0; }
  }

  /* ─ Product/Cart ─*/
  function handleProductClick(product) {
    if (product.variants && product.variants.length>0) { setVariantProduct(product); return; }
    const hasMods = product.modifiers && product.modifiers.length>0;
    if (hasMods) { setModifierState({product, variant:null}); return; }
    addToCart(product, null, []);
  }
  function handleVariantSelect(variant) {
    const product = variantProduct;
    setVariantProduct(null);
    const hasMods = product.modifiers && product.modifiers.length>0;
    if (hasMods) { setModifierState({product, variant}); return; }
    addToCart(product, variant, []);
  }
  function handleModifierConfirm(selectedMods) {
    const {product, variant} = modifierState;
    setModifierState(null);
    addToCart(product, variant, selectedMods);
  }

  function addToCart(product, variant, selectedMods) {
    const recipe = variant ? variant.recipe : (product.recipe||[]);
    // Apply modifier recipe adjustments
    const finalRecipe = [...recipe];
    (selectedMods||[]).forEach(mod => {
      if (mod.recipeAdj) mod.recipeAdj.forEach(ra => {
        const idx = finalRecipe.findIndex(r=>r.rawMaterialId===ra.rawMaterialId);
        if (idx>=0) finalRecipe[idx]={...finalRecipe[idx], qty: Math.max(0, finalRecipe[idx].qty+(ra.qtyAdj||0))};
        else finalRecipe.push({rawMaterialId:ra.rawMaterialId, qty:ra.qtyAdj||0});
      });
    });
    const price = variant ? variant.price : product.price;
    const modLabel = selectedMods&&selectedMods.length>0 ? ` [${selectedMods.map(m=>m.name).join(', ')}]` : '';
    const modAdj = (selectedMods||[]).reduce((s,m)=>s+(m.priceAdj||0),0);
    const cartKey = `${product.id}__${variant?.name||'base'}__${selectedMods.map(m=>m.id).join('+')}`;
    const alreadyInCart = (cart.find(i=>i.cartKey===cartKey)||{qty:0}).qty;

    // BOM check
    if (finalRecipe && finalRecipe.length>0) {
      const materials = rawMaterialsStore.getAll();
      for (const step of finalRecipe) {
        const mat = materials.find(m=>m.id===step.rawMaterialId);
        if (mat && mat.stock < step.qty*(alreadyInCart+1)) { toast(`Stok bahan baku tidak cukup: ${mat.name}`, 'error'); return; }
      }
    }

    const disc = calcBestDiscount(product, discounts, isMember);
    const effectivePrice = price - disc.amount + modAdj;

    setCart(prev => {
      const ex = prev.find(i=>i.cartKey===cartKey);
      if (ex) { const nq=ex.qty+1; return prev.map(i=>i.cartKey===cartKey?{...i,qty:nq,subtotal:nq*effectivePrice}:i); }
      return [...prev, { cartKey, productId:product.id, variantName:variant?.name||null, name:`${variant?`${product.name} (${variant.name})`:product.name}${modLabel}`, price, variantPrice:variant?variant.price:undefined, effectivePrice, modifierAdj:modAdj, discountAmount:disc.amount, discountLabel:disc.label, discountName:disc.name, qty:1, subtotal:effectivePrice, category:product.category, recipe:finalRecipe }];
    });
  }

  function updateQty(cartKey, delta) {
    setCart(prev=>prev.map(i=>{
      if(i.cartKey!==cartKey) return i;
      const nq=i.qty+delta; if(nq<=0) return null;
      return {...i,qty:nq,subtotal:nq*i.effectivePrice};
    }).filter(Boolean));
  }
  function removeItem(cartKey) { setCart(prev=>prev.filter(i=>i.cartKey!==cartKey)); }

  /* ─ Cart Notes ─*/
  function openNoteEditor(cartKey) {
    const item = cart.find(i=>i.cartKey===cartKey);
    setNoteEditKey(cartKey);
    setNoteText(item?.note || '');
  }
  function saveNote() {
    setCart(prev=>prev.map(i=>i.cartKey===noteEditKey?{...i,note:noteText.trim()}:i));
    setNoteEditKey(null); setNoteText('');
  }

  /* ─ Totals ─*/
  const subtotalBase = cart.reduce((s,i)=>s+i.subtotal,0);
  const goFoodSurcharge = orderType==='GoFood' ? Math.round(subtotalBase*GOFOOD_SURCHARGE) : 0;
  const subtotal = subtotalBase + goFoodSurcharge;
  const totalItemDiscount = cart.reduce((s,i)=>s+(i.discountAmount||0)*i.qty,0);
  const pointsDiscount = pointsToRedeem*POINTS_VALUE;
  const taxPercent = Math.round(taxRate * 100);
  const tax = Math.round(subtotal*taxRate);
  const total = Math.max(0, subtotal+tax-pointsDiscount);
  const change = paymentMethod==='Tunai' ? Math.max(0,parseRupiah(cashAmount)-total) : 0;
  const maxPoints = selectedCustomer ? Math.min(selectedCustomer.loyaltyPoints, Math.floor((subtotal+tax)/POINTS_VALUE)) : 0;
  const earnedPoints = Math.floor(total/POINTS_RATE);


  function selectCustomer(c) { setSelectedCustomer(c); setCustomerSearch(c.name); setShowCustomerDrop(false); setPointsToRedeem(0); }

  /* ─ Hold Order ─*/
  function handleHold(customerName) {
    const held = getHeld();
    const newHeld = { id: Date.now(), customerName, cart: [...cart], orderType, savedAt: new Date().toISOString() };
    const updated = [...held, newHeld];
    saveHeld(updated); setHeldOrders(updated);
    setCart([]); setShowHoldModal(false);
    toast(`Tagihan "${customerName}" disimpan!`, 'success');
  }
  function handleRecall(held) {
    if (cart.length>0 && !confirm('Keranjang saat ini akan digantikan. Lanjutkan?')) return;
    setCart(held.cart); setOrderType(held.orderType);
    const remaining = heldOrders.filter(h=>h.id!==held.id);
    saveHeld(remaining); setHeldOrders(remaining);
    setShowRecallModal(false);
    toast(`Tagihan "${held.customerName}" dimuat!`, 'success');
  }
  function handleDeleteHeld(id) {
    const remaining = heldOrders.filter(h=>h.id!==id);
    saveHeld(remaining); setHeldOrders(remaining);
  }

  /* ─ Payment ─*/
  async function handlePayment(splits) {
    const user = getUser();
    // For cash single-method, validate amount
    if (!splits && paymentMethod==='Tunai' && parseRupiah(cashAmount)<total) { toast('Uang tidak cukup!','error'); return; }
    const effectiveSplits = splits || [{method:paymentMethod,amount:total}];
    const primaryMethod = effectiveSplits.map(s=>s.method).join('+');
    try {
      const order = await api.createOrder({
        items: cart.map(i=>({productId:i.productId,name:i.name,price:i.effectivePrice,originalPrice:i.price,qty:i.qty,subtotal:i.subtotal,discountAmount:i.discountAmount,recipe:i.recipe,note:i.note||''})),
        paymentMethod: primaryMethod,
        cashierId:user?.id, cashierName:user?.name,
        customerId:selectedCustomer?.id||null, customerName:selectedCustomer?.name||null,
        pointsRedeemed:pointsToRedeem, change, orderType,
        goFoodSurcharge, splitPayments:effectiveSplits,
      });
      setLastOrder({...order, customerName:selectedCustomer?.name});
      setCart([]); setShowPayment(false); setShowSplitPayment(false); setSplitPayments([]);
      setCashAmount(''); setPointsToRedeem(0); setSelectedCustomer(null); setCustomerSearch('');
      toast('Transaksi berhasil! 🎉','success');
      await loadData(); setShowReceipt(true); setShowMobileCart(false);
    } catch(e) { toast(e.message,'error'); }
  }

  const filteredCustomers = customers.filter(c=>!customerSearch||c.name.toLowerCase().includes(customerSearch.toLowerCase())||(c.phone||'').includes(customerSearch)).slice(0,6);

  if (!shift) return <BukaShiftModal onConfirm={handleBukaShift}/>;

  const cashSalesTotal = getCashSalesTotal();

  /* ─ Cart Panel ─*/
  const CartPanel = (
    <div className="pos-cart">
      <div className="cart-header">
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
          <div className="cart-title"><ShoppingCart size={18} style={{verticalAlign:'middle',marginRight:8}}/>Keranjang <span style={{color:'var(--primary)'}}>({cart.length})</span></div>
          <div style={{display:'flex',gap:8}}>
            {cart.length>0 && <button onClick={()=>setCart([])} style={{background:'none',border:'none',color:'var(--text-dim)',cursor:'pointer',fontSize:12}}>Kosongkan</button>}
          </div>
        </div>
        {isMember && <div style={{marginTop:6,fontSize:12,color:'var(--success)'}}>👤 {selectedCustomer.name} — member aktif</div>}
        {/* Shift info */}
        <div style={{marginTop:8,padding:'6px 10px',background:'var(--surface)',borderRadius:6,fontSize:11,color:'var(--text-muted)',display:'flex',alignItems:'center',gap:6}}>
          <Clock size={11}/>Shift: {new Date(shift.openedAt).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})}
          <span style={{marginLeft:'auto',color:'var(--accent)',fontWeight:600}}>Modal: {formatCurrency(shift.modalAwal)}</span>
        </div>
        {/* Order Type */}
        <div style={{marginTop:8,display:'flex',gap:6}}>
          {[['Dine-in','🍽️',UtensilsCrossed],['Takeaway','🥡',Package2],['GoFood','🛵',Bike]].map(([t,em,Icon])=>(
            <button key={t} onClick={()=>setOrderType(t)} style={{flex:1,padding:'7px 4px',borderRadius:8,border:`2px solid ${orderType===t?'var(--primary)':'var(--border)'}`,background:orderType===t?'var(--primary-light)':'var(--surface)',cursor:'pointer',fontSize:11,fontWeight:700,color:orderType===t?'var(--primary)':'var(--text-muted)',transition:'all 0.2s',display:'flex',alignItems:'center',justifyContent:'center',gap:4}}>
              {em} {t}
            </button>
          ))}
        </div>
        {orderType==='GoFood' && <div style={{marginTop:6,fontSize:11,color:'var(--accent)',background:'rgba(201,136,46,0.1)',padding:'4px 8px',borderRadius:6}}>🛵 GoFood: +20% surcharge diterapkan</div>}
        {orderType==='Takeaway' && <div style={{marginTop:6,fontSize:11,color:'var(--text-muted)',background:'var(--surface)',padding:'4px 8px',borderRadius:6}}>🥡 Takeaway: stok Cup/Packaging akan dipotong</div>}
        {/* Hold / Recall buttons */}
        <div style={{marginTop:8,display:'flex',gap:6}}>
          <button onClick={()=>{ if(cart.length===0){toast('Keranjang kosong!','error');return;} setShowHoldModal(true); }} className="btn btn-secondary btn-sm" style={{flex:1,fontSize:11}}><BookMarked size={12}/> Simpan</button>
          <button onClick={()=>setShowRecallModal(true)} className="btn btn-secondary btn-sm" style={{flex:1,fontSize:11,position:'relative'}}>
            <List size={12}/> Tagihan {heldOrders.length>0&&<span style={{background:'var(--primary)',color:'white',borderRadius:10,padding:'0 5px',fontSize:10,fontWeight:800,marginLeft:4}}>{heldOrders.length}</span>}
          </button>
          <button onClick={()=>setShowShiftDash(true)} className="btn btn-secondary btn-sm" style={{flex:1,fontSize:11}}><LayoutDashboard size={12}/> Shift</button>
        </div>
      </div>

      {cart.length===0
        ? <div className="cart-empty"><div className="cart-empty-icon">🛒</div><div>Keranjang kosong</div><div style={{fontSize:13}}>Klik produk untuk menambahkan</div></div>
        : <div className="cart-items">
          {cart.map(item=>(
            <div key={item.cartKey} className="cart-item" style={{flexWrap:'wrap'}}>
              <div style={{width:32,height:32,borderRadius:8,background:'var(--surface)',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,fontSize:16}}>{CATEGORY_EMOJI[item.category]||'📦'}</div>
              <div style={{flex:1,minWidth:0}}>
                <div className="cart-item-name">{item.name}</div>
                <div className="cart-item-price">{formatCurrency(item.effectivePrice)}{item.discountAmount>0&&<span style={{color:'var(--success)',marginLeft:6,fontSize:11}}>-{item.discountLabel}</span>}</div>
                {item.note && <div style={{fontSize:11,fontStyle:'italic',color:'var(--text-muted)',marginTop:2}}>📝 {item.note}</div>}
              </div>
              <button onClick={()=>openNoteEditor(item.cartKey)} style={{background:'none',border:'none',cursor:'pointer',padding:4,fontSize:14,color:'var(--text-dim)'}} title="Catatan">📝</button>
              <div className="qty-control">
                <button className="qty-btn" onClick={()=>updateQty(item.cartKey,-1)}><Minus size={12}/></button>
                <span className="qty-value">{item.qty}</span>
                <button className="qty-btn" onClick={()=>updateQty(item.cartKey,1)}><Plus size={12}/></button>
              </div>
              <div className="cart-item-total">{formatCurrency(item.subtotal)}</div>
              <button className="cart-remove" onClick={()=>removeItem(item.cartKey)}><Trash2 size={14}/></button>
              {noteEditKey===item.cartKey && (
                <div style={{width:'100%',display:'flex',gap:6,marginTop:6,paddingLeft:44}}>
                  <input className="form-control" value={noteText} onChange={e=>setNoteText(e.target.value)} placeholder="Contoh: less sugar, extra hot" style={{fontSize:12,flex:1}} autoFocus onKeyDown={e=>{if(e.key==='Enter')saveNote();}}/>
                  <button className="btn btn-primary btn-sm" onClick={saveNote} style={{fontSize:11}}>Simpan</button>
                  <button className="btn btn-secondary btn-sm" onClick={()=>setNoteEditKey(null)} style={{fontSize:11}}>Batal</button>
                </div>
              )}
            </div>
          ))}
        </div>}

      <div className="cart-summary">
        <div className="summary-row"><span>Subtotal</span><span>{formatCurrency(subtotalBase+totalItemDiscount)}</span></div>
        {totalItemDiscount>0 && <div className="summary-row discount-row"><span>🏷️ Diskon Produk</span><span>-{formatCurrency(totalItemDiscount)}</span></div>}
        {goFoodSurcharge>0 && <div className="summary-row" style={{color:'var(--accent)'}}><span>🛵 GoFood +20%</span><span>+{formatCurrency(goFoodSurcharge)}</span></div>}
        {isMember && cart.length>0 && (
          <div style={{background:'var(--surface)',borderRadius:8,padding:'10px 12px',marginBottom:8}}>
            <div style={{fontSize:12,fontWeight:600,color:'var(--accent)',marginBottom:6}}><Star size={12} style={{verticalAlign:'middle',marginRight:4}}/>Tukar Poin (maks. {maxPoints} poin)</div>
            <div style={{display:'flex',alignItems:'center',gap:8}}>
              <input type="range" min={0} max={maxPoints} value={pointsToRedeem} onChange={e=>setPointsToRedeem(parseInt(e.target.value))} style={{flex:1,accentColor:'var(--accent)'}} disabled={maxPoints===0}/>
              <span style={{fontWeight:700,color:'var(--accent)',fontSize:13,minWidth:60,textAlign:'right'}}>{pointsToRedeem} poin</span>
            </div>
            {pointsToRedeem>0 && <div style={{fontSize:12,color:'var(--success)',marginTop:4}}>-{formatCurrency(pointsDiscount)} dari {pointsToRedeem} poin</div>}
          </div>
        )}
        {pointsDiscount>0 && <div className="summary-row discount-row"><span>⭐ Poin Ditukar</span><span>-{formatCurrency(pointsDiscount)}</span></div>}
        <div className="summary-row"><span>Pajak ({taxPercent}%)</span><span>{formatCurrency(tax)}</span></div>
        {isMember && cart.length>0 && <div style={{fontSize:12,color:'var(--accent)',textAlign:'right',marginBottom:4}}>+{earnedPoints} poin akan diperoleh</div>}
        <div className="summary-row total"><span>Total</span><span>{formatCurrency(total)}</span></div>
        <button className="pay-btn" disabled={cart.length===0} onClick={()=>setShowPayment(true)}>💳 Proses Pembayaran</button>
        <button onClick={()=>setShowTutupShift(true)} style={{width:'100%',marginTop:8,padding:'10px',background:'none',border:'1px solid var(--border)',borderRadius:8,color:'var(--text-muted)',cursor:'pointer',fontSize:13,display:'flex',alignItems:'center',justifyContent:'center',gap:6,transition:'all 0.2s'}}
          onMouseEnter={e=>{e.currentTarget.style.borderColor='var(--danger)';e.currentTarget.style.color='var(--danger)';}}
          onMouseLeave={e=>{e.currentTarget.style.borderColor='var(--border)';e.currentTarget.style.color='var(--text-muted)';}}>
          <DoorClosed size={14}/> Tutup Shift
        </button>
      </div>
    </div>
  );

  return (
    <div className="pos-layout">
      {/* LEFT: Products */}
      <div className="pos-products">
        {/* Customer Selector */}
        <div style={{marginBottom:12,position:'relative'}}>
          <div style={{display:'flex',gap:8,alignItems:'center'}}>
            <UserCheck size={16} style={{color:isMember?'var(--success)':'var(--text-dim)',flexShrink:0}}/>
            <div style={{flex:1,position:'relative'}}>
              <input className="form-control" placeholder="Cari pelanggan / member (opsional)..." value={customerSearch} onChange={e=>{setCustomerSearch(e.target.value);setShowCustomerDrop(true);if(!e.target.value){setSelectedCustomer(null);setPointsToRedeem(0);}}} onFocus={()=>setShowCustomerDrop(true)} style={{paddingRight:isMember?130:12}}/>
              {isMember && (
                <div style={{position:'absolute',right:8,top:'50%',transform:'translateY(-50%)',display:'flex',alignItems:'center',gap:6}}>
                  <span style={{background:'rgba(90,138,60,0.15)',color:'var(--success)',fontSize:11,fontWeight:700,padding:'2px 8px',borderRadius:20}}>✓ Member</span>
                  <button onClick={()=>{setSelectedCustomer(null);setCustomerSearch('');setPointsToRedeem(0);}} style={{background:'none',border:'none',color:'var(--text-dim)',cursor:'pointer'}}><X size={14}/></button>
                </div>
              )}
            </div>
          </div>
          {isMember && <div style={{marginTop:6,padding:'6px 12px',background:'rgba(90,138,60,0.08)',border:'1px solid rgba(90,138,60,0.2)',borderRadius:8,fontSize:12,color:'var(--success)',display:'flex',gap:16,alignItems:'center'}}>
            <span>⭐ {selectedCustomer.loyaltyPoints} poin</span><span>•</span><span>💰 {formatCurrency(selectedCustomer.loyaltyPoints*POINTS_VALUE)} dapat ditukar</span><span>•</span><span>🛒 {selectedCustomer.totalVisits} kunjungan</span>
          </div>}
          {showCustomerDrop&&customerSearch&&!isMember&&filteredCustomers.length>0 && (
            <div style={{position:'absolute',top:'100%',left:0,right:0,zIndex:50,background:'var(--card-bg)',border:'1px solid var(--border)',borderRadius:10,marginTop:4,overflow:'hidden',boxShadow:'var(--shadow)'}}>
              {filteredCustomers.map(c=>(
                <div key={c.id} onClick={()=>selectCustomer(c)} style={{padding:'10px 16px',cursor:'pointer',display:'flex',justifyContent:'space-between',alignItems:'center'}} onMouseEnter={e=>e.currentTarget.style.background='var(--surface)'} onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                  <div><div style={{fontWeight:600,fontSize:14}}>{c.name}</div><div style={{fontSize:12,color:'var(--text-muted)'}}>{c.phone}</div></div>
                  <div style={{textAlign:'right'}}><div style={{color:'var(--accent)',fontWeight:700,fontSize:13}}>⭐ {c.loyaltyPoints} poin</div><div style={{fontSize:11,color:'var(--text-dim)'}}>{c.totalVisits} kunjungan</div></div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{marginBottom:12,display:'flex',gap:10}}>
          <div className="search-wrap" style={{flex:1}}>
            <Search size={16} className="search-icon"/>
            <input className="form-control" style={{paddingLeft:40}} placeholder="Cari produk..." value={search} onChange={e=>setSearch(e.target.value)}/>
          </div>
        </div>
        <div className="filter-tabs" style={{marginBottom:12,flexWrap:'wrap'}}>
          {categories.map(c=><button key={c} className={`filter-tab${cat===c?' active':''}`} onClick={()=>setCat(c)}>{c}</button>)}
        </div>

        {!isMember&&discounts.some(d=>d.memberOnly&&d.isActive)&&(
          <div style={{marginBottom:12,padding:'8px 14px',background:'rgba(201,136,46,0.08)',border:'1px solid rgba(201,136,46,0.2)',borderRadius:8,fontSize:12,color:'var(--accent)'}}>🏷️ Ada diskon khusus member! Pilih pelanggan di atas.</div>
        )}

        <div className="product-grid">
          {filtered.map(p=>{
            const disc = calcBestDiscount(p, discounts, isMember);
            const hasVariants = p.variants&&p.variants.length>0;
            const hasMods = p.modifiers&&p.modifiers.length>0;
            const checkRecipe = hasVariants?(p.variants[0]?.recipe||[]):p.recipe;
            const isAvailable = canMakeProduct(p, checkRecipe);
            const displayPrice = hasVariants ? `${formatCurrency(Math.min(...p.variants.map(v=>v.price)))}+` : formatCurrency(p.price-disc.amount);
            return (
              <div key={p.id} className={`product-card${!isAvailable?' out-of-stock':''}${disc.amount>0?' has-discount':''}`} onClick={()=>isAvailable&&handleProductClick(p)} title={!isAvailable?'Bahan baku tidak mencukupi':undefined}>
                {disc.amount>0&&<div className="discount-tag" title={disc.memberOnly?'Diskon Member':undefined}>{disc.memberOnly?'👑':''} -{disc.label}</div>}
                {hasVariants&&<div style={{position:'absolute',top:8,left:8,fontSize:10,fontWeight:700,background:'rgba(160,82,45,0.2)',color:'var(--primary)',padding:'2px 6px',borderRadius:10}}>Hot/Ice</div>}
                {hasMods&&<div style={{position:'absolute',top:hasVariants?28:8,left:8,fontSize:10,fontWeight:700,background:'rgba(201,136,46,0.2)',color:'var(--accent)',padding:'2px 6px',borderRadius:10}}>✨ Custom</div>}
                <span className="product-emoji">{CATEGORY_EMOJI[p.category]||'📦'}</span>
                <div className="product-name">{p.name}</div>
                {disc.amount>0&&!hasVariants ? <><div className="product-price">{formatCurrency(p.price-disc.amount)}</div><div className="product-price-original">{formatCurrency(p.price)}</div></>
                  : <div className="product-price">{displayPrice}</div>}
                <div className="product-stock" style={{display:'flex',alignItems:'center',justifyContent:'center',gap:4}}>
                  {!isAvailable ? <><FlaskConical size={12} style={{color:'var(--danger)'}}/><span style={{color:'var(--danger)'}}>Bahan habis</span></> : <span style={{color:'var(--success)',fontSize:11}}>✓ Tersedia</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* RIGHT: Cart */}
      {CartPanel}

      {/* Mobile cart toggle */}
      <button className="cart-toggle-btn" onClick={()=>setShowMobileCart(v=>!v)} id="mobile-cart-btn">
        <ShoppingCart size={18}/> Keranjang {cart.length>0&&<span style={{background:'rgba(255,255,255,0.25)',borderRadius:10,padding:'1px 7px',fontSize:13,fontWeight:800}}>{cart.length}</span>}
      </button>

      {/* Mobile Cart Overlay */}
      {showMobileCart&&(<div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.5)',zIndex:399,backdropFilter:'blur(3px)'}} onClick={()=>setShowMobileCart(false)}/>)}
      {showMobileCart&&(
        <div style={{position:'fixed',inset:0,zIndex:400,background:'var(--card-bg)',display:'flex',flexDirection:'column',animation:'slideUp 0.3s ease'}}>
          <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'16px 20px',borderBottom:'1px solid var(--border)'}}>
            <div style={{fontWeight:700,fontSize:16}}><ShoppingCart size={18} style={{verticalAlign:'middle',marginRight:8}}/>Keranjang <span style={{color:'var(--primary)'}}>({cart.length})</span></div>
            <button onClick={()=>setShowMobileCart(false)} style={{background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer'}}><X size={22}/></button>
          </div>
          <div style={{flex:1,overflow:'hidden',display:'flex',flexDirection:'column'}}>
            <div style={{flex:1,overflowY:'auto',padding:8}}>
              {cart.length===0 ? <div className="cart-empty"><div className="cart-empty-icon">🛒</div><div>Keranjang kosong</div></div>
                : cart.map(item=>(
                  <div key={item.cartKey} className="cart-item">
                    <div style={{width:32,height:32,borderRadius:8,background:'var(--surface)',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,fontSize:16}}>{CATEGORY_EMOJI[item.category]||'📦'}</div>
                    <div style={{flex:1,minWidth:0}}>
                      <div className="cart-item-name">{item.name}</div>
                      <div className="cart-item-price">{formatCurrency(item.effectivePrice)}</div>
                      {item.note && <div style={{fontSize:11,fontStyle:'italic',color:'var(--text-muted)',marginTop:2}}>📝 {item.note}</div>}
                    </div>
                    <div className="qty-control"><button className="qty-btn" onClick={()=>updateQty(item.cartKey,-1)}><Minus size={12}/></button><span className="qty-value">{item.qty}</span><button className="qty-btn" onClick={()=>updateQty(item.cartKey,1)}><Plus size={12}/></button></div>
                    <div className="cart-item-total">{formatCurrency(item.subtotal)}</div>
                    <button className="cart-remove" onClick={()=>removeItem(item.cartKey)}><Trash2 size={14}/></button>
                  </div>
                ))}
            </div>
            <div className="cart-summary">
              <div className="summary-row"><span>Subtotal</span><span>{formatCurrency(subtotalBase+totalItemDiscount)}</span></div>
              {goFoodSurcharge>0&&<div className="summary-row" style={{color:'var(--accent)'}}><span>🛵 GoFood +20%</span><span>+{formatCurrency(goFoodSurcharge)}</span></div>}
              {totalItemDiscount>0&&<div className="summary-row discount-row"><span>🏷️ Diskon</span><span>-{formatCurrency(totalItemDiscount)}</span></div>}
              <div className="summary-row"><span>Pajak ({taxPercent}%)</span><span>{formatCurrency(tax)}</span></div>
              <div className="summary-row total"><span>Total</span><span>{formatCurrency(total)}</span></div>
              <button className="pay-btn" disabled={cart.length===0} onClick={()=>{setShowMobileCart(false);setShowPayment(true);}}>💳 Proses Pembayaran</button>
              <button onClick={()=>{setShowMobileCart(false);setShowTutupShift(true);}} style={{width:'100%',marginTop:8,padding:'10px',background:'none',border:'1px solid var(--border)',borderRadius:8,color:'var(--text-muted)',cursor:'pointer',fontSize:13}}>
                <DoorClosed size={14} style={{verticalAlign:'middle',marginRight:4}}/> Tutup Shift
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODALS */}
      {variantProduct&&<VariantModal product={variantProduct} onSelect={handleVariantSelect} onClose={()=>setVariantProduct(null)}/>}
      {modifierState&&<ModifierModal product={modifierState.product} variant={modifierState.variant} onConfirm={handleModifierConfirm} onClose={()=>setModifierState(null)}/>}
      {showTutupShift&&<TutupShiftModal shift={shift} cashSalesTotal={cashSalesTotal} onClose={()=>setShowTutupShift(false)} onConfirm={handleTutupShift}/>}
      {showShiftDash&&<ShiftDashboardModal shift={shift} cashSalesTotal={cashSalesTotal} totalTransactions={getShiftTransactions()} onClose={()=>setShowShiftDash(false)} onTutup={()=>{setShowShiftDash(false);setShowTutupShift(true);}}/>}
      {showHoldModal&&<HoldOrderModal cart={cart} orderType={orderType} onConfirm={handleHold} onClose={()=>setShowHoldModal(false)}/>}
      {showRecallModal&&<RecallOrderModal held={heldOrders} onRecall={handleRecall} onDelete={handleDeleteHeld} onClose={()=>setShowRecallModal(false)}/>}
      {showSplitPayment&&<SplitPaymentModal total={total} onConfirm={splits=>{setSplitPayments(splits);handlePayment(splits);}} onClose={()=>setShowSplitPayment(false)}/>}

      {/* PAYMENT MODAL */}
      {showPayment&&(
        <div className="modal-overlay" onClick={()=>setShowPayment(false)}>
          <div className="modal" onClick={e=>e.stopPropagation()}>
            <div className="modal-header"><div className="modal-title">Pembayaran</div><button className="modal-close" onClick={()=>setShowPayment(false)}><X size={16}/></button></div>
            <div className="modal-body">
              {isMember&&<div style={{padding:'10px 14px',background:'rgba(90,138,60,0.1)',borderRadius:8,marginBottom:16,fontSize:13,color:'var(--success)'}}>👤 Pelanggan: <strong>{selectedCustomer.name}</strong> — {selectedCustomer.loyaltyPoints} poin</div>}
              {orderType!=='Dine-in'&&<div style={{padding:'8px 14px',background:'rgba(201,136,46,0.08)',borderRadius:8,marginBottom:12,fontSize:12,color:'var(--accent)'}}>Tipe: {orderType==='GoFood'?'🛵':'🥡'} {orderType}{orderType==='GoFood'&&` (+${formatCurrency(goFoodSurcharge)})`}</div>}
              <div className="payment-methods">
                {[['💵','Tunai'],['💳','Kartu'],['📱','QRIS']].map(([icon,name])=>(
                  <button key={name} className={`payment-method-btn${paymentMethod===name?' selected':''}`} onClick={()=>{setPaymentMethod(name);setCashAmount('');}}>
                    <span className="method-icon">{icon}</span><span className="method-name">{name}</span>
                  </button>
                ))}
              </div>
              <div style={{background:'var(--surface)',borderRadius:10,padding:16,marginBottom:16}}>
                {totalItemDiscount>0&&<div style={{display:'flex',justifyContent:'space-between',fontSize:12,color:'var(--success)',marginBottom:4}}><span>🏷️ Diskon Produk</span><span>-{formatCurrency(totalItemDiscount)}</span></div>}
                {goFoodSurcharge>0&&<div style={{display:'flex',justifyContent:'space-between',fontSize:12,color:'var(--accent)',marginBottom:4}}><span>🛵 GoFood +20%</span><span>+{formatCurrency(goFoodSurcharge)}</span></div>}
                {pointsDiscount>0&&<div style={{display:'flex',justifyContent:'space-between',fontSize:12,color:'var(--accent)',marginBottom:4}}><span>⭐ Poin ({pointsToRedeem} pts)</span><span>-{formatCurrency(pointsDiscount)}</span></div>}
                <div style={{display:'flex',justifyContent:'space-between',marginTop:6}}><span style={{color:'var(--text-muted)'}}>Total Tagihan</span><span style={{fontWeight:800,fontSize:22,color:'var(--primary)'}}>{formatCurrency(total)}</span></div>
                {isMember&&<div style={{fontSize:12,color:'var(--accent)',marginTop:6}}>+{earnedPoints} poin akan diperoleh</div>}
              </div>
              {paymentMethod==='Tunai'&&(
                <div className="form-group">
                  <label className="form-label">Uang Diterima</label>
                  <input className="form-control" type="text" inputMode="numeric" value={cashAmount} onChange={e=>setCashAmount(formatInputRupiah(e.target.value))} placeholder={`Min. ${formatCurrency(total)}`} style={{fontSize:18,fontWeight:700,textAlign:'right'}}/>
                  {parseRupiah(cashAmount)>=total&&<div style={{marginTop:10,padding:10,background:'rgba(22,163,74,0.08)',borderRadius:8,display:'flex',justifyContent:'space-between'}}><span style={{color:'var(--success)',fontWeight:600}}>Kembalian</span><span style={{color:'var(--success)',fontWeight:800,fontSize:18}}>{formatCurrency(change)}</span></div>}
                </div>
              )}
            </div>
            <div className="modal-footer" style={{flexWrap:'wrap',gap:8}}>
              <button className="btn btn-secondary" onClick={()=>setShowPayment(false)}>Batal</button>
              <button className="btn btn-secondary" onClick={()=>{setShowPayment(false);setShowSplitPayment(true);}} style={{display:'flex',alignItems:'center',gap:6}}><SplitSquareHorizontal size={14}/>Split</button>
              <button className="btn btn-primary" onClick={()=>handlePayment(null)} disabled={paymentMethod==='Tunai'&&(!cashAmount||parseRupiah(cashAmount)<total)}>✓ Konfirmasi Bayar</button>
            </div>
          </div>
        </div>
      )}

      {/* RECEIPT — DUAL PRINT */}
      {showReceipt&&lastOrder&&(
        <div className="modal-overlay" onClick={()=>setShowReceipt(false)}>
          <div className="modal modal-lg" onClick={e=>e.stopPropagation()}>
            <div className="modal-header"><div className="modal-title">Struk Pembayaran</div><button className="modal-close" onClick={()=>setShowReceipt(false)}><X size={16}/></button></div>
            <div className="modal-body" style={{display:'flex',gap:16,flexWrap:'wrap',justifyContent:'center'}}>
              {/* Customer Receipt */}
              <div className="receipt" id="receipt-customer" style={{flex:1,minWidth:260}}>
                <div className="receipt-header">
                  <img src="/logo.png" alt="Welasih" style={{width:60,height:60,borderRadius:10,objectFit:'cover',margin:'0 auto 8px',display:'block'}}/>
                  <div className="receipt-brand">Welasih</div>
                  <div style={{fontSize:12,color:'#666'}}>Sistem Kasir Modern</div>
                  <hr className="receipt-divider"/>
                  <div style={{fontSize:12}}>{new Date(lastOrder.createdAt).toLocaleString('id-ID')}</div>
                  <div style={{fontFamily:'monospace',fontSize:11,color:'#888'}}>{lastOrder.receiptNo}</div>
                  {lastOrder.customerName&&<div style={{fontSize:12,marginTop:4,fontWeight:600}}>👤 {lastOrder.customerName}</div>}
                  {lastOrder.orderType&&<div style={{fontSize:11,marginTop:2,color:'#888'}}>{lastOrder.orderType}</div>}
                </div>
                <hr className="receipt-divider"/>
                {lastOrder.items.map((item,i)=>(
                  <div key={i}>
                    <div className="receipt-row"><span>{item.name} x{item.qty}</span><span>{formatCurrency(item.subtotal)}</span></div>
                    {item.note&&<div style={{fontSize:10,fontStyle:'italic',color:'#888',marginBottom:4,paddingLeft:8}}>📝 {item.note}</div>}
                  </div>
                ))}
                <hr className="receipt-divider"/>
                {(lastOrder.itemDiscount||0)>0&&<div className="receipt-row" style={{color:'green'}}><span>Diskon Produk</span><span>-{formatCurrency(lastOrder.itemDiscount)}</span></div>}
                {(lastOrder.goFoodSurcharge||0)>0&&<div className="receipt-row" style={{color:'orange'}}><span>GoFood +20%</span><span>+{formatCurrency(lastOrder.goFoodSurcharge)}</span></div>}
                {(lastOrder.pointsRedeemed||0)>0&&<div className="receipt-row" style={{color:'green'}}><span>Tukar Poin ({lastOrder.pointsRedeemed} pts)</span><span>-{formatCurrency(lastOrder.pointsDiscount)}</span></div>}
                <div className="receipt-row"><span>Pajak ({taxPercent}%)</span><span>{formatCurrency(lastOrder.tax)}</span></div>
                <div className="receipt-row total"><span>TOTAL</span><span>{formatCurrency(lastOrder.total)}</span></div>
                <div className="receipt-row"><span>Bayar ({lastOrder.paymentMethod})</span><span>{lastOrder.paymentMethod==='Tunai'?formatCurrency(parseRupiah(cashAmount)||lastOrder.total):lastOrder.paymentMethod}</span></div>
                {(lastOrder.change||0)>0&&<div className="receipt-row"><span>Kembalian</span><span>{formatCurrency(lastOrder.change)}</span></div>}
                {(lastOrder.pointsEarned||0)>0&&<div className="receipt-row" style={{color:'#8B4513'}}><span>⭐ Poin diperoleh</span><span>+{lastOrder.pointsEarned} poin</span></div>}
                <hr className="receipt-divider"/>
                <div className="receipt-footer">
                  Terima kasih telah berkunjung!<br/>Welasih Cafe<br/><br/>
                  <div style={{fontSize:11,color:'#888'}}>WiFi: Welasih_LT2 / Welasih_LT3<br/>Pass: uripurup</div>
                </div>
              </div>

              {/* Checker / Barista Receipt */}
              <div className="receipt" id="receipt-checker" style={{flex:1,minWidth:260}}>
                <div className="receipt-header">
                  <div style={{fontWeight:800,fontSize:16,marginBottom:2}}>☕ CHECKER BARISTA</div>
                  <hr className="receipt-divider"/>
                  <div style={{fontFamily:'monospace',fontSize:12,fontWeight:700}}>{lastOrder.receiptNo}</div>
                  <div style={{fontSize:12}}>{new Date(lastOrder.createdAt).toLocaleString('id-ID')}</div>
                  {lastOrder.orderType&&<div style={{fontSize:13,marginTop:4,fontWeight:700,background:'#f3f4f6',padding:'4px 10px',borderRadius:6,display:'inline-block'}}>{lastOrder.orderType}</div>}
                </div>
                <hr className="receipt-divider"/>
                {lastOrder.items.map((item,i)=>(
                  <div key={i} style={{marginBottom:8}}>
                    <div style={{display:'flex',justifyContent:'space-between',fontWeight:600}}><span>{item.name}</span><span>x{item.qty}</span></div>
                    {item.note&&<div style={{fontSize:11,fontStyle:'italic',color:'#666',paddingLeft:8}}>📝 {item.note}</div>}
                  </div>
                ))}
                <hr className="receipt-divider"/>
                <div className="receipt-footer" style={{fontWeight:600}}>Selesaikan pesanan di atas ☝️</div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={()=>{
                const checker = document.getElementById('receipt-checker');
                if (checker) checker.classList.add('receipt-print-hide');
                const customer = document.getElementById('receipt-customer');
                if (customer) customer.classList.add('receipt-print-target');
                window.print();
                setTimeout(()=>{if(checker)checker.classList.remove('receipt-print-hide');if(customer)customer.classList.remove('receipt-print-target');},500);
              }}><Printer size={14}/> Cetak Struk Pelanggan</button>
              <button className="btn btn-amber" onClick={()=>{
                const customer = document.getElementById('receipt-customer');
                if (customer) customer.classList.add('receipt-print-hide');
                const checker = document.getElementById('receipt-checker');
                if (checker) checker.classList.add('receipt-print-target');
                window.print();
                setTimeout(()=>{if(customer)customer.classList.remove('receipt-print-hide');if(checker)checker.classList.remove('receipt-print-target');},500);
              }}><Printer size={14}/> Cetak Checker Barista</button>
              <button className="btn btn-primary" onClick={()=>setShowReceipt(false)}>Selesai</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
