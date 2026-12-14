'use client';
/* eslint-disable @next/next/no-img-element */
import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { api, formatCurrency, formatNumber, getUser, POINTS_VALUE, computeHpp } from '@/lib/api';
import { computeOrderDiscount, getMaxCraftableQty } from '@/lib/posLogic';
import { getProductPhoto, getProductRemoteFallback } from '@/lib/menuMedia';
import { toast } from '@/components/Toast';
import { CartCustomerControls, CartPromoCard } from '@/components/CartPromoAndCustomer';
import { isDrinkCategory, resolveOrderLabel } from '@/lib/posRevisionConfig';
import {
  calculateTakeawayFee,
  expandCupStickers,
  splitOrderByStation,
  resolveReceiptBreakdown,
  printCustomerReceipt,
  printBarStickers,
  printKitchenTicket,
} from '@/lib/orderRouting';
import craft from '@/components/welasihCraft.module.css';
import {
  Search, Plus, Minus, Trash2, X, Printer,
  Star, ShoppingBag, PauseCircle, Check,
  Coffee, CreditCard, Smartphone, Banknote, Sparkles,
  CupSoda, Croissant, Utensils, Split, Pencil, UserPlus,
  Delete, MessageSquarePlus, Receipt,
} from 'lucide-react';

const ORDER_MODES = [
  { id: 'Dine-in', label: 'Dine-in (Makan di Sini)' },
  { id: 'Takeaway', label: 'Takeaway (Bungkus)' },
];

const CORE_PAYMENTS = [
  { id: 'Tunai', label: 'Tunai', sub: 'Uang fisik laci', icon: Banknote },
  { id: 'QRIS', label: 'QRIS', sub: 'Scan QR dinamis', icon: Smartphone },
  { id: 'EDC', label: 'EDC', sub: 'Kartu Debit/Kredit', icon: CreditCard },
];

const EDC_BANKS = ['BCA', 'Mandiri', 'BRI', 'BNI'];
const CATEGORY_ORDER = ['Signature', 'Kopi', 'Non-Kopi', 'Makanan', 'Snack'];

const BEVERAGE_NOTE_CHIPS = ['Es Dipisah', 'Extra Panas', 'Jangan Terlalu Manis', 'Cup Terpisah'];
const FOOD_NOTE_CHIPS = ['Sajikan Hangat', 'Saus Pisah', 'Potong Dua', 'Alat Makan Ekstra'];

function parseRupiah(val) {
  return Number(String(val || '').replace(/\D/g, '')) || 0;
}

function formatInputRupiah(val) {
  const num = String(val).replace(/\D/g, '');
  return num ? Number(num).toLocaleString('id-ID') : '';
}

