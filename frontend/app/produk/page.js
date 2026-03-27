'use client';
import { useState, useEffect } from 'react';
import { api, formatCurrency, CATEGORY_EMOJI } from '@/lib/api';
import { toast } from '@/components/Toast';
import { Plus, Search, Edit2, Trash2, X, FlaskConical, Trash, Tag, ChevronDown, ChevronUp } from 'lucide-react';

/* ─── Product Modal with Recipe Builder & Modifier Builder ─────────── */
function ProductModal({ product, categories, rawMaterials, onClose, onSave }) {
  const [form, setForm] = useState(
    product
      ? { ...product, recipe: product.recipe||[], variants: product.variants||[], modifiers: product.modifiers||[] }
      : { name:'', category: categories[0]||'', price:'', sku:'', description:'', recipe:[], variants:[], modifiers:[] }
  );
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('info'); // info | recipe | variants | modifiers

  // Recipe builder
  const [recipeMaterialId, setRecipeMaterialId] = useState('');
  const [recipeQty, setRecipeQty] = useState('');

  // Modifier builder
  const [modName, setModName] = useState('');
  const [modPriceAdj, setModPriceAdj] = useState('');

  // Variant builder
  const [varName, setVarName] = useState('');
  const [varPrice, setVarPrice] = useState('');
  const [varRecipeMaterialId, setVarRecipeMaterialId] = useState('');
  const [varRecipeQty, setVarRecipeQty] = useState('');
  const [editVariantIdx, setEditVariantIdx] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault(); setSaving(true);
    try {
      const payload = { ...form, price: Number(form.price), recipe: form.recipe, modifiers: form.modifiers };
      if (product?.id) await api.updateProduct(product.id, payload);
      else await api.createProduct(payload);
      toast(product?'Produk diperbarui!':'Produk ditambahkan!','success');
      onSave();
    } catch(err) { toast(err.message,'error'); }
    finally { setSaving(false); }
  }

  function addRecipeItem() {
    if (!recipeMaterialId) { toast('Pilih bahan baku!','error'); return; }
    if (!recipeQty||Number(recipeQty)<=0) { toast('Masukkan qty valid!','error'); return; }
    const exists = form.recipe.find(r=>r.rawMaterialId===recipeMaterialId);
    if (exists) setForm(f=>({...f,recipe:f.recipe.map(r=>r.rawMaterialId===recipeMaterialId?{...r,qty:Number(recipeQty)}:r)}));
    else setForm(f=>({...f,recipe:[...f.recipe,{rawMaterialId:recipeMaterialId,qty:Number(recipeQty)}]}));
    setRecipeMaterialId(''); setRecipeQty('');
  }
  function removeRecipeItem(id) { setForm(f=>({...f,recipe:f.recipe.filter(r=>r.rawMaterialId!==id)})); }

  function addModifier() {
    if (!modName.trim()) { toast('Masukkan nama modifier!','error'); return; }
    const mod = { id: `mod-${Date.now()}`, name: modName.trim(), priceAdj: Number(modPriceAdj)||0 };
    setForm(f=>({...f,modifiers:[...f.modifiers,mod]}));
    setModName(''); setModPriceAdj('');
  }
  function removeModifier(id) { setForm(f=>({...f,modifiers:f.modifiers.filter(m=>m.id!==id)})); }

  function getMaterialName(id) { return rawMaterials.find(m=>m.id===id)?.name||id; }
  function getMaterialUnit(id) { return rawMaterials.find(m=>m.id===id)?.unit||''; }

  const tabs = [['info','📋 Info'],['recipe','🧪 Resep BOM'],['variants','🌡️ Varian'],['modifiers','✨ Modifier']];

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-lg" onClick={e=>e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">{product?'Edit Produk':'Tambah Produk'}</div>
          <button className="modal-close" onClick={onClose}><X size={16}/></button>
        </div>
        <form onSubmit={handleSubmit}>
          {/* Tabs */}
          <div style={{display:'flex',borderBottom:'1px solid var(--border)',padding:'0 24px',gap:0}}>
            {tabs.map(([t,l])=>(
              <button key={t} type="button" onClick={()=>setActiveTab(t)} style={{padding:'12px 16px',border:'none',background:'none',borderBottom:`2px solid ${activeTab===t?'var(--primary)':'transparent'}`,color:activeTab===t?'var(--primary)':'var(--text-muted)',fontWeight:activeTab===t?700:400,cursor:'pointer',fontSize:13,transition:'all 0.15s'}}>
                {l}
              </button>
            ))}
          </div>
          <div className="modal-body">
            {/* Tab: Info */}
            {activeTab==='info' && (
              <>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Nama Produk *</label>
                    <input className="form-control" value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} required/>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Kategori *</label>
                    <select className="form-control" value={form.category} onChange={e=>setForm(f=>({...f,category:e.target.value}))}>
                      {categories.map(c=><option key={c}>{c}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Harga Dasar (Rp) *</label>
                    <input className="form-control" type="number" value={form.price} onChange={e=>setForm(f=>({...f,price:e.target.value}))} required={form.variants.length===0} min={0} disabled={form.variants.length>0}/>
                    {form.variants.length>0 && <div style={{fontSize:11,color:'var(--accent)',marginTop:4}}>⚠️ Harga ditentukan per varian di tab Varian.</div>}
                  </div>
                  <div className="form-group">
                    <label className="form-label">SKU</label>
                    <input className="form-control" value={form.sku||''} onChange={e=>setForm(f=>({...f,sku:e.target.value}))} placeholder="Kode produk unik"/>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Deskripsi</label>
                  <textarea className="form-control" value={form.description||''} onChange={e=>setForm(f=>({...f,description:e.target.value}))}/>
                </div>
              </>
            )}

            {/* Tab: Recipe */}
            {activeTab==='recipe' && (
              <>
                <div style={{marginBottom:12,padding:'8px 12px',background:'rgba(160,82,45,0.08)',border:'1px solid var(--border)',borderRadius:8,fontSize:12,color:'var(--text-muted)',display:'flex',alignItems:'center',gap:8}}>
                  <FlaskConical size={14} style={{color:'var(--primary)',flexShrink:0}}/>
                  Bahan baku di bawah ini akan dipotong dari stok saat produk ini terjual (Bill of Materials).
                </div>
                {form.recipe.length>0 ? (
                  <div className="recipe-list">
                    {form.recipe.map((r,i)=>(
                      <div key={r.rawMaterialId} className="recipe-item">
                        <div style={{width:26,height:26,borderRadius:6,background:'var(--primary-light)',color:'var(--primary)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:12,fontWeight:700,flexShrink:0}}>{i+1}</div>
                        <div className="recipe-item-name">{getMaterialName(r.rawMaterialId)}</div>
                        <div className="recipe-item-qty">{r.qty} {getMaterialUnit(r.rawMaterialId)}</div>
                        <button type="button" className="recipe-item-remove" onClick={()=>removeRecipeItem(r.rawMaterialId)}><Trash size={14}/></button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{padding:16,background:'var(--surface)',borderRadius:8,textAlign:'center',fontSize:13,color:'var(--text-dim)',marginBottom:12}}>Belum ada bahan baku di resep ini.</div>
                )}
                <div style={{background:'var(--surface)',borderRadius:10,padding:14,border:'1px dashed var(--border)'}}>
                  <div style={{fontSize:12,fontWeight:600,color:'var(--text-muted)',marginBottom:10}}>+ Tambah Bahan ke Resep</div>
                  <div className="recipe-builder-row">
                    <div className="form-group" style={{marginBottom:0}}>
                      <select className="form-control" value={recipeMaterialId} onChange={e=>setRecipeMaterialId(e.target.value)}>
                        <option value="">— Pilih Bahan Baku —</option>
                        {rawMaterials.map(m=><option key={m.id} value={m.id}>{m.name} ({m.unit})</option>)}
                      </select>
                    </div>
                    <div className="form-group" style={{marginBottom:0}}>
                      <input className="form-control" type="number" value={recipeQty} onChange={e=>setRecipeQty(e.target.value)} placeholder="Qty" min={0.1} step="0.1"/>
                    </div>
                    <button type="button" className="btn btn-primary btn-icon" onClick={addRecipeItem} style={{height:42,alignSelf:'flex-end'}}><Plus size={18}/></button>
                  </div>
                </div>
              </>
            )}

            {/* Tab: Variants (Hot/Ice) */}
            {activeTab==='variants' && (
              <>
                <div style={{marginBottom:12,padding:'8px 12px',background:'rgba(139,69,19,0.06)',border:'1px solid var(--border)',borderRadius:8,fontSize:12,color:'var(--text-muted)',display:'flex',alignItems:'center',gap:8}}>
                  🌡️ Varian memungkinkan harga dan resep bahan baku berbeda per opsi (misal: Hot vs Ice).
                </div>
                {form.variants.length>0 ? (
                  <div style={{display:'flex',flexDirection:'column',gap:8,marginBottom:12}}>
                    {form.variants.map((v,idx)=>(
                      <div key={idx} style={{background:'var(--surface)',borderRadius:8,padding:'12px 14px',border:editVariantIdx===idx?'2px solid var(--primary)':'1px solid var(--border)'}}>
                        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:6}}>
                          <div><span style={{fontWeight:700,fontSize:14}}>{v.name==='Hot'?'☕':'🧊'} {v.name}</span><span style={{marginLeft:10,color:'var(--primary)',fontWeight:700,fontSize:13}}>{formatCurrency(v.price)}</span></div>
                          <div style={{display:'flex',gap:6}}>
                            <button type="button" onClick={()=>{setEditVariantIdx(idx);setVarName(v.name);setVarPrice(v.price);}} style={{background:'none',border:'none',color:'var(--primary)',cursor:'pointer',fontSize:12,fontWeight:600}}>Edit</button>
                            <button type="button" onClick={()=>setForm(f=>({...f,variants:f.variants.filter((_,i)=>i!==idx)}))} style={{background:'none',border:'none',color:'var(--danger)',cursor:'pointer'}}><Trash size={14}/></button>
                          </div>
                        </div>
                        <div style={{fontSize:11,color:'var(--text-muted)'}}>
                          {v.recipe&&v.recipe.length>0?`${v.recipe.length} bahan baku`:'Belum ada resep'}
                        </div>
                        {editVariantIdx===idx && (
                          <div style={{marginTop:10,padding:10,background:'var(--card-bg)',borderRadius:8,border:'1px dashed var(--border)'}}>
                            <div className="grid-2" style={{marginBottom:8}}>
                              <div className="form-group" style={{marginBottom:0}}>
                                <label className="form-label">Nama Varian</label>
                                <input className="form-control" value={varName} onChange={e=>setVarName(e.target.value)} placeholder="Hot / Ice"/>
                              </div>
                              <div className="form-group" style={{marginBottom:0}}>
                                <label className="form-label">Harga (Rp)</label>
                                <input className="form-control" type="number" value={varPrice} onChange={e=>setVarPrice(e.target.value)} min={0}/>
                              </div>
                            </div>
                            <div style={{fontSize:12,fontWeight:600,color:'var(--text-muted)',marginBottom:6}}>Resep Bahan Baku Varian:</div>
                            {(v.recipe||[]).map((r,ri)=>(
                              <div key={ri} style={{display:'flex',alignItems:'center',gap:6,fontSize:12,marginBottom:4}}>
                                <span style={{flex:1}}>{getMaterialName(r.rawMaterialId)}</span>
                                <span style={{color:'var(--accent)',fontWeight:700}}>{r.qty} {getMaterialUnit(r.rawMaterialId)}</span>
                                <button type="button" onClick={()=>{const nr=[...v.recipe];nr.splice(ri,1);setForm(f=>({...f,variants:f.variants.map((vv,vi)=>vi===idx?{...vv,recipe:nr}:vv)}));}} style={{background:'none',border:'none',color:'var(--danger)',cursor:'pointer'}}><Trash size={12}/></button>
                              </div>
                            ))}
                            <div style={{display:'grid',gridTemplateColumns:'1fr 80px auto',gap:6,marginTop:6}}>
                              <select className="form-control" value={varRecipeMaterialId} onChange={e=>setVarRecipeMaterialId(e.target.value)} style={{fontSize:12}}>
                                <option value="">— Pilih Bahan —</option>
                                {rawMaterials.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}
                              </select>
                              <input className="form-control" type="number" value={varRecipeQty} onChange={e=>setVarRecipeQty(e.target.value)} placeholder="Qty" min={0.1} step="0.1" style={{fontSize:12}}/>
                              <button type="button" className="btn btn-primary btn-sm" onClick={()=>{
                                if(!varRecipeMaterialId||!varRecipeQty)return;
                                const newRecipe=[...(v.recipe||[])];
                                const exist=newRecipe.findIndex(r=>r.rawMaterialId===varRecipeMaterialId);
                                if(exist>=0)newRecipe[exist]={...newRecipe[exist],qty:Number(varRecipeQty)};
                                else newRecipe.push({rawMaterialId:varRecipeMaterialId,qty:Number(varRecipeQty)});
                                setForm(f=>({...f,variants:f.variants.map((vv,vi)=>vi===idx?{...vv,recipe:newRecipe}:vv)}));
                                setVarRecipeMaterialId('');setVarRecipeQty('');
                              }}><Plus size={14}/></button>
                            </div>
                            <div style={{display:'flex',gap:6,marginTop:8}}>
                              <button type="button" className="btn btn-primary btn-sm" onClick={()=>{
                                setForm(f=>({...f,variants:f.variants.map((vv,vi)=>vi===idx?{...vv,name:varName||vv.name,price:Number(varPrice)||vv.price}:vv)}));
                                setEditVariantIdx(null);setVarName('');setVarPrice('');
                              }}>Simpan Varian</button>
                              <button type="button" className="btn btn-secondary btn-sm" onClick={()=>{setEditVariantIdx(null);setVarName('');setVarPrice('');}}>Batal</button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{padding:16,background:'var(--surface)',borderRadius:8,textAlign:'center',fontSize:13,color:'var(--text-dim)',marginBottom:12}}>Belum ada varian. Tambahkan di bawah.</div>
                )}
                <div style={{background:'var(--surface)',borderRadius:10,padding:14,border:'1px dashed var(--border)'}}>
                  <div style={{fontSize:12,fontWeight:600,color:'var(--text-muted)',marginBottom:10}}>+ Tambah Varian Baru</div>
                  <div style={{display:'grid',gridTemplateColumns:'1fr 1fr auto',gap:8,alignItems:'flex-end'}}>
                    <div className="form-group" style={{marginBottom:0}}>
                      <label className="form-label">Nama Varian</label>
                      <input className="form-control" value={varName} onChange={e=>setVarName(e.target.value)} placeholder="Contoh: Hot, Ice"/>
                    </div>
                    <div className="form-group" style={{marginBottom:0}}>
                      <label className="form-label">Harga (Rp)</label>
                      <input className="form-control" type="number" value={varPrice} onChange={e=>setVarPrice(e.target.value)} placeholder="0" min={0}/>
                    </div>
                    <button type="button" className="btn btn-primary btn-icon" onClick={()=>{
                      if(!varName.trim()){toast('Masukkan nama varian!','error');return;}
                      if(!varPrice||Number(varPrice)<=0){toast('Masukkan harga valid!','error');return;}
                      setForm(f=>({...f,variants:[...f.variants,{name:varName.trim(),price:Number(varPrice),recipe:[]}]}));
                      setVarName('');setVarPrice('');
                    }} style={{height:42,alignSelf:'flex-end'}}><Plus size={18}/></button>
                  </div>
                  <div style={{fontSize:11,color:'var(--text-dim)',marginTop:8}}>💡 Setelah menambahkan varian, klik Edit untuk mengatur resep bahan baku per varian.</div>
                </div>
              </>
            )}

            {/* Tab: Modifiers */}
            {activeTab==='modifiers' && (
              <>
                <div style={{marginBottom:12,padding:'8px 12px',background:'rgba(201,136,46,0.08)',border:'1px solid rgba(201,136,46,0.2)',borderRadius:8,fontSize:12,color:'var(--accent)',display:'flex',alignItems:'center',gap:8}}>
                  <Tag size={14} style={{flexShrink:0}}/>
                  Modifier adalah opsi kustomisasi yang ditawarkan ke kasir saat produk dipilih (contoh: Extra Shot, Less Sugar, Oat Milk).
                </div>
                {form.modifiers.length>0 ? (
                  <div style={{display:'flex',flexDirection:'column',gap:8,marginBottom:12}}>
                    {form.modifiers.map(mod=>(
                      <div key={mod.id} style={{display:'flex',alignItems:'center',gap:10,background:'var(--surface)',borderRadius:8,padding:'10px 14px'}}>
                        <div style={{flex:1}}>
                          <div style={{fontWeight:600,fontSize:13}}>{mod.name}</div>
                          <div style={{fontSize:12,color:mod.priceAdj>0?'var(--success)':mod.priceAdj<0?'var(--danger)':'var(--text-muted)'}}>
                            {mod.priceAdj>0?`+${formatCurrency(mod.priceAdj)}`:mod.priceAdj<0?`-${formatCurrency(Math.abs(mod.priceAdj))}`:'Tanpa biaya tambahan'}
                          </div>
                        </div>
                        <button type="button" onClick={()=>removeModifier(mod.id)} style={{background:'none',border:'none',color:'var(--text-dim)',cursor:'pointer'}}><Trash size={14}/></button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{padding:16,background:'var(--surface)',borderRadius:8,textAlign:'center',fontSize:13,color:'var(--text-dim)',marginBottom:12}}>Belum ada modifier. Tambahkan di bawah.</div>
                )}
                <div style={{background:'var(--surface)',borderRadius:10,padding:14,border:'1px dashed var(--border)'}}>
                  <div style={{fontSize:12,fontWeight:600,color:'var(--text-muted)',marginBottom:10}}>+ Tambah Modifier Baru</div>
                  <div style={{display:'grid',gridTemplateColumns:'1fr 140px auto',gap:8,alignItems:'flex-end'}}>
                    <div className="form-group" style={{marginBottom:0}}>
                      <label className="form-label">Nama Modifier</label>
                      <input className="form-control" value={modName} onChange={e=>setModName(e.target.value)} placeholder="Contoh: Extra Shot, Oat Milk, Less Sugar"/>
                    </div>
                    <div className="form-group" style={{marginBottom:0}}>
                      <label className="form-label">Penyesuaian Harga</label>
                      <input className="form-control" type="number" value={modPriceAdj} onChange={e=>setModPriceAdj(e.target.value)} placeholder="0 = gratis" step={500}/>
                    </div>
                    <button type="button" className="btn btn-primary btn-icon" onClick={addModifier} style={{height:42,alignSelf:'flex-end'}}><Plus size={18}/></button>
                  </div>
                  <div style={{fontSize:11,color:'var(--text-dim)',marginTop:8}}>💡 Isi nilai positif untuk biaya tambahan (misal Extra Shot: +5000), negatif untuk diskon (misal Less Sugar: 0).</div>
                </div>
              </>
            )}
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Batal</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving?'Menyimpan...':'Simpan'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ─── Main Page ─────────────────────────────────────────────────────── */
export default function ProdukPage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [rawMaterials, setRawMaterials] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editProduct, setEditProduct] = useState(null);

  async function load() {
    const [p,c,rm] = await Promise.all([api.getProducts(),api.getCategories(),api.getRawMaterials()]);
    setProducts(p); setCategories(c); setRawMaterials(rm);
  }
  useEffect(()=>{ load(); },[]);

  async function handleDelete(id, name) {
    if (!confirm(`Hapus produk "${name}"?`)) return;
    try { await api.deleteProduct(id); toast('Produk dihapus!','success'); load(); }
    catch(e) { toast(e.message,'error'); }
  }

  const filtered = products.filter(p=>
    (!selectedCat||p.category===selectedCat) &&
    (!search||p.name.toLowerCase().includes(search.toLowerCase())||(p.sku||'').toLowerCase().includes(search.toLowerCase()))
  ).sort((a,b) => {
    const catCmp = (a.category||'').localeCompare(b.category||'');
    if (catCmp !== 0) return catCmp;
    return (a.name||'').localeCompare(b.name||'');
  });

  return (
    <div>
      <div className="filters-bar">
        <div className="search-wrap" style={{flex:1,maxWidth:320}}>
          <Search className="search-icon" size={16}/>
          <input className="form-control" placeholder="Cari produk atau SKU..." value={search} onChange={e=>setSearch(e.target.value)} style={{paddingLeft:40}}/>
        </div>
        <div className="filter-tabs">
          <button className={`filter-tab${selectedCat===''?' active':''}`} onClick={()=>setSelectedCat('')}>Semua</button>
          {categories.map(c=><button key={c} className={`filter-tab${selectedCat===c?' active':''}`} onClick={()=>setSelectedCat(c)}>{c}</button>)}
        </div>
        <button id="add-product-btn" className="btn btn-primary" onClick={()=>{setEditProduct(null);setShowModal(true);}} style={{marginLeft:'auto'}}>
          <Plus size={16}/> Tambah Produk
        </button>
      </div>

      <div className="card">
        <div style={{display:'flex',justifyContent:'space-between',marginBottom:16}}>
          <div className="card-title">Daftar Produk <span style={{color:'var(--text-muted)',fontWeight:400,fontSize:14}}>({filtered.length} produk)</span></div>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Produk</th><th>SKU</th><th>Kategori</th><th>Harga</th><th>Varian</th><th>Resep BOM</th><th>Modifier</th><th>Aksi</th></tr></thead>
            <tbody>
              {filtered.map(p=>(
                <tr key={p.id}>
                  <td>
                    <div style={{display:'flex',alignItems:'center',gap:12}}>
                      <span style={{fontSize:24}}>{CATEGORY_EMOJI[p.category]||'📦'}</span>
                      <div><div style={{fontWeight:600}}>{p.name}</div><div style={{fontSize:12,color:'var(--text-muted)'}}>{p.description}</div></div>
                    </div>
                  </td>
                  <td><span style={{fontFamily:'monospace',fontSize:13}}>{p.sku}</span></td>
                  <td><span className="badge badge-info">{p.category}</span></td>
                  <td><strong>{formatCurrency(p.price)}</strong>{p.variants&&p.variants.length>0&&<div style={{fontSize:11,color:'var(--text-muted)',marginTop:2}}>{p.variants.length} varian</div>}</td>
                  <td>{p.variants&&p.variants.length>0 ? <span style={{fontSize:12,color:'var(--primary)',fontWeight:600}}>🌡️ {p.variants.map(v=>v.name).join('/')}</span> : <span style={{fontSize:12,color:'var(--text-dim)'}}>—</span>}</td>
                  <td>{p.recipe&&p.recipe.length>0 ? <span style={{display:'flex',alignItems:'center',gap:4,fontSize:13,color:'var(--primary)'}}><FlaskConical size={13}/> {p.recipe.length} bahan</span> : (p.variants&&p.variants.length>0 ? <span style={{fontSize:11,color:'var(--text-muted)'}}>per varian</span> : <span style={{fontSize:12,color:'var(--text-dim)'}}>—</span>)}</td>
                  <td>{p.modifiers&&p.modifiers.length>0 ? <span style={{fontSize:12,color:'var(--accent)',fontWeight:600}}>✨ {p.modifiers.length} opsi</span> : <span style={{fontSize:12,color:'var(--text-dim)'}}>—</span>}</td>
                  <td>
                    <div style={{display:'flex',gap:8}}>
                      <button className="btn btn-secondary btn-sm btn-icon" onClick={()=>{setEditProduct(p);setShowModal(true);}} title="Edit"><Edit2 size={14}/></button>
                      <button className="btn btn-danger btn-sm btn-icon" onClick={()=>handleDelete(p.id,p.name)} title="Hapus"><Trash2 size={14}/></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length===0&&<div style={{textAlign:'center',padding:40,color:'var(--text-dim)'}}>Tidak ada produk ditemukan</div>}
        </div>
      </div>

      {showModal&&(
        <ProductModal product={editProduct} categories={categories} rawMaterials={rawMaterials} onClose={()=>setShowModal(false)} onSave={()=>{setShowModal(false);load();}}/>
      )}
    </div>
  );
}
