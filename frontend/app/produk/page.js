'use client';
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState, useMemo } from 'react';
import { api, formatCurrency, computeHpp, getUser } from '@/lib/api';
import { getProductPhoto, getProductRemoteFallback } from '@/lib/menuMedia';
import { toast } from '@/components/Toast';
import { Plus, Pencil, Trash2, X, Search, FlaskConical } from 'lucide-react';

const CATEGORIES = ['Signature', 'Kopi', 'Non-Kopi', 'Makanan', 'Snack'];
const DRINK_CATS = ['Signature', 'Kopi', 'Non-Kopi'];

export default function ProdukPage() {
  const [user, setUser] = useState(null);
  const [products, setProducts] = useState([]);
  const [rawMaterials, setRawMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cat, setCat] = useState('');
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    setUser(getUser());
    Promise.all([api.getProducts(), api.getRawMaterials()]).then(([ps, rms]) => {
      setProducts(ps); setRawMaterials(rms); setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => products.filter(p => {
    if (cat && p.category !== cat) return false;
    if (search && !`${p.name} ${p.sku || ''}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  }), [products, cat, search]);

  function openAdd() {
    setForm({ name: '', category: 'Kopi', price: '25000', sku: `MNU-${products.length + 1}`, description: '', recipe: [{ rawMaterialId: 'rm-001', qty: 18 }], bigSizePriceDelta: '5000', bigSizeRecipeMultiplier: '1.35' });
    setModal('add');
  }

  function openEdit(p) {
    const baseRecipe = p.variants?.length ? p.variants[0].recipe : (p.recipe || []);
    setForm({ ...p, price: String(p.variants?.length ? p.variants[0].price : p.price), recipe: baseRecipe.map(r => ({ ...r })), bigSizePriceDelta: String(p.bigSizePriceDelta ?? 5000), bigSizeRecipeMultiplier: String(p.bigSizeRecipeMultiplier ?? 1.35) });
    setModal('edit');
  }

  function addRecipeRow() {
    const firstRm = rawMaterials[0]?.id || 'rm-001';
    setForm(f => ({ ...f, recipe: [...(f.recipe || []), { rawMaterialId: firstRm, qty: 10 }] }));
  }

  function updateRecipeRow(idx, field, val) {
    setForm(f => ({
      ...f,
      recipe: (f.recipe || []).map((r, i) => i === idx ? { ...r, [field]: field === 'qty' ? Math.max(0, Number(val) || 0) : val } : r),
    }));
  }

  function removeRecipeRow(idx) {
    setForm(f => ({ ...f, recipe: (f.recipe || []).filter((_, i) => i !== idx) }));
  }

  async function save() {
    if (!form.name || !form.price) { toast('Nama dan harga jual wajib diisi', 'error'); return; }
    try {
      const priceNum = parseFloat(form.price);
      const cleanRecipe = (form.recipe || []).filter(r => r.rawMaterialId && r.qty > 0);
      const isDrink = DRINK_CATS.includes(form.category);
      const payload = {
        ...form,
        price: priceNum,
        recipe: form.variants?.length ? [] : cleanRecipe,
        ...(form.variants?.length ? {
          variants: form.variants.map((v, idx) => idx === 0 ? { ...v, price: priceNum, recipe: cleanRecipe } : v),
        } : {}),
        ...(isDrink ? {
          bigSizePriceDelta: Math.max(0, Number(form.bigSizePriceDelta) || 5000),
          bigSizeRecipeMultiplier: Math.min(3, Math.max(1, Number(form.bigSizeRecipeMultiplier) || 1.35)),
        } : {}),
      };
      if (modal === 'add') await api.createProduct(payload);
      else await api.updateProduct(form.id, payload);
      toast(modal === 'add' ? 'Menu baru ditambahkan' : 'Menu & resep BOM diperbarui', 'success');
      setModal(null);
      setProducts(await api.getProducts());
    } catch (e) { toast(e.message, 'error'); }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    await api.deleteProduct(deleteTarget.id);
    toast(`Menu "${deleteTarget.name}" dihapus`, 'info');
    setDeleteTarget(null);
    setProducts(await api.getProducts());
  }

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300 }}>
      <div className="spin" style={{ width: 26, height: 26, border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%' }} />
    </div>
  );

  const isAdmin = user?.role === 'admin';
  const liveHpp = (form.recipe || []).reduce((s, r) => {
    const mat = rawMaterials.find(m => m.id === r.rawMaterialId);
    return s + (mat ? mat.costPerUnit * (Number(r.qty) || 0) : 0);
  }, 0);
  const livePrice = Number(form.price) || 0;
  const liveMargin = livePrice > 0 ? Math.round(((livePrice - liveHpp) / livePrice) * 100) : 0;

  return (
    <div>
      <div className="filter-bar" style={{ justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <div className="seg-tabs">
            <button className={`seg-tab${!cat ? ' active' : ''}`} onClick={() => setCat('')}>Semua ({products.length})</button>
            {CATEGORIES.map(c => (
              <button key={c} className={`seg-tab${cat === c ? ' active' : ''}`} onClick={() => setCat(c)}>{c}</button>
            ))}
          </div>
          <div style={{ position: 'relative', minWidth: 220 }}>
            <Search size={14} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--text-dim)' }} />
            <input className="form-control" style={{ paddingLeft: 34, height: 38 }} value={search} onChange={e => setSearch(e.target.value)} placeholder="Cari nama menu atau SKU..." />
          </div>
        </div>
        {isAdmin && (
          <button className="btn btn-primary btn-pill btn-sm" onClick={openAdd}>
            <Plus size={15} /> Tambah Menu & Resep
          </button>
        )}
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Menu</th><th>SKU</th><th>Kategori</th>
                <th className="num">Harga Jual</th><th className="num">Modal HPP</th><th className="num">Gross Margin</th>
                <th>Varian</th>{isAdmin && <th>Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map(p => {
                const hasVariants = p.variants && p.variants.length > 0;
                const hpp = Math.round(computeHpp(p, hasVariants ? p.variants[0].name : null, rawMaterials));
                const price = hasVariants ? p.variants[0].price : p.price;
                const margin = price > 0 ? Math.round(((price - hpp) / price) * 100) : 0;
                return (
                  <tr key={p.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                        <img
                          src={getProductPhoto(p)}
                          alt={p.name}
                          style={{ width: 42, height: 42, borderRadius: 12, objectFit: 'cover', flexShrink: 0 }}
                          onError={e => { e.currentTarget.onerror = null; e.currentTarget.src = getProductRemoteFallback(p); }}
                        />
                        <div>
                          <div style={{ fontWeight: 800 }}>{p.name}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{p.description}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{p.sku}</td>
                    <td><span className="badge badge-muted">{p.category}</span></td>
                    <td className="num" style={{ fontWeight: 700 }}>{formatCurrency(price)}</td>
                    <td className="num" style={{ color: 'var(--warning)', fontWeight: 700 }}>{formatCurrency(hpp)}</td>
                    <td className="num">
                      <span className={`badge ${margin >= 60 ? 'badge-success' : margin >= 40 ? 'badge-warning' : 'badge-danger'}`}>
                        {margin}%
                      </span>
                    </td>
                    <td>
                      {hasVariants
                        ? p.variants.map(v => <span key={v.name} className="badge badge-accent" style={{ marginRight: 4 }}>{v.name}</span>)
                        : <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>Single</span>}
                    </td>
                    {isAdmin && (
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="btn btn-secondary btn-xs btn-pill" onClick={() => openEdit(p)}><Pencil size={12} /> Edit</button>
                          <button className="btn btn-danger btn-xs btn-pill" onClick={() => setDeleteTarget(p)}><Trash2 size={12} /></button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {modal && isAdmin && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal modal-lg" onClick={e => e.stopPropagation()} style={{ maxWidth: 620 }}>
            <div className="modal-header">
              <div className="modal-title">{modal === 'add' ? 'Tambah Menu & Resep BOM' : `Edit Menu · ${form.name}`}</div>
              <button className="modal-close" onClick={() => setModal(null)}><X size={15} /></button>
            </div>
            <div className="modal-body">
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Nama Menu *</label>
                  <input className="form-control" value={form.name || ''} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} autoFocus />
                </div>
                <div className="form-group">
                  <label className="form-label">Kategori</label>
                  <select className="form-control" value={form.category || 'Kopi'} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Harga Jual (Rp) *</label>
                  <input className="form-control tabular" type="number" value={form.price || ''} onChange={e => setForm(f => ({ ...f, price: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label className="form-label">Kode SKU</label>
                  <input className="form-control" value={form.sku || ''} onChange={e => setForm(f => ({ ...f, sku: e.target.value }))} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Deskripsi Singkat</label>
                <input className="form-control" value={form.description || ''} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
              </div>

              {DRINK_CATS.includes(form.category) && (
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Tambahan Harga Big Size (Rp)</label>
                    <input className="form-control tabular" type="number" min="0" max="100000" value={form.bigSizePriceDelta ?? 5000} onChange={e => setForm(f => ({ ...f, bigSizePriceDelta: e.target.value }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Pengali Resep Big Size</label>
                    <input className="form-control tabular" type="number" min="1" max="3" step="0.05" value={form.bigSizeRecipeMultiplier ?? 1.35} onChange={e => setForm(f => ({ ...f, bigSizeRecipeMultiplier: e.target.value }))} />
                  </div>
                </div>
              )}

              {/* Interactive Bill of Materials Recipe Builder */}
              <div style={{ background: 'var(--surface-subtle)', borderRadius: 18, padding: 14, border: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span style={{ fontSize: 13, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <FlaskConical size={14} color="var(--accent)" /> Komposisi Resep Bahan Baku (BOM)
                  </span>
                  <button type="button" className="btn btn-secondary btn-xs btn-pill" onClick={addRecipeRow}>
                    <Plus size={12} /> Bahan
                  </button>
                </div>

                {(form.recipe || []).map((r, idx) => {
                  const mat = rawMaterials.find(m => m.id === r.rawMaterialId);
                  return (
                    <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1.6fr 0.8fr auto', gap: 8, marginBottom: 8, alignItems: 'center' }}>
                      <select className="form-control" style={{ background: 'var(--surface)', padding: '7px 28px 7px 10px', fontSize: 12.5 }} value={r.rawMaterialId} onChange={e => updateRecipeRow(idx, 'rawMaterialId', e.target.value)}>
                        {rawMaterials.map(rm => (
                          <option key={rm.id} value={rm.id}>{rm.name} (Rp {rm.costPerUnit}/{rm.unit})</option>
                        ))}
                      </select>
                      <div style={{ position: 'relative' }}>
                        <input className="form-control tabular" type="number" min="0" style={{ background: 'var(--surface)', padding: '7px 42px 7px 10px', fontSize: 12.5 }} value={r.qty} onChange={e => updateRecipeRow(idx, 'qty', e.target.value)} />
                        <span style={{ position: 'absolute', right: 10, top: 8, fontSize: 11, color: 'var(--text-dim)' }}>{mat?.unit || 'gr'}</span>
                      </div>
                      <button type="button" className="btn btn-danger btn-xs btn-icon" onClick={() => removeRecipeRow(idx)}><Trash2 size={12} /></button>
                    </div>
                  );
                })}

                <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 10, borderTop: '1px dashed var(--border-strong)', fontSize: 12.5, marginTop: 6 }}>
                  <span>Estimasi Modal HPP: <strong style={{ color: 'var(--warning)' }}>{formatCurrency(Math.round(liveHpp))}</strong></span>
                  <span>Gross Margin: <strong style={{ color: liveMargin >= 60 ? 'var(--success)' : 'var(--accent)' }}>{liveMargin}%</strong></span>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary btn-pill" onClick={() => setModal(null)}>Batal</button>
              <button className="btn btn-primary btn-pill" onClick={save}>Simpan Menu</button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="modal-overlay modal-confirm-layer" onClick={() => setDeleteTarget(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 380 }}>
            <div className="modal-header">
              <div className="modal-title">Hapus Menu?</div>
              <button className="modal-close" onClick={() => setDeleteTarget(null)}><X size={15} /></button>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                Hapus <strong>{deleteTarget.name}</strong> dari daftar katalog penjualan Welasih Coffee?
              </p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary btn-pill" onClick={() => setDeleteTarget(null)}>Batal</button>
              <button className="btn btn-danger btn-pill" onClick={confirmDelete}><Trash2 size={14} /> Ya, Hapus</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