function formatClockWib(dateInput) {
  const d = dateInput ? new Date(dateInput) : new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm} WIB`;
}

function smartCashSuggestions(total) {
  if (!total || total <= 0) return [50000, 100000];
  const candidates = new Set();
  const round10k = Math.ceil(total / 10000) * 10000;
  const round20k = Math.ceil(total / 20000) * 20000;
  const round50k = Math.ceil(total / 50000) * 50000;
  const round100k = Math.ceil(total / 100000) * 100000;
  [round10k, round20k, round50k, round100k, 50000, 100000, 200000].forEach(v => {
    if (v > total) candidates.add(v);
  });
  return [...candidates].sort((a, b) => a - b).slice(0, 3);
}

function CategoryIcon({ cat }) {
  if (cat === 'Signature') return <Sparkles size={14} strokeWidth={2.1} />;
  if (cat === 'Kopi') return <Coffee size={14} strokeWidth={2.1} />;
  if (cat === 'Makanan') return <Utensils size={14} strokeWidth={2.1} />;
  if (cat === 'Snack') return <Croissant size={14} strokeWidth={2.1} />;
  return <CupSoda size={14} strokeWidth={2.1} />;
}

function QRMatrix({ data, size = 148 }) {
  const cells = useMemo(() => {
    let n = 0;
    for (let i = 0; i < data.length; i++) n = (n * 31 + data.charCodeAt(i)) >>> 0;
    const grid = 17;
    const out = [];
    for (let r = 0; r < grid; r++) {
      for (let c = 0; c < grid; c++) {
        const seed = (n ^ (r * 17 + c) * 2654435761) >>> 0;
        const isFinder = (r < 7 && c < 7) || (r < 7 && c >= 10) || (r >= 10 && c < 7);
        let dark;
        if (isFinder) {
          const fr = r < 7 ? r : r - 10;
          const fc = c < 7 ? c : c - 10;
          dark = fr === 0 || fr === 6 || fc === 0 || fc === 6 || (fr >= 2 && fr <= 4 && fc >= 2 && fc <= 4);
        } else {
          dark = (seed & 1) === 1;
        }
        out.push({ r, c, dark });
      }
    }
    return out;
  }, [data]);
  const cell = size / 17;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ display: 'block' }}>
      <rect width={size} height={size} fill="#fff" />
      {cells.map(({ r, c, dark }) => (
        dark ? <rect key={`${r}-${c}`} x={c * cell} y={r * cell} width={cell} height={cell} fill="#181C25" /> : null
      ))}
    </svg>
  );
}

function TouchNumpad({ value, onChange }) {
  function tap(k) {
    const raw = String(value || '').replace(/\D/g, '');
    if (k === 'CLR') {
      onChange('');
      return;
    }
    if (k === 'DEL') {
      onChange(formatInputRupiah(raw.slice(0, -1)));
      return;
    }
    onChange(formatInputRupiah((raw + k).slice(0, 9)));
  }
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'DEL'];
  return (
    <div className="pos-numpad">
      {keys.map(k => (
        <button key={k} type="button" className="numpad-key" onClick={() => tap(k)}>
          {k === 'DEL' ? <Delete size={16} /> : k}
        </button>
      ))}
    </div>
  );
}

function ProductConfigModal({ product, initialItem, rawMaterials, maxPortions, onConfirm, onClose }) {
  const hasVariants = product.variants && product.variants.length > 0;
  const isDrink = isDrinkCategory(product.category);

  const [variantName, setVariantName] = useState(
    initialItem?.variant || (hasVariants ? product.variants[0].name : null)
  );
  const [qty, setQty] = useState(initialItem?.qty || 1);
  const [sugar, setSugar] = useState(
    initialItem?.customizations?.sugarScale === 0 ? 'No Sugar 0%'
      : initialItem?.customizations?.sugarScale === 0.5 ? 'Less Sugar 50%'
      : 'Normal 100%'
  );
  const [ice, setIce] = useState(
    initialItem?.mods?.find(m => m.includes('Ice')) || 'Normal Ice'
  );
  const [oatMilk, setOatMilk] = useState(!!initialItem?.customizations?.oatMilk);
  const [extraShot, setExtraShot] = useState(!!initialItem?.customizations?.extraShot);
  const [note, setNote] = useState(initialItem?.note || '');
  const [cupSize, setCupSize] = useState(initialItem?.cupSize || 'regular');

  const variant = variantName && hasVariants ? product.variants.find(v => v.name === variantName) : null;
  const baseRecipe = variant ? variant.recipe : (product.recipe || []);
  const hasMilk = baseRecipe.some(r => ['rm-003', 'rm-004', 'rm-005'].includes(r.rawMaterialId));
  const hasSugar = baseRecipe.some(r => ['rm-006', 'rm-007', 'rm-008', 'rm-009', 'rm-010'].includes(r.rawMaterialId));
  const hasCoffee = baseRecipe.some(r => ['rm-001', 'rm-002'].includes(r.rawMaterialId));

  const rawMult = Number(product.bigSizeRecipeMultiplier);
  const bigMultiplier = Number.isFinite(rawMult) && rawMult >= 1 && rawMult <= 3 ? rawMult : 1.35;
  const recipeMultiplier = isDrink && cupSize === 'big' ? bigMultiplier : 1;

  const oatMat = rawMaterials.find(m => m.id === 'rm-044');
  const milkQty = baseRecipe
    .filter(r => ['rm-003', 'rm-004', 'rm-005'].includes(r.rawMaterialId))
    .reduce((s, r) => s + Math.round(r.qty * recipeMultiplier), 0);
  const oatAvail = oatMat && oatMat.stock >= Math.max(1, milkQty);

  const customizations = {
    sugarScale: sugar === 'No Sugar 0%' ? 0 : sugar === 'Less Sugar 50%' ? 0.5 : 1,
    oatMilk: isDrink && hasMilk ? oatMilk : false,
    extraShot: isDrink && hasCoffee ? extraShot : false,
    recipeMultiplier,
  };

  const basePrice = variant ? variant.price : product.price;
  const cupSizeOptions = isDrink
    ? [
        { id: 'regular', label: 'Regular', priceDelta: 0 },
        {
          id: 'big',
          label: 'Big Size',
          priceDelta: Number.isFinite(Number(product.bigSizePriceDelta)) && Number(product.bigSizePriceDelta) >= 0
            ? Math.round(Number(product.bigSizePriceDelta))
            : 5000,
        },
      ]
    : [];
  const activeCupOption = cupSizeOptions.find(o => o.id === cupSize) || { priceDelta: 0 };
  const unitPrice = basePrice
    + (customizations.oatMilk ? 6000 : 0)
    + (customizations.extraShot ? 5000 : 0)
    + activeCupOption.priceDelta;
  const maxAllowed = Math.max(1, maxPortions(product, variantName, customizations));
  const noteChips = isDrink ? BEVERAGE_NOTE_CHIPS : FOOD_NOTE_CHIPS;

  function toggleChipInNote(chip) {
    setNote(prev => {
      const parts = prev.split(',').map(s => s.trim()).filter(Boolean);
      if (parts.includes(chip)) return parts.filter(x => x !== chip).join(', ');
      return [...parts, chip].join(', ');
    });
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className={`modal modal-md ${craft.modalAnimated}`} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <img
              src={getProductPhoto(product)}
              alt={product.name}
              style={{ width: 54, height: 54, borderRadius: 14, objectFit: 'cover' }}
              onError={e => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = getProductRemoteFallback(product);
              }}
            />
            <div>
              <div className="modal-title">{product.name}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                {product.description} · <strong style={{ color: 'var(--success)' }}>Tersedia {maxAllowed} porsi</strong>
              </div>
            </div>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Tutup">
            <X size={15} />
          </button>
        </div>

        <div className="modal-body">
          {hasVariants && (
            <div className="form-group">
              <label className="form-label">Pilih Penyajian</label>
              <div className={craft.choiceGrid}>
                {product.variants.map(v => {
                  const vMax = maxPortions(product, v.name, customizations);
                  const active = variantName === v.name;
                  return (
                    <button
                      key={v.name}
                      type="button"
                      disabled={vMax < 1}
                      onClick={() => {
                        setVariantName(v.name);
                        setQty(1);
                      }}
                      className={`${craft.choiceBtn} ${active ? craft.choiceBtnActive : ''}`}
                    >
                      <span>{v.name === 'Ice' ? 'Dingin (Ice)' : 'Panas (Hot)'}</span>
                      <span className={`${craft.choiceSub} ${active ? craft.choiceSubActive : ''}`}>
                        {formatCurrency(v.price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {cupSizeOptions.length > 0 && (
            <div className="form-group">
              <p className="form-label">Ukuran Gelas</p>
              <div className={craft.choiceGrid}>
                {cupSizeOptions.map(opt => {
                  const active = cupSize === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setCupSize(opt.id);
                        setQty(1);
                      }}
                      aria-pressed={active}
                      className={`${craft.choiceBtn} ${active ? craft.choiceBtnActive : ''}`}
                    >
                      <span>{opt.label}</span>
                      <span className={`${craft.choiceSub} ${active ? craft.choiceSubActive : ''}`}>
                        {opt.priceDelta > 0 ? `+${formatCurrency(opt.priceDelta)}` : 'Standar'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {isDrink && hasSugar && (
            <div className="form-group">
              <label className="form-label">Tingkat Gula</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                {['Normal 100%', 'Less Sugar 50%', 'No Sugar 0%'].map(s => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSugar(s)}
                    className={`btn btn-sm ${sugar === s ? 'btn-primary' : 'btn-secondary'}`}
                  >
                    {s.replace(' Sugar', '')}
                  </button>
                ))}
              </div>
            </div>
          )}

          {isDrink && variantName === 'Ice' && (
            <div className="form-group">
              <label className="form-label">Tingkat Es</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                {['Normal Ice', 'Less Ice', 'No Ice'].map(ic => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setIce(ic)}
                    className={`btn btn-sm ${ice === ic ? 'btn-primary' : 'btn-secondary'}`}
                  >
                    {ic}
                  </button>
                ))}
              </div>
            </div>
          )}

          {isDrink && (hasMilk || hasCoffee) && (
            <div className="form-group">
              <label className="form-label">Tambahan (Add-Ons)</label>
              <div style={{ display: 'grid', gridTemplateColumns: hasMilk && hasCoffee ? '1fr 1fr' : '1fr', gap: 8 }}>
                {hasMilk && (
                  <button
                    type="button"
                    disabled={!oatAvail && !oatMilk}
                    onClick={() => setOatMilk(v => !v)}
                    className={`${craft.choiceBtn} ${oatMilk ? craft.choiceBtnActive : ''}`}
                  >
                    <span>Oat Milk {!oatAvail ? '(Habis)' : ''}</span>
                    <span className={`${craft.choiceSub} ${oatMilk ? craft.choiceSubActive : ''}`}>+Rp 6rb</span>
                  </button>
                )}
                {hasCoffee && (
                  <button
                    type="button"
                    onClick={() => setExtraShot(v => !v)}
                    className={`${craft.choiceBtn} ${extraShot ? craft.choiceBtnActive : ''}`}
                  >
                    <span>Extra Espresso Shot</span>
                    <span className={`${craft.choiceSub} ${extraShot ? craft.choiceSubActive : ''}`}>+Rp 5rb</span>
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">
              <MessageSquarePlus size={12} style={{ verticalAlign: -1, marginRight: 5 }} />
              Catatan Tambahan / Request Pelanggan (Opsional)
            </label>
            <input
              className="form-control"
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="Contoh: Es dipisah, disajikan hangat, tanpa sedotan..."
              maxLength={90}
            />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
              {noteChips.map(chip => {
                const active = note.split(',').map(s => s.trim()).includes(chip);
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => toggleChipInNote(chip)}
                    className={`badge ${active ? 'badge-accent' : 'badge-muted'}`}
                    style={{ border: 'none', cursor: 'pointer', padding: '5px 10px' }}
                  >
                    {active ? '✓ ' : '+ '}{chip}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="modal-footer" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="enozom-stepper" style={{ padding: 5 }}>
            <button type="button" className="enozom-step-btn" onClick={() => setQty(q => Math.max(1, q - 1))}>
              <Minus size={14} />
            </button>
            <span className="tabular" style={{ fontWeight: 800, fontSize: 14, minWidth: 26, textAlign: 'center' }}>
              {qty}
            </span>
            <button type="button" className="enozom-step-btn plus" onClick={() => setQty(q => Math.min(maxAllowed, q + 1))}>
              <Plus size={14} />
            </button>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-secondary btn-pill" onClick={onClose}>Batal</button>
            <button
              type="button"
              className="btn btn-primary btn-pill"
              onClick={() => onConfirm({
                editKey: initialItem?.key || null,
                initialFulfillment: initialItem?.fulfillmentType || null,
                variantName,
                qty,
                unitPrice,
                cupSize,
                note: note.trim(),
                customizations,
                addons: {
                  sugar: isDrink && hasSugar ? sugar : 'Normal 100%',
                  ice: isDrink && variantName === 'Ice' ? ice : 'Normal Ice',
                  milk: customizations.oatMilk ? 'Oat Milk' : 'Regular',
                  extraShot: customizations.extraShot,
                },
              })}
            >
              {initialItem ? 'Simpan Perubahan' : 'Tambah Pesanan'} · {formatCurrency(unitPrice * qty)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function CustomerMemberModal({ customers, currentCustomerId, user, onSelectMember, onMemberCreated, onClose }) {
  const [tab, setTab] = useState('search');
  const [query, setQuery] = useState('');
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(c =>
      c.name.toLowerCase().includes(q) ||
      (c.phone && c.phone.includes(q))
    );
  }, [customers, query]);

  async function handleRegister(e) {
    e.preventDefault();
    if (!regName.trim() || !regPhone.trim()) {
      toast('Nama lengkap dan Nomor HP wajib diisi', 'warning');
      return;
    }
    setSaving(true);
    try {
      const created = await api.createCustomer({
        name: regName.trim(),
        phone: regPhone.trim(),
        email: regEmail.trim(),
        actor: user?.username || 'kasir',
        actorRole: user?.role || 'cashier',
      });
      toast(`Member "${created.name}" berhasil terdaftar & dipilih`, 'success');
      onMemberCreated(created);
    } catch (err) {
      toast(err.message || 'Gagal mendaftarkan member', 'error');
    }
    setSaving(false);
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className={`modal modal-md ${craft.modalAnimated}`} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div className="modal-title">Pelanggan & Member</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Pilih akun member untuk poin loyalitas atau lanjut sebagai tamu umum
            </div>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Tutup">
            <X size={15} />
          </button>
        </div>

        <div className="modal-body">
          <div className="seg-tabs" style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', marginBottom: 14 }}>
            <button type="button" className={`seg-tab${tab === 'search' ? ' active' : ''}`} onClick={() => setTab('search')}>
              Cari Member ({customers.length})
            </button>
            <button type="button" className={`seg-tab${tab === 'register' ? ' active' : ''}`} onClick={() => setTab('register')}>
              + Member Baru
            </button>
          </div>

          <button
            type="button"
            className={craft.guestResetBtn}
            onClick={() => onSelectMember(null)}
          >
            Gunakan Tamu (Umum)
          </button>

          {tab === 'search' && (
            <>
              <div style={{ position: 'relative', marginBottom: 12 }}>
                <Search size={15} style={{ position: 'absolute', left: 13, top: 12.5, color: 'var(--text-dim)' }} />
                <input
                  className="form-control"
                  style={{ paddingLeft: 36 }}
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Cari nama pelanggan atau nomor HP (08xx)..."
                  autoFocus
                />
              </div>

              <div style={{ maxHeight: 280, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
                {filtered.map(c => {
                  const selected = c.id === currentCustomerId;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onSelectMember(c.id)}
                      className={`btn ${selected ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ width: '100%', justifyContent: 'space-between', padding: '11px 14px', borderRadius: 14 }}
                    >
                      <div style={{ textAlign: 'left' }}>
                        <div style={{ fontSize: 13.5, fontWeight: 800 }}>{c.name}</div>
                        <div style={{ fontSize: 11.5, opacity: selected ? 0.9 : 0.7 }}>{c.phone || 'Member Welasih'}</div>
                      </div>
                      <span className={`badge ${selected ? 'badge-muted' : 'badge-accent'}`}>
                        <Star size={11} /> {formatNumber(c.loyaltyPoints)} Poin
                      </span>
                    </button>
                  );
                })}

                {!filtered.length && (
                  <div style={{ textAlign: 'center', padding: '22px 12px', color: 'var(--text-muted)', fontSize: 13 }}>
                    <p style={{ marginBottom: 10 }}>Member <strong>&ldquo;{query}&rdquo;</strong> belum terdaftar.</p>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm btn-pill"
                      onClick={() => {
                        if (/^\d+$/.test(query.trim())) setRegPhone(query.trim());
                        else setRegName(query.trim());
                        setTab('register');
                      }}
                    >
                      <UserPlus size={14} /> Daftarkan sebagai Member Baru
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'register' && (
            <form onSubmit={handleRegister}>
              <div className="form-group">
                <label className="form-label">Nama Lengkap Pelanggan *</label>
                <input
                  className="form-control"
                  value={regName}
                  onChange={e => setRegName(e.target.value)}
                  placeholder="Contoh: Rina Kusuma"
                  autoFocus
                />
              </div>
              <div className="form-group">
                <label className="form-label">Nomor WhatsApp / HP *</label>
                <input
                  className="form-control tabular"
                  inputMode="tel"
                  value={regPhone}
                  onChange={e => setRegPhone(e.target.value)}
                  placeholder="Contoh: 081234567890"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Email (Opsional)</label>
                <input
                  className="form-control"
                  type="email"
                  value={regEmail}
                  onChange={e => setRegEmail(e.target.value)}
                  placeholder="rina@email.com"
                />
              </div>
              <button type="submit" className="btn btn-primary btn-pill btn-block" style={{ height: 44 }} disabled={saving}>
                <UserPlus size={15} /> {saving ? 'Menyimpan...' : 'Simpan & Pasang ke Pesanan'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function PromoPickerModal({ discounts, appliedDiscount, subtotal, hasMember, onApply, onClear, onClose }) {
  const [codeInput, setCodeInput] = useState('');
  const today = new Date().toISOString().split('T')[0];

  const validDiscounts = discounts.filter(d =>
    d.isActive &&
    (!d.startDate || d.startDate <= today) &&
    (!d.endDate || d.endDate >= today)
  );

  function tryCode(e) {
    e.preventDefault();
    const q = codeInput.trim().toLowerCase();
    if (!q) return;
    const found = validDiscounts.find(d =>
      (d.code && d.code.toLowerCase() === q) ||
      d.name.toLowerCase().includes(q)
    );
    if (!found) {
      toast('Kode voucer tidak ditemukan atau sudah kedaluwarsa', 'error');
      return;
    }
    if (found.memberOnly && !hasMember) {
      toast('Voucer ini khusus pelanggan Member', 'warning');
      return;
    }
    if ((found.minPurchase || 0) > subtotal) {
      toast(`Minimum subtotal belanja ${formatCurrency(found.minPurchase)}`, 'warning');
      return;
    }
    onApply(found);
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className={`modal ${craft.modalAnimated}`} onClick={e => e.stopPropagation()} style={{ maxWidth: 460 }}>
        <div className="modal-header">
          <div>
            <div className="modal-title">Voucer & Diskon</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Subtotal pesanan saat ini: <strong>{formatCurrency(subtotal)}</strong>
            </div>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Tutup">
            <X size={15} />
          </button>
        </div>

        <div className="modal-body">
          <form onSubmit={tryCode} style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            <input
              className="form-control"
              value={codeInput}
              onChange={e => setCodeInput(e.target.value)}
              placeholder="Ketik kode promo (mis: HAPPY15 / SORE5K)..."
            />
            <button type="submit" className="btn btn-primary" style={{ borderRadius: 12 }}>Pakai</button>
          </form>

          {validDiscounts.map(d => {
            const needMember = d.memberOnly && !hasMember;
            const needMin = (d.minPurchase || 0) > subtotal;
            const disabled = needMember || needMin;
            const isSelected = appliedDiscount?.id === d.id;

            return (
              <div key={d.id} className={`voucher-ticket${isSelected ? ' active' : ''}`} style={{ opacity: disabled ? 0.58 : 1 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <span style={{ fontSize: 13.5, fontWeight: 800 }}>{d.name}</span>
                    {d.code && <span className="badge badge-accent">{d.code}</span>}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3 }}>
                    Potongan {d.type === 'percent' ? `${d.value}%` : `${formatCurrency(d.value)} / transaksi`}
                    {d.minPurchase > 0 ? ` · Min. ${formatCurrency(d.minPurchase)}` : ' · Tanpa min. belanja'}
                    {d.memberOnly ? ' · Khusus Member' : ''}
                  </div>
                  {needMember && (
                    <div style={{ fontSize: 11, color: 'var(--warning)', fontWeight: 700, marginTop: 3 }}>
                      Pilih pelanggan Member terlebih dahulu
                    </div>
                  )}
                  {!needMember && needMin && (
                    <div style={{ fontSize: 11, color: 'var(--warning)', fontWeight: 700, marginTop: 3 }}>
                      Kurang {formatCurrency(d.minPurchase - subtotal)} lagi
                    </div>
                  )}
                </div>

                {isSelected ? (
                  <button type="button" className="btn btn-danger btn-xs" onClick={onClear}>Lepas</button>
                ) : (
                  <button type="button" className="btn btn-primary btn-xs" disabled={disabled} onClick={() => onApply(d)}>
                    Gunakan
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function CenteredPaymentModal({
  totals,
  cart,
  orderType,
  tableTag,
  customerLabel,
  settings,
  appliedDiscount,
  redeemPoints,
  onTogglePoints,
  onSubmit,
  onClose,
  processing,
}) {
  const [baseMethod, setBaseMethod] = useState('Tunai');
  const [splitWithCash, setSplitWithCash] = useState(false);
  const [cashGiven, setCashGiven] = useState('');
  const [splitNonCash, setSplitNonCash] = useState('');
  const [splitCash, setSplitCash] = useState('');
  const [edcBank, setEdcBank] = useState('BCA');
  const [edcApproval, setEdcApproval] = useState('');

  const dineInLabel = resolveOrderLabel({
    orderType,
    enableTableNumber: !!(settings && settings.enableTableNumber),
    tableNumber: tableTag,
    guestLabel: customerLabel,
  });
  const orderLabel = orderType === 'Dine-in'
    ? dineInLabel
    : String(customerLabel || '').trim().slice(0, 40);
  const serviceBadgeText = [orderType, orderLabel].filter(Boolean).join(' · ');

  const total = totals.total;
  const effectiveMethod = baseMethod === 'Tunai' ? 'Tunai' : splitWithCash ? `Tunai+${baseMethod}` : baseMethod;
  const given = parseRupiah(cashGiven);
  const splitO = parseRupiah(splitNonCash);
  const splitC = parseRupiah(splitCash);

  let cashPortion = total;
  let qrisPortion = 0;
  if (effectiveMethod === 'QRIS') {
    cashPortion = 0;
    qrisPortion = total;
  } else if (effectiveMethod === 'EDC') {
    cashPortion = 0;
  } else if (effectiveMethod === 'Tunai+QRIS') {
    qrisPortion = Math.min(total, splitO);
    cashPortion = Math.max(0, total - qrisPortion);
  } else if (effectiveMethod === 'Tunai+EDC') {
    cashPortion = Math.max(0, total - Math.min(total, splitO));
  }

  const change = effectiveMethod === 'Tunai'
    ? given - total
    : splitWithCash
      ? splitC - cashPortion
      : 0;

  const suggestions = useMemo(() => smartCashSuggestions(total), [total]);

  function handleConfirm() {
    if (effectiveMethod === 'Tunai' && total > 0 && given < total) {
      toast('Uang tunai diterima masih kurang dari total tagihan', 'error');
      return;
    }
    if (splitWithCash && (splitO <= 0 || splitO >= total)) {
      toast(`Isi nominal ${baseMethod} sebagian (lebih kecil dari total tagihan)`, 'warning');
      return;
    }
    if (splitWithCash && splitC < cashPortion) {
      toast('Uang tunai pendamping kurang dari sisa tagihan tunai', 'error');
      return;
    }
    const received = effectiveMethod === 'Tunai'
      ? (total > 0 ? given : 0)
      : splitWithCash
        ? splitC
        : total;
    onSubmit({
      paymentMethod: effectiveMethod,
      cashAmount: cashPortion,
      qrisAmount: qrisPortion,
      cashReceived: received,
      changeDue: Math.max(0, change),
      edcBank: baseMethod === 'EDC' ? edcBank : null,
      edcApproval: baseMethod === 'EDC' ? edcApproval.trim() : null,
    });
  }

  return (
    <div className="modal-overlay" onClick={() => !processing && onClose()}>
      <div className={`modal modal-pay ${craft.modalAnimated}`} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">Penyelesaian Pembayaran</div>
          <button type="button" className="modal-close" onClick={onClose} disabled={processing} aria-label="Tutup">
            <X size={15} />
          </button>
        </div>

        <div className="modal-body">
          <div className="pay-modal-grid">
            <div className="pay-summary-box">
              <div style={{ overflowY: 'auto', paddingRight: 4, marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                  <div className="form-label" style={{ marginBottom: 0 }}>
                    Rincian Menu ({cart.reduce((s, i) => s + i.qty, 0)} Item)
                  </div>
                  <span className="badge badge-muted" style={{ flexShrink: 0 }}>
                    {serviceBadgeText}
                  </span>
                </div>
                {cart.map(it => {
                  const itemMode = it.fulfillmentType || orderType;
                  const detailParts = [
                    it.cupSize && isDrinkCategory(it.category) ? (it.cupSize === 'big' ? 'Big Size' : 'Regular') : null,
                    ...(it.mods || []).filter(m => !/^(big size|regular)$/i.test(m)),
                    itemMode !== orderType ? itemMode : null,
                  ].filter(Boolean);
                  return (
                    <div key={it.key} style={{ padding: '7px 0', borderBottom: '1px solid var(--border)', fontSize: 12.5 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                        <span>{it.qty}x {it.name}{it.variant ? ` (${it.variant})` : ''}</span>
                        <span className="tabular">{formatCurrency(it.subtotal)}</span>
                      </div>
                      {detailParts.length > 0 && (
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{detailParts.join(' · ')}</div>
                      )}
                      {it.note && (
                        <div style={{ fontSize: 11, color: 'var(--accent)', fontStyle: 'italic' }}>Catatan: {it.note}</div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div>
                {totals.customer && totals.customer.loyaltyPoints > 0 && (
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 11px', borderRadius: 12, background: redeemPoints ? 'var(--success-bg)' : 'var(--surface)', border: '1px solid var(--border)', marginBottom: 10, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                    <input type="checkbox" checked={redeemPoints} onChange={e => onTogglePoints(e.target.checked)} />
                    <Star size={13} color="var(--warning)" />
                    <span style={{ flex: 1 }}>Tukar {totals.customer.loyaltyPoints} Poin</span>
                    <span style={{ color: 'var(--success)' }}>
                      -{formatCurrency(Math.min(totals.customer.loyaltyPoints * (settings.pointsValue || POINTS_VALUE), Math.max(0, totals.subtotal - totals.itemDiscount)))}
                    </span>
                  </label>
                )}

                <div style={{ borderTop: '1px dashed var(--border-strong)', paddingTop: 10, fontSize: 12.5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', marginBottom: 4 }}>
                    <span>Subtotal</span>
                    <span className="tabular">{formatCurrency(totals.subtotal)}</span>
                  </div>
                  {totals.itemDiscount > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--success)', marginBottom: 4 }}>
                      <span>Diskon Promo{appliedDiscount?.name ? ` (${appliedDiscount.name})` : ''}</span>
                      <span className="tabular">-{formatCurrency(totals.itemDiscount)}</span>
                    </div>
                  )}
                  {totals.pointsDiscount > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--success)', marginBottom: 4 }}>
                      <span>Potongan Poin ({totals.pointsUsed}p)</span>
                      <span className="tabular">-{formatCurrency(totals.pointsDiscount)}</span>
                    </div>
                  )}
                  {totals.packagingFee > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', marginBottom: 4 }}>
                      <span>Biaya Kemasan ({totals.packagingQty}x)</span>
                      <span className="tabular">{formatCurrency(totals.packagingFee)}</span>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 18, fontWeight: 800, marginTop: 6 }}>
                    <span>Total Tagihan</span>
                    <span className="tabular" style={{ color: 'var(--accent)', fontSize: 22 }}>{formatCurrency(total)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <div className="form-label">Metode Pembayaran</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 12 }}>
                {CORE_PAYMENTS.map(m => {
                  const Icon = m.icon;
                  const active = baseMethod === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setBaseMethod(m.id);
                        if (m.id === 'Tunai') setSplitWithCash(false);
                      }}
                      className={`btn ${active ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ flexDirection: 'column', gap: 3, padding: '10px 6px', borderRadius: 16 }}
                    >
                      <Icon size={18} />
                      <span style={{ fontSize: 13 }}>{m.label}</span>
                      <span style={{ fontSize: 10, opacity: active ? 0.88 : 0.6, fontWeight: 600 }}>{m.sub}</span>
                    </button>
                  );
                })}
              </div>

              {baseMethod !== 'Tunai' && total > 0 && (
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px', borderRadius: 12, background: splitWithCash ? 'var(--accent-subtle)' : 'var(--surface-subtle)', border: '1px solid var(--border)', fontSize: 12, fontWeight: 700, marginBottom: 12, cursor: 'pointer' }}>
                  <input type="checkbox" checked={splitWithCash} onChange={e => setSplitWithCash(e.target.checked)} />
                  <Split size={14} color="var(--accent)" />
                  <span>Split Bill (Sebagian Tunai + Sebagian {baseMethod})</span>
                </label>
              )}

              {effectiveMethod === 'Tunai' && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                    <label className="form-label" style={{ marginBottom: 0 }}>Nominal Tunai Diterima (Rp)</label>
                    {cashGiven && (
                      <button type="button" className="btn btn-secondary btn-xs" onClick={() => setCashGiven('')}>
                        Bersihkan
                      </button>
                    )}
                  </div>
                  <input
                    className="form-control tabular"
                    inputMode="numeric"
                    value={cashGiven}
                    onChange={e => setCashGiven(formatInputRupiah(e.target.value))}
                    placeholder="Masukkan nominal uang diterima"
                    style={{ textAlign: 'right', fontSize: 18, fontWeight: 800, height: 44 }}
                  />
                  <div className="denom-grid">
                    <button type="button" className="denom-btn" onClick={() => setCashGiven(formatInputRupiah(String(total)))}>
                      Uang Pas
                    </button>
                    {suggestions.map(nom => (
                      <button key={nom} type="button" className="denom-btn" onClick={() => setCashGiven(formatInputRupiah(String(nom)))}>
                        Rp {formatNumber(nom / 1000)}rb
                      </button>
                    ))}
                  </div>

                  <TouchNumpad value={cashGiven} onChange={setCashGiven} />

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: 10,
                      padding: '10px 14px',
                      borderRadius: 14,
                      background: given >= total ? 'var(--success-bg)' : 'var(--surface-subtle)',
                      color: given >= total ? 'var(--success)' : 'var(--text-muted)',
                      fontWeight: 800,
                      fontSize: 13.5,
                    }}
                  >
                    <span>{given >= total ? 'Uang Kembalian' : 'Menunggu Nominal'}</span>
                    <span className="tabular" style={{ fontSize: 16 }}>
                      {given >= total ? formatCurrency(change) : given > 0 ? `Kurang ${formatCurrency(total - given)}` : formatCurrency(0)}
                    </span>
                  </div>
                </div>
              )}

              {baseMethod === 'QRIS' && !splitWithCash && (
                <div className="qr-card" style={{ padding: 20 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 800, marginBottom: 10 }}>QRIS Dinamis Welasih Coffee</div>
                  <div className="qr-box">
                    <QRMatrix data={`WELASIH|${total}`} size={148} />
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--accent)', marginTop: 10 }} className="tabular">
                    {formatCurrency(total)}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                    NMID: ID102908821901 · Otomatis Terverifikasi
                  </div>
                </div>
              )}

              {baseMethod === 'EDC' && (
                <div style={{ background: 'var(--surface-subtle)', borderRadius: 16, padding: 14, marginBottom: splitWithCash ? 10 : 0 }}>
                  <label className="form-label">Pilih Mesin Terminal Bank</label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, marginBottom: 12 }}>
                    {EDC_BANKS.map(b => (
                      <button
                        key={b}
                        type="button"
                        className={`btn btn-sm ${edcBank === b ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => setEdcBank(b)}
                      >
                        {b}
                      </button>
                    ))}
                  </div>
                  <label className="form-label">Nomor Approval Struk EDC (Opsional)</label>
                  <input
                    className="form-control tabular"
                    value={edcApproval}
                    onChange={e => setEdcApproval(e.target.value)}
                    placeholder="Contoh: 482910"
                    maxLength={8}
                    style={{ background: 'var(--surface)' }}
                  />
                </div>
              )}

              {splitWithCash && (
                <div style={{ background: 'var(--surface-subtle)', borderRadius: 16, padding: 14 }}>
                  <div className="form-group">
                    <label className="form-label">1. Nominal via {baseMethod} (Rp)</label>
                    <input
                      className="form-control tabular"
                      style={{ background: 'var(--surface)', textAlign: 'right', fontWeight: 800 }}
                      value={splitNonCash}
                      onChange={e => {
                        const f = formatInputRupiah(e.target.value);
                        setSplitNonCash(f);
                        setSplitCash(formatInputRupiah(String(Math.max(0, total - parseRupiah(f)))));
                      }}
                      placeholder="0"
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 6 }}>
                    <label className="form-label">2. Sisa Tagihan Tunai ({formatCurrency(cashPortion)}) - Uang Diterima</label>
                    <input
                      className="form-control tabular"
                      style={{ background: 'var(--surface)', textAlign: 'right', fontWeight: 800 }}
                      value={splitCash}
                      onChange={e => setSplitCash(formatInputRupiah(e.target.value))}
                      placeholder="0"
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700, color: 'var(--success)' }}>
                    <span>Masuk Kas Laci: {formatCurrency(cashPortion)}</span>
                    <span>Kembalian: {formatCurrency(Math.max(0, change))}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary btn-pill" onClick={onClose} disabled={processing}>
            Kembali ke Keranjang
          </button>
          <button
            type="button"
            className="btn btn-primary btn-pill"
            style={{ minWidth: 230, height: 46, fontSize: 14 }}
            disabled={processing}
            onClick={handleConfirm}
          >
            {processing ? 'Memproses...' : `Selesaikan Pembayaran · ${formatCurrency(total)}`}
          </button>
        </div>
      </div>
    </div>
  );
}

function PaymentSuccessReceiptModal({ receipt, settings, onClose }) {
  const [view, setView] = useState('struk');
  const s = settings || {};
  const customerDisplay = receipt.customerName || receipt.guestName || 'Tamu Umum';
  const showTable = !!(s.enableTableNumber && receipt.orderType === 'Dine-in' && receipt.tableTag);
  const serviceTag = showTable ? receipt.tableTag : receipt.orderType;
  const clockLabel = formatClockWib(receipt.createdAt);
  const { barItems, kitchenItems } = splitOrderByStation(receipt);
  const cupStickers = expandCupStickers(receipt);
  const breakdown = resolveReceiptBreakdown(receipt);

  const tabs = [
    { id: 'struk', label: 'Struk' },
    ...(barItems.length > 0 ? [{ id: 'sticker', label: 'Stiker Cup' }] : []),
    ...(kitchenItems.length > 0 ? [{ id: 'kitchen', label: 'Tiket Dapur' }] : []),
  ];

  function handlePrint() {
    const printableOrder = {
      ...receipt,
      businessName: s.businessName || 'Welasih Coffee',
      receiptFooter: s.receiptFooter || 'Terima kasih sudah mampir ke Welasih Coffee. Sampai jumpa lagi!',
      customerName: customerDisplay,
      orderType: serviceTag,
      clockLabel,
      subtotal: breakdown.subtotal,
      discount: breakdown.totalDiscount,
      promoDiscount: breakdown.promoDiscount,
      discountAmount: breakdown.promoDiscount,
      discountName: breakdown.discountName,
      pointsDiscount: breakdown.pointsDiscount,
      packagingFee: breakdown.packagingFee,
      packagingQty: breakdown.packagingQty,
      tax: breakdown.tax,
      total: breakdown.finalTotal,
      cashReceived: breakdown.cashReceived,
      changeDue: breakdown.changeDue,
    };
    if (view === 'sticker') {
      printBarStickers(printableOrder);
      return;
    }
    if (view === 'kitchen') {
      printKitchenTicket(printableOrder);
      return;
    }
    printCustomerReceipt(printableOrder);
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className={`modal modal-md ${craft.modalAnimated}`} onClick={e => e.stopPropagation()} style={{ maxWidth: 440 }}>
        <div className="modal-header">
          <div className="seg-tabs">
            {tabs.map(tab => (
              <button
                key={tab.id}
                type="button"
                className={`seg-tab${view === tab.id ? ' active' : ''}`}
                onClick={() => setView(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Tutup">
            <X size={15} />
          </button>
        </div>

        <div className="modal-body">
          <div className={craft.paidBanner}>
            <span className={craft.paidBannerLeft}>
              <Check size={16} strokeWidth={2.8} />
              <span>Pembayaran selesai · {receipt.id}</span>
            </span>
            {breakdown.changeDue > 0 ? (
              <span className="tabular">Kembali {formatCurrency(breakdown.changeDue)}</span>
            ) : (
              <span>{receipt.paymentMethod}</span>
            )}
          </div>

          {view === 'struk' && (
            <div className={craft.receiptPaper}>
              <div style={{ textAlign: 'center', fontWeight: 800, fontSize: 14 }}>
                {s.businessName || 'Welasih Coffee'}
              </div>
              <div style={{ textAlign: 'center', fontSize: 10.5, color: 'var(--text-muted)', marginBottom: 8 }}>
                {receipt.id} · {customerDisplay} · {serviceTag} · {clockLabel}
              </div>
              <div className="sticker-line" />
              {receipt.items.map((it, idx) => (
                <div key={idx} style={{ marginBottom: 5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, gap: 8 }}>
                    <span>{it.qty}x {it.name}{it.variant ? ` (${it.variant})` : ''}</span>
                    <span style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>{formatNumber(it.subtotal)}</span>
                  </div>
                  {(it.mods?.length > 0 || (it.fulfillmentType && it.fulfillmentType !== receipt.orderType)) && (
                    <div style={{ fontSize: 10.5, color: 'var(--accent)' }}>
                      + {[
                        ...(it.mods || []),
                        it.fulfillmentType && it.fulfillmentType !== receipt.orderType ? it.fulfillmentType : null,
                      ].filter(Boolean).join(', ')}
                    </div>
                  )}
                  {it.note && (
                    <div style={{ fontSize: 10.5, fontWeight: 700 }}>Catatan: {it.note}</div>
                  )}
                </div>
              ))}
              <div className="sticker-line" />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, gap: 8 }}>
                <span>Subtotal</span>
                <span style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>{formatNumber(breakdown.subtotal)}</span>
              </div>
              {breakdown.promoDiscount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--success)', gap: 8 }}>
                  <span>{breakdown.discountName ? `Diskon (${breakdown.discountName})` : 'Diskon Promo'}</span>
                  <span style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>-{formatNumber(breakdown.promoDiscount)}</span>
                </div>
              )}
              {breakdown.pointsDiscount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--success)', gap: 8 }}>
                  <span>Potongan Poin</span>
                  <span style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>-{formatNumber(breakdown.pointsDiscount)}</span>
                </div>
              )}
              {breakdown.packagingFee > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, gap: 8 }}>
                  <span>{breakdown.packagingQty > 0 ? `Biaya Kemasan (${breakdown.packagingQty}x)` : 'Biaya Kemasan'}</span>
                  <span style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>{formatNumber(breakdown.packagingFee)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 13.5, marginTop: 3, gap: 8 }}>
                <span>TOTAL</span>
                <span style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>{formatCurrency(breakdown.finalTotal)}</span>
              </div>
              <div className="sticker-line" />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, gap: 8 }}>
                <span>Pembayaran</span>
                <span style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>{receipt.paymentMethod}{receipt.edcBank ? ` - ${receipt.edcBank}` : ''}</span>
              </div>
              {breakdown.isCashInvolved && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, gap: 8 }}>
                    <span>Tunai Diterima</span>
                    <span style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>{formatCurrency(breakdown.cashReceived)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, gap: 8 }}>
                    <span>Kembalian</span>
                    <span style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>{formatCurrency(breakdown.changeDue)}</span>
                  </div>
                </>
              )}
              {s.receiptFooter && (
                <>
                  <div className="sticker-line" />
                  <div style={{ textAlign: 'center', fontSize: 11, color: 'var(--text-muted)' }}>{s.receiptFooter}</div>
                </>
              )}
            </div>
          )}

          {view === 'sticker' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
              {cupStickers.map((st, idx) => (
                <div key={idx} className="sticker">
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span className="sticker-brand">welasih</span>
                    <strong>{String(st.serviceType || serviceTag).toUpperCase()}</strong>
                  </div>
                  <div className="sticker-line" />
                  <div style={{ fontWeight: 800, fontSize: 13.5 }}>
                    1x {st.name}{st.variant ? ` (${st.variant})` : ''}
                  </div>
                  <div className="sticker-mods">
                    {st.mods?.length ? st.mods.join(' · ') : (st.cupSize === 'big' ? 'Big Size' : 'Regular')}
                  </div>
                  {st.note && (
                    <div style={{ fontSize: 10.5, fontWeight: 700, color: '#181C25', marginTop: 3 }}>* {st.note}</div>
                  )}
                  <div className="sticker-line" />
                  <div className="sticker-row">
                    <span><strong>{customerDisplay}</strong> ({st.cupIndex}/{st.cupTotal})</span>
                    <span>{clockLabel}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {view === 'kitchen' && (
            <div className={craft.receiptPaper}>
              <div style={{ textAlign: 'center', fontWeight: 800, fontSize: 13, marginBottom: 4 }}>
                TIKET DAPUR / KITCHEN
              </div>
              <div style={{ textAlign: 'center', fontSize: 10.5, color: 'var(--text-muted)', marginBottom: 8 }}>
                {receipt.id} · {customerDisplay} · {clockLabel}
              </div>
              <div className="sticker-line" />
              {kitchenItems.map((it, idx) => (
                <div key={idx} style={{ marginBottom: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 12.5 }}>
                    <span>{it.qty}x {it.name}</span>
                    <span>{String(it.fulfillmentType || receipt.orderType).toUpperCase()}</span>
                  </div>
                  {it.note && (
                    <div style={{ fontSize: 10.5, fontWeight: 700, marginTop: 2 }}>Catatan: {it.note}</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
          <button type="button" className="btn btn-secondary btn-pill btn-sm" onClick={handlePrint}>
            <Printer size={13} />
            <span>
              {view === 'sticker' ? 'Cetak Stiker' : view === 'kitchen' ? 'Cetak Tiket Dapur' : 'Cetak Struk'}
            </span>
          </button>
          <button type="button" className="btn btn-primary btn-pill" onClick={onClose}>
            Transaksi Baru
          </button>
        </div>
      </div>
    </div>
  );
}

export default function KasirPage() {
  const [user, setUser] = useState(null);
  const [products, setProducts] = useState([]);
  const [rawMaterials, setRawMaterials] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [discounts, setDiscounts] = useState([]);
  const [settings, setSettings] = useState({});
  const [activeShift, setActiveShift] = useState(null);
  const [openBills, setOpenBills] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');

  const [orderType, setOrderType] = useState('Dine-in');
  const [tableTag, setTableTag] = useState('');
  const [customerId, setCustomerId] = useState(null);
  const [guestName, setGuestName] = useState('');
  const [cart, setCart] = useState([]);
  const [redeemPoints, setRedeemPoints] = useState(false);
  const [appliedDiscount, setAppliedDiscount] = useState(null);

  const [configModal, setConfigModal] = useState(null);
  const [customerModal, setCustomerModal] = useState(false);
  const [promoModal, setPromoModal] = useState(false);
  const [saveBillModal, setSaveBillModal] = useState(false);
  const [billLabelInput, setBillLabelInput] = useState('');
  const [billNoteInput, setBillNoteInput] = useState('');
  const [openBillListModal, setOpenBillListModal] = useState(false);
  const [openBillSearch, setOpenBillSearch] = useState('');
  const [payModal, setPayModal] = useState(false);
  const [payProcessing, setPayProcessing] = useState(false);
  const [completedReceipt, setCompletedReceipt] = useState(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const searchRef = useRef(null);

  const loadAll = useCallback(async () => {
    const [ps, rms, cs, ds, st, shifts] = await Promise.all([
      api.getProducts(),
      api.getRawMaterials(),
      api.getCustomers(),
      api.getDiscounts(),
      api.getSettings(),
      api.getShifts(),
    ]);
    setProducts(ps);
    setRawMaterials(rms);
    setCustomers(cs);
    setDiscounts(ds);
    setSettings({ takeawayPackagingFee: 2000, ...(st || {}) });
    setActiveShift((shifts || []).find(s => s.status === 'active') || null);
    setLoading(false);
  }, []);

  useEffect(() => {
    setUser(getUser());
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    setOpenBills(JSON.parse(localStorage.getItem('welasih_held_orders') || '[]'));
  }, []);

  const categories = useMemo(() => {
    const existing = [...new Set(products.map(p => p.category))];
    return CATEGORY_ORDER.filter(c => existing.includes(c)).concat(existing.filter(c => !CATEGORY_ORDER.includes(c)));
  }, [products]);

  const categoryCounts = useMemo(() => {
    const map = {};
    products.forEach(p => {
      map[p.category] = (map[p.category] || 0) + 1;
    });
    return map;
  }, [products]);

  const maxCraftable = useCallback(
    (product, variantName, currentCart, cust = {}) =>
      getMaxCraftableQty(product, variantName, rawMaterials, currentCart || cart, products, cust),
    [rawMaterials, cart, products]
  );

  const filtered = useMemo(() => {
    return products.filter(p => {
      if (category && p.category !== category) return false;
      if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [products, category, search]);

  function cartTotals() {
    const customer = customers.find(c => c.id === customerId);
    const subtotal = cart.reduce((s, i) => s + i.subtotal, 0);
    const totalHpp = cart.reduce((s, i) => s + i.hpp * i.qty, 0);
    const itemDiscount = computeOrderDiscount(cart, appliedDiscount, customer);

    const maxRedeemableRp = Math.max(0, subtotal - itemDiscount);
    const ptVal = settings.pointsValue || POINTS_VALUE;
    let pointsDiscount = 0;
    let pointsUsed = 0;
    if (customer && redeemPoints && customer.loyaltyPoints > 0 && ptVal > 0) {
      pointsUsed = Math.min(customer.loyaltyPoints, Math.floor(maxRedeemableRp / ptVal));
      pointsDiscount = pointsUsed * ptVal;
    }

    const packaging = calculateTakeawayFee(
      cart,
      orderType,
      settings?.takeawayPackagingFee ?? 2000
    );
    const total = Math.max(0, subtotal - itemDiscount - pointsDiscount + packaging.total);
    return {
      subtotal,
      markup: 0,
      itemDiscount,
      pointsDiscount,
      pointsUsed,
      packagingFee: packaging.total,
      packagingQty: packaging.totalQty,
      packagingUnitFee: packaging.unitFee,
      takeawayBarQty: packaging.barQty,
      takeawayKitchenQty: packaging.kitchenQty,
      total,
      totalHpp,
      customer,
    };
  }

  function handleChangeOrderType(nextMode) {
    setOrderType(nextMode);
    setCart(prev => {
      const merged = new Map();
      prev.forEach(item => {
        const baseKey = item.key.replace(/::(Dine-in|Takeaway)$/, '');
        const nextKey = `${baseKey}::${nextMode}`;
        if (merged.has(nextKey)) {
          const ex = merged.get(nextKey);
          const nq = ex.qty + item.qty;
          merged.set(nextKey, { ...ex, qty: nq, subtotal: nq * ex.price });
        } else {
          merged.set(nextKey, { ...item, key: nextKey, fulfillmentType: nextMode });
        }
      });
      return Array.from(merged.values());
    });
  }

  function toggleItemFulfillment(key) {
    setCart(prev => {
      const target = prev.find(i => i.key === key);
      if (!target) return prev;
      const currentMode = target.fulfillmentType || orderType;
      const nextMode = currentMode === 'Takeaway' ? 'Dine-in' : 'Takeaway';
      const baseKey = target.key.replace(/::(Dine-in|Takeaway)$/, '');
      const nextKey = `${baseKey}::${nextMode}`;
      const duplicate = prev.find(i => i.key === nextKey && i.key !== key);
      if (duplicate) {
        const mergedQty = duplicate.qty + target.qty;
        return prev
          .filter(i => i.key !== key)
          .map(i => (i.key === nextKey ? { ...i, qty: mergedQty, subtotal: mergedQty * i.price } : i));
      }
      return prev.map(i => (i.key === key ? { ...i, key: nextKey, fulfillmentType: nextMode } : i));
    });
  }

  function upsertCartItem(
    product,
    {
      editKey,
      initialFulfillment = null,
      variantName,
      qty = 1,
      unitPrice,
      cupSize = 'regular',
      note = '',
      customizations = {},
      addons = {},
    }
  ) {
    const variant = variantName && product.variants ? product.variants.find(v => v.name === variantName) : null;
    const price = unitPrice || (variant ? variant.price : product.price);
    const itemFulfillment = initialFulfillment || orderType;
    const newKey = `${product.id}::${variantName || ''}::${cupSize}::${JSON.stringify(customizations)}::${note}::${itemFulfillment}`;

    const baseCart = editKey ? cart.filter(i => i.key !== editKey) : cart;
    const existing = baseCart.find(i => i.key === newKey);
    const others = baseCart.filter(i => i.key !== newKey);
    const maxTotal = maxCraftable(product, variantName, others, customizations);
    const nextQty = (existing ? existing.qty : 0) + qty;

    if (nextQty > maxTotal) {
      toast(`Stok bahan baku mencukupi maks ${maxTotal} porsi`, 'warning');
      return;
    }

    const hpp = computeHpp(product, variantName, rawMaterials, customizations);
    const isDrink = isDrinkCategory(product.category);
    const mods = [
      addons.sugar && addons.sugar !== 'Normal 100%' ? addons.sugar : null,
      addons.ice && addons.ice !== 'Normal Ice' ? addons.ice : null,
      addons.milk && addons.milk !== 'Regular' ? addons.milk : null,
      addons.extraShot ? 'Extra Espresso Shot' : null,
      isDrink ? (cupSize === 'big' ? 'Big Size' : 'Regular') : null,
    ].filter(Boolean);

    if (existing) {
      setCart(baseCart.map(i => (i.key === newKey ? { ...i, qty: nextQty, subtotal: nextQty * price } : i)));
    } else {
      setCart([
        ...baseCart,
        {
          key: newKey,
          productId: product.id,
          name: product.name,
          category: product.category,
          variant: variantName,
          cupSize: isDrink ? cupSize : 'regular',
          fulfillmentType: itemFulfillment,
          price,
          qty,
          subtotal: price * qty,
          hpp: hpp || 0,
          customizations,
          mods,
          note,
        },
      ]);
    }
    toast(editKey ? `${product.name} diperbarui` : `${qty}x ${product.name} ditambahkan`, 'success');
  }

  function updateQty(key, delta) {
    const item = cart.find(i => i.key === key);
    if (!item) return;
    const product = products.find(p => p.id === item.productId);
    if (!product) return;
    if (delta > 0) {
      const others = cart.filter(i => i.key !== key);
      const max = maxCraftable(product, item.variant, others, item.customizations);
      if (item.qty + 1 > max) {
        toast(`Batas stok bahan baku maks ${max} porsi`, 'warning');
        return;
      }
    }
    setCart(prev => prev.map(i => {
      if (i.key !== key) return i;
      const nq = i.qty + delta;
      return nq <= 0 ? null : { ...i, qty: nq, subtotal: nq * i.price };
    }).filter(Boolean));
  }

  function promptSaveOpenBill() {
    if (!cart.length) return;
    const member = customers.find(c => c.id === customerId);
    setBillLabelInput(member?.name || guestName || '');
    setBillNoteInput('');
    setSaveBillModal(true);
  }

  function confirmSaveOpenBill(e) {
    e.preventDefault();
    const customerLabel = billLabelInput.trim();
    if (!customerLabel) {
      toast('Masukkan Nama Pelanggan untuk identifikasi Open Bill', 'warning');
      return;
    }
    const bill = {
      id: `BILL-${Date.now()}`,
      customerLabel,
      note: billNoteInput.trim(),
      cart,
      orderType,
      tableTag: settings.enableTableNumber && orderType === 'Dine-in' ? tableTag : null,
      customerId,
      guestName: customerId ? '' : customerLabel,
      totalPreview: cart.reduce((s, i) => s + i.subtotal, 0),
      createdAt: new Date().toISOString(),
    };
    const next = [bill, ...openBills];
    setOpenBills(next);
    localStorage.setItem('welasih_held_orders', JSON.stringify(next));
    setCart([]);
    setCustomerId(null);
    setGuestName('');
    setAppliedDiscount(null);
    setRedeemPoints(false);
    setSaveBillModal(false);
    setMobileCartOpen(false);
    toast(`Open Bill atas nama "${customerLabel}" disimpan`, 'success');
  }

  function resumeOpenBill(bill) {
    const rem = openBills.filter(b => b.id !== bill.id);
    setOpenBills(rem);
    localStorage.setItem('welasih_held_orders', JSON.stringify(rem));
    const billOrderType = bill.orderType || 'Dine-in';
    const restoredCart = (bill.cart || []).map(item => ({
      ...item,
      fulfillmentType: item.fulfillmentType || billOrderType,
    }));
    setCart(restoredCart);
    setOrderType(billOrderType);
    if (bill.tableTag) setTableTag(bill.tableTag);
    setCustomerId(bill.customerId || null);
    setGuestName(bill.guestName || (!bill.customerId ? bill.customerLabel : '') || '');
    setOpenBillListModal(false);
    toast(`Open Bill "${bill.customerLabel}" dilanjutkan`, 'success');
  }

  async function executeOrderPayment(payData) {
    const t = cartTotals();
    setPayProcessing(true);
    try {
      const itemsPayload = cart.map(({ key, ...i }) => ({
        ...i,
        fulfillmentType: i.fulfillmentType || orderType,
      }));
      const created = await api.createOrder({
        items: itemsPayload,
        paymentMethod: payData.paymentMethod,
        cashAmount: payData.cashAmount,
        qrisAmount: payData.qrisAmount,
        edcBank: payData.edcBank,
        edcApproval: payData.edcApproval,
        orderType,
        tableTag: settings.enableTableNumber && orderType === 'Dine-in' ? tableTag : null,
        guestName: t.customer ? null : (guestName || null),
        customerId,
        customerName: t.customer?.name || null,
        pointsRedeemed: t.pointsUsed,
        discountId: appliedDiscount ? appliedDiscount.id : null,
        discount: t.itemDiscount,
        cashierId: user?.id,
        cashierName: user?.name,
        cashierRole: user?.role || 'cashier',
      });
      const resolvedPromo = Number(created.promoDiscount) > 0
        ? Number(created.promoDiscount)
        : t.itemDiscount;
      const resolvedPoints = Number(created.pointsDiscount) > 0
        ? Number(created.pointsDiscount)
        : t.pointsDiscount;
      const resolvedTotalDiscount = Number(created.discount) > 0
        ? Number(created.discount)
        : resolvedPromo + resolvedPoints;
      setCompletedReceipt({
        ...created,
        subtotal: Number(created.subtotal) > 0 ? Number(created.subtotal) : t.subtotal,
        promoDiscount: resolvedPromo,
        discountAmount: resolvedPromo,
        discountName: created.discountName || appliedDiscount?.name || null,
        pointsDiscount: resolvedPoints,
        pointsRedeemed: created.pointsRedeemed ?? t.pointsUsed,
        discount: resolvedTotalDiscount,
        packagingFee: created.packagingFee ?? t.packagingFee,
        packagingQty: created.packagingQty ?? t.packagingQty,
        packagingFeePerUnit: created.packagingFeePerUnit ?? t.packagingUnitFee,
        takeawayBarQty: created.takeawayBarQty ?? t.takeawayBarQty,
        takeawayKitchenQty: created.takeawayKitchenQty ?? t.takeawayKitchenQty,
        total: created.total != null ? created.total : t.total,
        changeDue: payData.changeDue || 0,
        cashReceived: payData.cashReceived,
        guestName,
      });
      setPayModal(false);
      setMobileCartOpen(false);
      setCart([]);
      setCustomerId(null);
      setGuestName('');
      setAppliedDiscount(null);
      setRedeemPoints(false);
      loadAll();
    } catch (err) {
      toast(err.message || 'Gagal menyelesaikan pesanan', 'error');
    }
    setPayProcessing(false);
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 320 }}>
        <div className="spin" style={{ width: 28, height: 28, border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%' }} />
      </div>
    );
  }

  if (!activeShift) {
    return (
      <div style={{ padding: 36, display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
        <div className="card" style={{ maxWidth: 420, width: '100%', textAlign: 'center' }}>
          <div style={{ fontSize: 19, fontWeight: 800, marginBottom: 6 }}>Buka Laci Shift Kasir</div>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 20 }}>
            Pilih modal uang tunai awal di laci kasir sebelum memulai transaksi hari ini.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {[200000, 300000, 500000].map(nom => (
              <button
                key={nom}
                type="button"
                className="btn btn-primary btn-sm"
                style={{ height: 42 }}
                onClick={async () => {
                  await api.openShift({ cashierId: user?.id, cashierName: user?.name, openingCash: nom, notes: 'Shift Kasir' });
                  loadAll();
                  toast('Shift kasir berhasil dibuka', 'success');
                }}
              >
                Rp {formatNumber(nom)}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const t = cartTotals();
  const totalItems = cart.reduce((s, i) => s + i.qty, 0);
  const prodById = Object.fromEntries(products.map(p => [p.id, p]));
  const activeCustomerLabel = t.customer ? t.customer.name : guestName;

  const filteredOpenBills = openBills.filter(b => {
    const q = openBillSearch.trim().toLowerCase();
    if (!q) return true;
    return `${b.customerLabel || ''} ${b.tableTag || ''} ${b.note || ''}`.toLowerCase().includes(q);
  });

  return (
    <div className="pos-master-shell">
      <div className="pos-catalog-pane">
        <div className="enozom-search-row">
          <div className="enozom-search-box">
            <Search size={17} style={{ position: 'absolute', left: 16, top: 13.5, color: 'var(--text-dim)' }} />
            <input
              ref={searchRef}
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Cari kopi, matcha, makanan berat, atau snack..."
            />
          </div>
          <button
            type="button"
            className={`pill-chip${openBills.length > 0 ? ' live-orange' : ''}`}
            style={{ height: 44 }}
            onClick={() => setOpenBillListModal(true)}
          >
            <Receipt size={15} />
            <span>Open Bill ({openBills.length})</span>
          </button>
        </div>

        <div className="enozom-cat-strip">
          <button type="button" className={`enozom-cat-pill${!category ? ' active' : ''}`} onClick={() => setCategory('')}>
            <span className="enozom-cat-icon"><Sparkles size={13} /></span>
            <span>Semua Menu ({products.length})</span>
          </button>
          {categories.map(cat => (
            <button key={cat} type="button" className={`enozom-cat-pill${category === cat ? ' active' : ''}`} onClick={() => setCategory(cat)}>
              <span className="enozom-cat-icon"><CategoryIcon cat={cat} /></span>
              <span>{cat} ({categoryCounts[cat] || 0})</span>
            </button>
          ))}
        </div>

        <div className="visual-menu-grid">
          {filtered.map((p, idx) => {
            const maxNoVar = p.variants ? null : maxCraftable(p, null, cart);
            const oos = p.variants
              ? p.variants.every(v => maxCraftable(p, v.name, cart) < 1)
              : maxNoVar < 1;
            const portionMax = p.variants
              ? Math.max(...p.variants.map(v => maxCraftable(p, v.name, cart)))
              : maxNoVar;
            const cartQty = cart.filter(i => i.productId === p.id).reduce((s, i) => s + i.qty, 0);
            const minPrice = p.variants ? Math.min(...p.variants.map(v => v.price)) : p.price;
            const hasVariants = p.variants && p.variants.length > 0;

            return (
              <div
                key={p.id}
                style={{ animationDelay: `${Math.min(idx, 11) * 24}ms` }}
                className={`${craft.menuCard}${oos ? ` ${craft.menuCardOos}` : ''}${cartQty > 0 ? ` ${craft.menuCardActive}` : ''}`}
                onClick={() => !oos && setConfigModal({ product: p, initialItem: null })}
              >
                <div className={craft.menuPhotoFrame}>
                  <img
                    src={getProductPhoto(p)}
                    alt={p.name}
                    loading="lazy"
                    className={craft.menuPhotoImg}
                    onError={e => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = getProductRemoteFallback(p);
                    }}
                  />
                  {cartQty > 0 && <span className={craft.cartStamp}>{cartQty}</span>}
                  {oos ? <div className={craft.oosOverlay}>Stok Habis</div> : null}
                </div>

                <div className={craft.menuTitle}>{p.name}</div>
                <div className={craft.menuMetaRow}>
                  {hasVariants ? <span>Ice / Hot</span> : null}
                  <span className={craft.menuMetaRight}>{p.category}</span>
                </div>

                <div className={craft.menuFoot}>
                  <span className={craft.menuPrice}>{formatCurrency(minPrice)}</span>
                  {!oos && portionMax < 999 && (
                    <span className={`${craft.menuStock}${portionMax <= 10 ? ` ${craft.menuStockLow}` : ''}`}>
                      {portionMax} porsi
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <aside className={`tave-order-panel${mobileCartOpen ? ' mobile-open' : ''}`}>
        <div className="tave-order-head">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 16, fontWeight: 800 }}>Pesanan Aktif</span>
              {totalItems > 0 && <span className="badge badge-accent">{totalItems} item</span>}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              {cart.length > 0 && (
                <button
                  type="button"
                  className={craft.clearCartBtn}
                  onClick={() => {
                    setCart([]);
                    setAppliedDiscount(null);
                    setRedeemPoints(false);
                  }}
                >
                  <Trash2 size={12} />
                  <span>Kosongkan</span>
                </button>
              )}
              <button
                type="button"
                className="modal-close mobile-sheet-close"
                onClick={() => setMobileCartOpen(false)}
                aria-label="Tutup keranjang"
              >
                <X size={15} />
              </button>
            </div>
          </div>

          <div className="tave-mode-pills" style={{ gridTemplateColumns: '1fr 1fr' }}>
            {ORDER_MODES.map(m => (
              <button
                key={m.id}
                type="button"
                className={`tave-mode-btn${orderType === m.id ? ' active' : ''}`}
                onClick={() => handleChangeOrderType(m.id)}
              >
                {m.id}
              </button>
            ))}
          </div>

          <div style={{ marginTop: 10 }}>
            <CartCustomerControls
              orderType={orderType}
              enableTableNumber={!!settings.enableTableNumber}
              tableNumber={tableTag}
              guestLabel={guestName}
              onChangeTableOrGuest={val => {
                if (settings.enableTableNumber && orderType === 'Dine-in') setTableTag(val);
                else setGuestName(val);
              }}
              selectedCustomer={t.customer || null}
              onOpenCustomerPicker={() => setCustomerModal(true)}
            />
          </div>
        </div>

        <div className="tave-cart-list">
          {!cart.length ? (
            <div className="empty-state" style={{ padding: '64px 16px' }}>
              <ShoppingBag size={34} />
              <p style={{ fontWeight: 700, color: 'var(--text-muted)' }}>Keranjang pesanan kosong</p>
              <p style={{ fontSize: 12, marginTop: 4 }}>Klik menu di sebelah kiri untuk memilih varian & catatan</p>
            </div>
          ) : cart.map(item => {
            const prod = prodById[item.productId];
            const itemMode = item.fulfillmentType || orderType;
            const isTakeawayItem = itemMode === 'Takeaway';
            return (
              <div key={item.key} className={`tave-cart-row ${craft.cartRow}`}>
                <img
                  className="tave-cart-thumb"
                  src={getProductPhoto(prod)}
                  alt={item.name}
                  onError={e => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = getProductRemoteFallback(prod);
                  }}
                />
                <div className="tave-cart-info">
                  <div className="tave-cart-title">
                    {item.name}{item.variant ? ` (${item.variant})` : ''}
                  </div>
                  <div className="tave-cart-mods" style={{ flexWrap: 'wrap', gap: 5 }}>
                    <span>{item.mods?.length ? item.mods.join(' · ') : 'Standar'}</span>
                    <button
                      type="button"
                      onClick={() => toggleItemFulfillment(item.key)}
                      className={`badge ${isTakeawayItem ? 'badge-accent' : 'badge-muted'}`}
                      style={{ border: 'none', cursor: 'pointer', padding: '2px 7px', fontSize: 10 }}
                      title="Klik untuk ganti Dine-in atau Takeaway pada item ini"
                    >
                      {itemMode}
                    </button>
                    {prod && (
                      <button
                        type="button"
                        className={craft.inlineEditBtn}
                        onClick={() => setConfigModal({ product: prod, initialItem: item })}
                        title="Ubah varian atau catatan"
                      >
                        <Pencil size={10} />
                        <span>Ubah</span>
                      </button>
                    )}
                  </div>
                  {item.note && (
                    <div style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 600, marginTop: 2 }}>
                      Catatan: {item.note}
                    </div>
                  )}
                  <div className="tave-cart-price">{formatCurrency(item.subtotal)}</div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                  <button
                    type="button"
                    className={craft.cartDeleteBtn}
                    onClick={() => setCart(prev => prev.filter(x => x.key !== item.key))}
                    aria-label="Hapus item"
                  >
                    <Trash2 size={13} />
                  </button>
                  <div className="enozom-stepper">
                    <button type="button" className="enozom-step-btn" onClick={() => updateQty(item.key, -1)}>
                      <Minus size={12} />
                    </button>
                    <span className="tabular" style={{ fontSize: 12.5, fontWeight: 800, minWidth: 16, textAlign: 'center' }}>
                      {item.qty}
                    </span>
                    <button type="button" className="enozom-step-btn plus" onClick={() => updateQty(item.key, 1)}>
                      <Plus size={12} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="tave-order-foot">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, marginBottom: 12 }}>
            <CartPromoCard
              appliedDiscount={appliedDiscount}
              discountAmount={t.itemDiscount}
              onOpenPromoPicker={() => (cart.length ? setPromoModal(true) : toast('Tambahkan menu terlebih dahulu', 'info'))}
              onClearPromo={() => setAppliedDiscount(null)}
            />

            {t.customer && t.customer.loyaltyPoints > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-muted)' }}>Poin Member ({t.customer.loyaltyPoints}p)</span>
                <button
                  type="button"
                  onClick={() => setRedeemPoints(v => !v)}
                  className={`${craft.pointsToggleBtn}${redeemPoints ? ` ${craft.pointsToggleBtnActive}` : ''}`}
                >
                  {redeemPoints ? `Ditukar (-${formatCurrency(t.pointsDiscount)})` : 'Tukar Poin'}
                </button>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)' }}>
              <span>Subtotal ({totalItems} item)</span>
              <strong className="tabular" style={{ color: 'var(--text)' }}>{formatCurrency(t.subtotal)}</strong>
            </div>

            {t.packagingFee > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)' }}>
                <span>Biaya Kemasan ({t.packagingQty}x)</span>
                <strong className="tabular" style={{ color: 'var(--text)' }}>{formatCurrency(t.packagingFee)}</strong>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 17, fontWeight: 800, paddingTop: 8, borderTop: '1px dashed var(--border-strong)' }}>
              <span>Total</span>
              <span className="tabular" style={{ color: 'var(--accent)', fontSize: 20 }}>{formatCurrency(t.total)}</span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ borderRadius: 999, padding: '0 15px', height: 48 }}
              disabled={!cart.length}
              onClick={promptSaveOpenBill}
              title="Simpan Open Bill berdasarkan Nama Pelanggan"
            >
              <PauseCircle size={16} />
              <span>Open Bill</span>
            </button>
            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ height: 48, fontSize: 14 }}
              disabled={!cart.length}
              onClick={() => setPayModal(true)}
            >
              Bayar Pesanan
            </button>
          </div>
        </div>
      </aside>

      {!mobileCartOpen && (
        <button type="button" className="mobile-cart-fab" onClick={() => setMobileCartOpen(true)}>
          <span>{totalItems} Item Dipilih</span>
          <span className="tabular">{formatCurrency(t.total)} · Lihat</span>
        </button>
      )}

      {configModal && (
        <ProductConfigModal
          product={configModal.product}
          initialItem={configModal.initialItem}
          rawMaterials={rawMaterials}
          maxPortions={(prod, vName, cust) => {
            const base = configModal.initialItem ? cart.filter(i => i.key !== configModal.initialItem.key) : cart;
            return maxCraftable(prod, vName, base, cust);
          }}
          onConfirm={cfg => {
            upsertCartItem(configModal.product, cfg);
            setConfigModal(null);
          }}
          onClose={() => setConfigModal(null)}
        />
      )}

      {customerModal && (
        <CustomerMemberModal
          customers={customers}
          currentCustomerId={customerId}
          user={user}
          onSelectMember={id => {
            setCustomerId(id);
            if (!id) {
              setRedeemPoints(false);
              if (appliedDiscount?.memberOnly) setAppliedDiscount(null);
            }
            setCustomerModal(false);
          }}
          onMemberCreated={newMember => {
            setCustomers(prev => [...prev, newMember]);
            setCustomerId(newMember.id);
            setCustomerModal(false);
          }}
          onClose={() => setCustomerModal(false)}
        />
      )}

      {promoModal && (
        <PromoPickerModal
          discounts={discounts}
          appliedDiscount={appliedDiscount}
          subtotal={t.subtotal}
          hasMember={!!customerId}
          onApply={disc => {
            setAppliedDiscount(disc);
            setPromoModal(false);
            toast(`Promo "${disc.name}" dipasang`, 'success');
          }}
          onClear={() => {
            setAppliedDiscount(null);
            setPromoModal(false);
          }}
          onClose={() => setPromoModal(false)}
        />
      )}

      {saveBillModal && (
        <div className="modal-overlay" onClick={() => setSaveBillModal(false)}>
          <div className={`modal ${craft.modalAnimated}`} onClick={e => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="modal-header">
              <div>
                <div className="modal-title">Simpan Open Bill</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Tagihan sementara berdasarkan nama pelanggan</div>
              </div>
              <button type="button" className="modal-close" onClick={() => setSaveBillModal(false)} aria-label="Tutup">
                <X size={15} />
              </button>
            </div>
            <form onSubmit={confirmSaveOpenBill}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Nama Pelanggan / Pemilik Tagihan *</label>
                  <input
                    className="form-control"
                    value={billLabelInput}
                    onChange={e => setBillLabelInput(e.target.value)}
                    placeholder="Contoh: Bapak Andi / Kak Sari"
                    autoFocus
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Catatan Tagihan (Opsional)</label>
                  <input
                    className="form-control"
                    value={billNoteInput}
                    onChange={e => setBillNoteInput(e.target.value)}
                    placeholder="Contoh: Menunggu teman datang / tambah makan nanti"
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary btn-pill" onClick={() => setSaveBillModal(false)}>Batal</button>
                <button type="submit" className="btn btn-primary btn-pill">Simpan Open Bill</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {openBillListModal && (
        <div className="modal-overlay" onClick={() => setOpenBillListModal(false)}>
          <div className={`modal modal-md ${craft.modalAnimated}`} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <div className="modal-title">Daftar Open Bill Aktif ({openBills.length})</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Cari berdasarkan nama pelanggan untuk melanjutkan pesanan</div>
              </div>
              <button type="button" className="modal-close" onClick={() => setOpenBillListModal(false)} aria-label="Tutup">
                <X size={15} />
              </button>
            </div>
            <div className="modal-body">
              {openBills.length > 0 && (
                <div style={{ position: 'relative', marginBottom: 12 }}>
                  <Search size={15} style={{ position: 'absolute', left: 13, top: 12.5, color: 'var(--text-dim)' }} />
                  <input
                    className="form-control"
                    style={{ paddingLeft: 36 }}
                    value={openBillSearch}
                    onChange={e => setOpenBillSearch(e.target.value)}
                    placeholder="Cari nama pelanggan Open Bill..."
                    autoFocus
                  />
                </div>
              )}

              {!filteredOpenBills.length ? (
                <div className="empty-state" style={{ padding: '28px 12px' }}>
                  <Receipt size={30} />
                  <p>Belum ada Open Bill aktif</p>
                </div>
              ) : (
                <div style={{ maxHeight: 320, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {filteredOpenBills.map(b => (
                    <div key={b.id} style={{ background: 'var(--surface-subtle)', border: '1px solid var(--border)', borderRadius: 16, padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                          <strong style={{ fontSize: 14 }}>{b.customerLabel || 'Pelanggan'}</strong>
                          <span className="badge badge-muted">{(settings.enableTableNumber && b.tableTag) || b.orderType}</span>
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>
                          {(b.cart || []).length} menu · <strong style={{ color: 'var(--accent)' }}>{formatCurrency(b.totalPreview || 0)}</strong> · {formatClockWib(b.createdAt)}
                        </div>
                        {b.note && (
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', fontStyle: 'italic', marginTop: 2 }}>
                            {b.note}
                          </div>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                        <button
                          type="button"
                          className="btn btn-danger btn-xs"
                          onClick={() => {
                            const rem = openBills.filter(x => x.id !== b.id);
                            setOpenBills(rem);
                            localStorage.setItem('welasih_held_orders', JSON.stringify(rem));
                          }}
                          aria-label="Hapus Open Bill"
                        >
                          <Trash2 size={13} />
                        </button>
                        <button type="button" className="btn btn-primary btn-sm btn-pill" onClick={() => resumeOpenBill(b)}>
                          Buka Bill
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {payModal && (
        <CenteredPaymentModal
          totals={t}
          cart={cart}
          orderType={orderType}
          tableTag={tableTag}
          customerLabel={activeCustomerLabel}
          settings={settings}
          appliedDiscount={appliedDiscount}
          redeemPoints={redeemPoints}
          onTogglePoints={setRedeemPoints}
          processing={payProcessing}
          onSubmit={executeOrderPayment}
          onClose={() => setPayModal(false)}
        />
      )}

      {completedReceipt && (
        <PaymentSuccessReceiptModal
          receipt={completedReceipt}
          settings={settings}
          onClose={() => setCompletedReceipt(null)}
        />
      )}
    </div>
  );
}