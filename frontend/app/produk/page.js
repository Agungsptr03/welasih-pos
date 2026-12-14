'use client';
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState, useMemo, useCallback } from 'react';
import { api, formatCurrency, computeHpp, getUser } from '@/lib/api';
import { getProductPhoto, getProductRemoteFallback } from '@/lib/menuMedia';
import { isDrinkCategory } from '@/lib/posRevisionConfig';
import { toast } from '@/components/Toast';
import {
  Plus, Pencil, Trash2, X, Search, FlaskConical, FolderKanban, Check,
} from 'lucide-react';

const FALLBACK_CATEGORIES = [
  { id: 'cat-signature', name: 'Signature', station: 'bar' },
  { id: 'cat-kopi',      name: 'Kopi',      station: 'bar' },
  { id: 'cat-non-kopi',  name: 'Non-Kopi',  station: 'bar' },
  { id: 'cat-makanan',   name: 'Makanan',   station: 'kitchen' },
  { id: 'cat-snack',     name: 'Snack',     station: 'kitchen' },
];

export default function ProdukPage() {
  const [user, setUser] = useState(null);
  const [products, setProducts] = useState([]);
  const [rawMaterials, setRawMaterials] = useState([]);
  const [categoryList, setCategoryList] = useState(FALLBACK_CATEGORIES);
  const [loading, setLoading] = useState(true);
  const [cat, setCat] = useState('');
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [catModal, setCatModal] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatStation, setNewCatStation] = useState('bar');
  const [editingCatId, setEditingCatId] = useState(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatStation, setEditCatStation] = useState('bar');

  const loadData = useCallback(async () => {
    const [ps, rms, cats] = await Promise.all([
      api.getProducts(),
      api.getRawMaterials(),
      api.getCategoryList().catch(() => FALLBACK_CATEGORIES),
    ]);
    setProducts(Array.isArray(ps) ? ps : []);
    setRawMaterials(Array.isArray(rms) ? rms : []);
    setCategoryList(Array.isArray(cats) && cats.length > 0 ? cats : FALLBACK_CATEGORIES);
    setLoading(false);
  }, []);

  useEffect(() => {
    setUser(getUser());
    loadData().catch(() => setLoading(false));
  }, [loadData]);

  const categoryNames = useMemo(() => {
    const base = categoryList.map(c => c.name);
    const extra = [...new Set(products.map(p => p.category))].filter(c => c && !base.includes(c));
    return [...base, ...extra];
  }, [categoryList, products]);

  const filtered = useMemo(() => products.filter(p => {
    if (cat && p.category !== cat) return false;
    if (search && !`${p.name} ${p.sku || ''}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  }), [products, cat, search]);

  function openAdd() {
    const defaultCat = categoryNames[0] || 'Kopi';
    setForm({
      name: '',
      category: defaultCat,
      price: '25000',
      sku: `MNU-${products.length + 1}`,
      description: '',
      recipe: [{ rawMaterialId: 'rm-001', qty: 18 }],
      bigSizePriceDelta: '5000',
      bigSizeRecipeMultiplier: '1.35',
    });
    setModal('add');
  }

  function openEdit(p) {
    const baseRecipe = p.variants?.length ? p.variants[0].recipe : (p.recipe || []);
    setForm({
      ...p,
      price: String(p.variants?.length ? p.variants[0].price : p.price),
      recipe: baseRecipe.map(r => ({ ...r })),
      bigSizePriceDelta: String(p.bigSizePriceDelta ?? 5000),
      bigSizeRecipeMultiplier: String(p.bigSizeRecipeMultiplier ?? 1.35),
    });
    setModal('edit');
  }

  function addRecipeRow() {
    const firstRm = rawMaterials[0]?.id || 'rm-001';
    setForm(f => ({ ...f, recipe: [...(f.recipe || []), { rawMaterialId: firstRm, qty: 10 }] }));
  }

  function updateRecipeRow(idx, field, val) {
    setForm(f => ({
      ...f,
      recipe: (f.recipe || []).map((r, i) => (
        i === idx ? { ...r, [field]: field === 'qty' ? Math.max(0, Number(val) || 0) : val } : r
      )),
    }));
  }

  function removeRecipeRow(idx) {
    setForm(f => ({ ...f, recipe: (f.recipe || []).filter((_, i) => i !== idx) }));
  }

  async function save() {
    if (!form.name || !form.price) {
      toast('Nama dan harga jual wajib diisi', 'error');
      return;
    }
    try {
      const priceNum = parseFloat(form.price);
      const cleanRecipe = (form.recipe || []).filter(r => r.rawMaterialId && r.qty > 0);
      const isDrink = isDrinkCategory(form.category, categoryList);
      const payload = {
        ...form,
        price: priceNum,
        recipe: form.variants?.length ? [] : cleanRecipe,
        ...(form.variants?.length ? {
          variants: form.variants.map((v, idx) => (
            idx === 0 ? { ...v, price: priceNum, recipe: cleanRecipe } : v
          )),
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
      await loadData();
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    await api.deleteProduct(deleteTarget.id);
    toast(`Menu "${deleteTarget.name}" dihapus`, 'info');
    setDeleteTarget(null);
    await loadData();
  }

  async function handleAddCategory(e) {
    e.preventDefault();
    if (!newCatName.trim()) {
      toast('Nama kategori wajib diisi', 'warning');
      return;
    }
    try {
      await api.createCategory({ name: newCatName.trim(), station: newCatStation });
      toast(`Kategori "${newCatName.trim()}" ditambahkan`, 'success');
      setNewCatName('');
      setNewCatStation('bar');
      await loadData();
    } catch (err) {
      toast(err.message || 'Gagal menambah kategori', 'error');
    }
  }

  async function handleSaveCategoryEdit(id, oldName) {
    if (!editCatName.trim()) {
      toast('Nama kategori tidak boleh kosong', 'warning');
      return;
    }
    try {
      const updated = await api.updateCategory(id, {
        name: editCatName.trim(),
        station: editCatStation,
      });
      if (cat === oldName) setCat(updated.name);
      setEditingCatId(null);
      toast(`Kategori diperbarui menjadi "${updated.name}"`, 'success');
      await loadData();
    } catch (err) {
      toast(err.message || 'Gagal memperbarui kategori', 'error');
    }
  }

  async function handleDeleteCategory(entry) {
    try {
      await api.deleteCategory(entry.id);
      if (cat === entry.name) setCat('');
      toast(`Kategori "${entry.name}" dihapus`, 'info');
      await loadData();
    } catch (err) {
      toast(err.message || 'Kategori gagal dihapus', 'warning');
    }
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300 }}>
        <div className="spin" style={{ width: 26, height: 26, border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%' }} />
      </div>
    );
  }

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
            <button type="button" className={`seg-tab${!cat ? ' active' : ''}`} onClick={() => setCat('')}>
              Semua ({products.length})
            </button>
            {categoryNames.map(c => (
              <button key={c} type="button" className={`seg-tab${cat === c ? ' active' : ''}`} onClick={() => setCat(c)}>
                {c}
              </button>
            ))}
          </div>
          <div style={{ position: 'relative', minWidth: 210 }}>
            <Search size={14} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--text-dim)' }} />
            <input
              className="form-control"
              style={{ paddingLeft: 34, height: 38 }}
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Cari nama menu atau SKU..."
            />
          </div>
        </div>
        {isAdmin && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-pill btn-sm"
              onClick={() => {
                setEditingCatId(null);
                setNewCatName('');
                setNewCatStation('bar');
                setCatModal(true);
              }}
            >
              <FolderKanban size={15} /> Kelola Kategori
            </button>
            <button type="button" className="btn btn-primary btn-pill btn-sm" onClick={openAdd}>
              <Plus size={15} /> Tambah Menu & Resep
            </button>
          </div>
        )}
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Menu</th>
                <th>SKU</th>
                <th>Kategori</th>
                <th className="num">Harga Jual</th>
                <th className="num">Modal HPP</th>
                <th className="num">Gross Margin</th>
                <th>Varian</th>
                {isAdmin && <th>Aksi</th>}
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
                          onError={e => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = getProductRemoteFallback(p);
                          }}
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
                          <button type="button" className="btn btn-secondary btn-xs btn-pill" onClick={() => openEdit(p)}>
                            <Pencil size={12} /> Edit
                          </button>
                          <button type="button" className="btn btn-danger btn-xs btn-pill" onClick={() => setDeleteTarget(p)}>
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
              {!filtered.length && (
                <tr>
                  <td colSpan={isAdmin ? 8 : 7} style={{ textAlign: 'center', color: 'var(--text-dim)', padding: 28 }}>
                    Tidak ada menu pada filter ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Kelola Kategori (Tambah / Edit / Hapus) */}
      {catModal && isAdmin && (
        <div className="modal-overlay" onClick={() => setCatModal(false)}>
          <div className="modal modal-md" onClick={e => e.stopPropagation()} style={{ maxWidth: 560 }}>
            <div className="modal-header">
              <div>
                <div className="modal-title">Kelola Kategori Menu</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Tambahkan kategori baru atau ubah nama dan stasiun produksi (Bar / Dapur)
                </div>
              </div>
              <button type="button" className="modal-close" onClick={() => setCatModal(false)} aria-label="Tutup">
                <X size={15} />
              </button>
            </div>

            <div className="modal-body">
              <form
                onSubmit={handleAddCategory}
                style={{ display: 'grid', gridTemplateColumns: '1fr 140px auto', gap: 8, marginBottom: 16 }}
              >
                <input
                  className="form-control"
                  value={newCatName}
                  onChange={e => setNewCatName(e.target.value)}
                  placeholder="Nama kategori baru (mis: Pastry / Seasonal)..."
                  maxLength={40}
                />
                <select
                  className="form-control"
                  value={newCatStation}
                  onChange={e => setNewCatStation(e.target.value)}
                >
                  <option value="bar">Bar (Minuman)</option>
                  <option value="kitchen">Dapur (Makanan)</option>
                </select>
                <button type="submit" className="btn btn-primary btn-sm" style={{ borderRadius: 12 }}>
                  <Plus size={14} /> Tambah
                </button>
              </form>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 340, overflowY: 'auto' }}>
                {categoryList.map(entry => {
                  const usedCount = products.filter(p => p.category === entry.name).length;
                  const isEditing = editingCatId === entry.id;

                  return (
                    <div
                      key={entry.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '10px 12px',
                        borderRadius: 14,
                        background: 'var(--surface-subtle)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      {isEditing ? (
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 135px auto auto', gap: 6, width: '100%', alignItems: 'center' }}>
                          <input
                            className="form-control"
                            style={{ background: 'var(--surface)', height: 34, padding: '0 10px', fontSize: 13 }}
                            value={editCatName}
                            onChange={e => setEditCatName(e.target.value)}
                            maxLength={40}
                            autoFocus
                          />
                          <select
                            className="form-control"
                            style={{ background: 'var(--surface)', height: 34, padding: '0 26px 0 8px', fontSize: 12 }}
                            value={editCatStation}
                            onChange={e => setEditCatStation(e.target.value)}
                          >
                            <option value="bar">Bar (Minuman)</option>
                            <option value="kitchen">Dapur (Makanan)</option>
                          </select>
                          <button
                            type="button"
                            className="btn btn-primary btn-xs"
                            onClick={() => handleSaveCategoryEdit(entry.id, entry.name)}
                            title="Simpan"
                          >
                            <Check size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-xs"
                            onClick={() => setEditingCatId(null)}
                            title="Batal"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                            <strong style={{ fontSize: 13.5 }}>{entry.name}</strong>
                            <span className={`badge ${entry.station === 'bar' ? 'badge-accent' : 'badge-warning'}`}>
                              {entry.station === 'bar' ? 'Bar' : 'Dapur'}
                            </span>
                            <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                              {usedCount} menu
                            </span>
                          </div>
                          <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-xs"
                              onClick={() => {
                                setEditingCatId(entry.id);
                                setEditCatName(entry.name);
                                setEditCatStation(entry.station || 'bar');
                              }}
                              title="Edit kategori"
                            >
                              <Pencil size={12} /> Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-xs"
                              disabled={usedCount > 0}
                              onClick={() => handleDeleteCategory(entry)}
                              title={usedCount > 0 ? 'Pindahkan menu dari kategori ini terlebih dahulu' : 'Hapus kategori'}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-primary btn-pill btn-sm" onClick={() => setCatModal(false)}>
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Menu & BOM */}
      {modal && isAdmin && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal modal-lg" onClick={e => e.stopPropagation()} style={{ maxWidth: 620 }}>
            <div className="modal-header">
              <div className="modal-title">{modal === 'add' ? 'Tambah Menu & Resep BOM' : `Edit Menu · ${form.name}`}</div>
              <button type="button" className="modal-close" onClick={() => setModal(null)}><X size={15} /></button>
            </div>
            <div className="modal-body">
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Nama Menu *</label>
                  <input className="form-control" value={form.name || ''} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} autoFocus />
                </div>
                <div className="form-group">
                  <label className="form-label">Kategori</label>
                  <select className="form-control" value={form.category || categoryNames[0] || 'Kopi'} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                    {categoryNames.map(c => <option key={c} value={c}>{c}</option>)}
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

              {isDrinkCategory(form.category, categoryList) && (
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
                      <select
                        className="form-control"
                        style={{ background: 'var(--surface)', padding: '7px 28px 7px 10px', fontSize: 12.5 }}
                        value={r.rawMaterialId}
                        onChange={e => updateRecipeRow(idx, 'rawMaterialId', e.target.value)}
                      >
                        {rawMaterials.map(rm => (
                          <option key={rm.id} value={rm.id}>{rm.name} (Rp {rm.costPerUnit}/{rm.unit})</option>
                        ))}
                      </select>
                      <div style={{ position: 'relative' }}>
                        <input
                          className="form-control tabular"
                          type="number"
                          min="0"
                          style={{ background: 'var(--surface)', padding: '7px 42px 7px 10px', fontSize: 12.5 }}
                          value={r.qty}
                          onChange={e => updateRecipeRow(idx, 'qty', e.target.value)}
                        />
                        <span style={{ position: 'absolute', right: 10, top: 8, fontSize: 11, color: 'var(--text-dim)' }}>{mat?.unit || 'gr'}</span>
                      </div>
                      <button type="button" className="btn btn-danger btn-xs btn-icon" onClick={() => removeRecipeRow(idx)}>
                        <Trash2 size={12} />
                      </button>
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
              <button type="button" className="btn btn-secondary btn-pill" onClick={() => setModal(null)}>Batal</button>
              <button type="button" className="btn btn-primary btn-pill" onClick={save}>Simpan Menu</button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="modal-overlay modal-confirm-layer" onClick={() => setDeleteTarget(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 380 }}>
            <div className="modal-header">
              <div className="modal-title">Hapus Menu?</div>
              <button type="button" className="modal-close" onClick={() => setDeleteTarget(null)}><X size={15} /></button>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                Hapus <strong>{deleteTarget.name}</strong> dari daftar katalog penjualan Welasih Coffee?
              </p>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary btn-pill" onClick={() => setDeleteTarget(null)}>Batal</button>
              <button type="button" className="btn btn-danger btn-pill" onClick={confirmDelete}>
                <Trash2 size={14} /> Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}