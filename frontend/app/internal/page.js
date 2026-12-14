'use client';
import { useEffect, useState, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  api,
  CALIBRATION_PRESETS,
  formatNumber,
  formatDate,
  getUser,
} from '@/lib/api';
import { evaluateInternalUsagePolicy } from '@/lib/posLogic';
import { formatRupiah } from '@/lib/posRevisionConfig';
import { toast } from '@/components/Toast';
import craft from '@/components/welasihCraft.module.css';
import {
  Clock,
  Coffee,
  Utensils,
  AlertTriangle,
  Search,
  X,
  ArrowRight,
  ShieldAlert,
  Users,
  Pencil,
  CheckCircle2,
  Ban,
  KeyRound,
  Delete,
} from 'lucide-react';

function formatShortTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

export default function InternalUsagePage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [shifts, setShifts] = useState([]);
  const [products, setProducts] = useState([]);
  const [rawMaterials, setRawMaterials] = useState([]);
  const [staffRoster, setStaffRoster] = useState([]);
  const [settings, setSettings] = useState({});
  const [internalUsages, setInternalUsages] = useState([]);
  const [loading, setLoading] = useState(true);

  const [scope, setScope] = useState('active'); // 'active' | 'all' (admin only)
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'staff_meal' | 'calibration' | 'anomaly' | 'voided'
  const [search, setSearch] = useState('');

  // Modal Catat Pemakaian Internal
  const [usageModal, setUsageModal] = useState(false);
  const [usageType, setUsageType] = useState('staff_meal');
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [selectedVariant, setSelectedVariant] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState(CALIBRATION_PRESETS[0].id);
  const [usageNotes, setUsageNotes] = useState('');
  const [adminOverride, setAdminOverride] = useState(false);
  const [overrideReason, setOverrideReason] = useState('');
  const [submittingUsage, setSubmittingUsage] = useState(false);

  // Modal Absen Masuk Kru via PIN (Kasir & Admin)
  const [clockInModal, setClockInModal] = useState(false);
  const [clockInEmpId, setClockInEmpId] = useState('');
  const [clockInPin, setClockInPin] = useState('');
  const [clockingIn, setClockingIn] = useState(false);

  // Modal Atur Kru Manual (Pengecualian Khusus Admin)
  const [rosterModal, setRosterModal] = useState(false);
  const [rosterDraft, setRosterDraft] = useState([]);
  const [savingRoster, setSavingRoster] = useState(false);

  // Modal Manajemen Admin (Edit Catatan, Verifikasi Anomali, Void BOM)
  const [editNoteTarget, setEditNoteTarget] = useState(null);
  const [editNoteInput, setEditNoteInput] = useState('');
  const [verifyTarget, setVerifyTarget] = useState(null);
  const [verifyNoteInput, setVerifyNoteInput] = useState('');
  const [voidTarget, setVoidTarget] = useState(null);
  const [voidReasonInput, setVoidReasonInput] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const loadAll = useCallback(async () => {
    const u = getUser();
    setUser(u);
    const admin = u?.role === 'admin';
    const [s, ps, rms, st, usages, roster] = await Promise.all([
      api.getShifts(),
      api.getProducts().catch(() => []),
      api.getRawMaterials().catch(() => []),
      api.getSettings().catch(() => ({})),
      api.getInternalUsages().catch(() => []),
      api.getStaffRoster().catch(() => []),
    ]);
    const shiftList = Array.isArray(s) ? s : [];
    setShifts(shiftList);
    setProducts(Array.isArray(ps) ? ps : []);
    setRawMaterials(Array.isArray(rms) ? rms : []);
    setSettings(st || {});
    setInternalUsages(Array.isArray(usages) ? usages : []);
    setStaffRoster(Array.isArray(roster) ? roster : []);
    if (admin && !shiftList.some(x => x.status === 'active')) {
      setScope('all');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAll().catch(() => setLoading(false));
  }, [loadAll]);

  const isAdmin = user?.role === 'admin';
  const activeShift = shifts.find(s => s.status === 'active') || null;
  const staffMealLimit = settings.staffMealQuotaPerShift ?? 1;
  const calLimit = settings.calibrationLimitPerShift ?? 3;

  const dutyEmployeeIds = useMemo(() => {
    if (!activeShift) return [];
    if (Array.isArray(activeShift.dutyEmployeeIds) && activeShift.dutyEmployeeIds.length > 0) {
      return activeShift.dutyEmployeeIds;
    }
    return activeShift.cashierId ? [activeShift.cashierId] : [];
  }, [activeShift]);

  const clockInByEmp = useMemo(() => {
    const map = {};
    (activeShift?.clockIns || []).forEach(c => {
      map[String(c.employeeId)] = c;
    });
    return map;
  }, [activeShift]);

  const dutyStaff = useMemo(() => {
    const setIds = new Set(dutyEmployeeIds.map(String));
    const list = staffRoster.filter(e => setIds.has(String(e.id)));
    if (list.length > 0) return list;
    return staffRoster;
  }, [staffRoster, dutyEmployeeIds]);

  const unclockedStaff = useMemo(() => {
    const setIds = new Set(dutyEmployeeIds.map(String));
    return staffRoster.filter(e => !setIds.has(String(e.id)));
  }, [staffRoster, dutyEmployeeIds]);

  const modalStaffOptions = useMemo(() => {
    if (isAdmin) return staffRoster;
    if (dutyStaff.length > 0) return dutyStaff;
    return user ? [{ id: user.id, name: user.name, role: user.role, division: 'Bar & Kasir' }] : [];
  }, [isAdmin, staffRoster, dutyStaff, user]);

  const activeShiftAllUsages = useMemo(() => {
    if (!activeShift) return [];
    return internalUsages.filter(u => u.shiftId === activeShift.id);
  }, [internalUsages, activeShift]);

  const activeShiftValidUsages = useMemo(
    () => activeShiftAllUsages.filter(u => u.status !== 'voided'),
    [activeShiftAllUsages]
  );

  const scopedUsages = useMemo(() => {
    if (!isAdmin) return activeShiftValidUsages;
    if (scope === 'active' && activeShift) return activeShiftAllUsages;
    return internalUsages;
  }, [isAdmin, scope, activeShift, activeShiftValidUsages, activeShiftAllUsages, internalUsages]);

  const filteredUsages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedUsages.filter(u => {
      if (typeFilter === 'staff_meal' && (u.type !== 'staff_meal' || u.status === 'voided')) return false;
      if (typeFilter === 'calibration' && (u.type !== 'calibration' || u.status === 'voided')) return false;
      if (isAdmin && typeFilter === 'anomaly' && (!u.flagged || u.status === 'voided')) return false;
      if (isAdmin && typeFilter === 'voided' && u.status !== 'voided') return false;
      if (q) {
        const hay = `${u.id} ${u.itemLabel} ${u.employeeName} ${u.actor || ''} ${u.notes || ''} ${isAdmin ? `${u.flagReason || ''} ${u.voidReason || ''}` : ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scopedUsages, typeFilter, search, isAdmin]);

  const mealUsedByEmp = useMemo(() => {
    const map = {};
    activeShiftValidUsages.forEach(u => {
      if (u.type === 'staff_meal') {
        const k = String(u.employeeId);
        map[k] = (map[k] || 0) + 1;
      }
    });
    return map;
  }, [activeShiftValidUsages]);

  const selectedProduct = useMemo(
    () => products.find(p => p.id === selectedProductId) || null,
    [products, selectedProductId]
  );

  const rawById = useMemo(
    () => new Map(rawMaterials.map(m => [m.id, m])),
    [rawMaterials]
  );

  function openUsageModal(initialType = 'staff_meal', presetEmpId = null) {
    if (!activeShift) {
      toast('Buka shift kasir terlebih dahulu sebelum mencatat pemakaian internal', 'warning');
      return;
    }
    const firstProd = products[0] || null;
    const availableOption = presetEmpId
      || (initialType === 'staff_meal'
        ? (modalStaffOptions.find(e => (mealUsedByEmp[String(e.id)] || 0) < staffMealLimit)?.id || modalStaffOptions[0]?.id)
        : (modalStaffOptions.find(e => e.id === user?.id)?.id || modalStaffOptions[0]?.id))
      || user?.id
      || '';

    setUsageType(initialType);
    setSelectedEmpId(availableOption);
    setSelectedProductId(firstProd?.id || '');
    setSelectedVariant(firstProd?.variants?.length ? firstProd.variants[0].name : '');
    setSelectedPresetId(CALIBRATION_PRESETS[0].id);
    setUsageNotes('');
    setAdminOverride(false);
    setOverrideReason('');
    setUsageModal(true);
  }

  function openClockInModal() {
    if (!activeShift) return;
    if (!unclockedStaff.length) {
      toast('Seluruh staf aktif sudah tercatat absen masuk pada shift ini', 'info');
      return;
    }
    const preferred = unclockedStaff.find(e => e.role !== 'admin') || unclockedStaff[0];
    setClockInEmpId(preferred?.id || '');
    setClockInPin('');
    setClockInModal(true);
  }

  function tapPinKey(key) {
    if (key === 'CLR') {
      setClockInPin('');
      return;
    }
    if (key === 'DEL') {
      setClockInPin(prev => prev.slice(0, -1));
      return;
    }
    setClockInPin(prev => (prev.length >= 6 ? prev : prev + key));
  }

  async function submitClockIn(e) {
    e.preventDefault();
    if (!activeShift || !clockInEmpId) return;
    setClockingIn(true);
    try {
      const res = await api.clockInStaffWithPin(
        activeShift.id,
        clockInEmpId,
        clockInPin,
        user?.username || 'kasir',
        user?.role || 'cashier'
      );
      toast(`${res.employee.name} berhasil absen masuk · Jatah Staff Meal aktif`, 'success');
      setClockInModal(false);
      setClockInPin('');
      await loadAll();
    } catch (err) {
      toast(err.message || 'PIN absen masuk tidak valid', 'error');
      setClockInPin('');
    }
    setClockingIn(false);
  }

  function handleSelectProduct(pid) {
    setSelectedProductId(pid);
    const prod = products.find(p => p.id === pid);
    setSelectedVariant(prod?.variants?.length ? prod.variants[0].name : '');
  }

  const targetEmp = modalStaffOptions.find(e => String(e.id) === String(selectedEmpId))
    || staffRoster.find(e => String(e.id) === String(selectedEmpId))
    || (user ? { id: user.id, name: user.name } : null);

  const policyPreview = useMemo(() => {
    if (!activeShift) return { allowed: false, flagged: false, usedCount: 0, limit: 1, reason: null };
    return evaluateInternalUsagePolicy({
      type: usageType,
      shiftId: activeShift.id,
      employeeId: targetEmp?.id || user?.id || 'staff',
      existingUsages: internalUsages,
      staffMealQuota: staffMealLimit,
      calibrationWarnLimit: calLimit,
    });
  }, [activeShift, usageType, targetEmp, user, internalUsages, staffMealLimit, calLimit]);

  const previewRecipe = useMemo(() => {
    if (usageType === 'staff_meal') {
      if (!selectedProduct) return [];
      const variant = selectedVariant && selectedProduct.variants
        ? selectedProduct.variants.find(v => v.name === selectedVariant)
        : (selectedProduct.variants?.length ? selectedProduct.variants[0] : null);
      return variant ? variant.recipe : (selectedProduct.recipe || []);
    }
    const preset = CALIBRATION_PRESETS.find(p => p.id === selectedPresetId) || CALIBRATION_PRESETS[0];
    return preset.recipe || [];
  }, [usageType, selectedProduct, selectedVariant, selectedPresetId]);

  async function submitInternalUsage(e) {
    e.preventDefault();
    if (!activeShift) return;
    if (usageType === 'staff_meal' && !selectedProductId) {
      toast('Pilih menu jatah staf terlebih dahulu', 'warning');
      return;
    }
    if (!policyPreview.allowed && (!isAdmin || !adminOverride || !overrideReason.trim())) {
      toast(policyPreview.reason || 'Kuota jatah staf shift ini sudah terpakai', 'warning');
      return;
    }

    setSubmittingUsage(true);
    try {
      const rec = await api.recordInternalUsage({
        shiftId: activeShift.id,
        type: usageType,
        productId: usageType === 'staff_meal' ? selectedProductId : null,
        variant: usageType === 'staff_meal' ? (selectedVariant || null) : null,
        presetId: usageType === 'calibration' ? selectedPresetId : null,
        employeeId: targetEmp?.id || user?.id,
        employeeName: targetEmp?.name || user?.name || 'Staf',
        actor: user?.username || 'staf',
        actorRole: user?.role || 'cashier',
        notes: usageNotes.trim(),
        adminOverride: isAdmin && adminOverride,
        overrideReason: overrideReason.trim(),
      });
      if (isAdmin && rec.flagged) {
        toast(`${rec.id} dicatat dengan tanda Anomali di Log Audit`, 'warning');
      } else {
        toast(`${rec.id} (${rec.itemLabel}) berhasil dicatat & stok BOM terpotong`, 'success');
      }
      setUsageModal(false);
      await loadAll();
    } catch (err) {
      toast(err.message || 'Gagal mencatat pemakaian internal', 'error');
    }
    setSubmittingUsage(false);
  }

  function openRosterModal() {
    if (!activeShift || !isAdmin) return;
    setRosterDraft([...dutyEmployeeIds]);
    setRosterModal(true);
  }

  function toggleRosterMember(empId) {
    setRosterDraft(prev => (
      prev.includes(empId) ? prev.filter(id => id !== empId) : [...prev, empId]
    ));
  }

  async function saveRoster() {
    if (!activeShift || !isAdmin) return;
    if (!rosterDraft.length) {
      toast('Minimal 1 kru harus dipilih dalam shift aktif', 'warning');
      return;
    }
    setSavingRoster(true);
    try {
      await api.updateShiftDutyStaff(activeShift.id, rosterDraft, user?.username || 'admin', user?.role || 'admin');
      toast(`Kru bertugas diperbarui (${rosterDraft.length} staf)`, 'success');
      setRosterModal(false);
      await loadAll();
    } catch (err) {
      toast(err.message || 'Gagal memperbarui kru shift', 'error');
    }
    setSavingRoster(false);
  }

  async function submitEditNote(e) {
    e.preventDefault();
    if (!editNoteTarget) return;
    setActionBusy(true);
    try {
      await api.updateInternalUsageNote(editNoteTarget.id, editNoteInput, user?.username || 'admin', user?.role || 'admin');
      toast(`Catatan ${editNoteTarget.id} diperbarui`, 'success');
      setEditNoteTarget(null);
      await loadAll();
    } catch (err) {
      toast(err.message || 'Gagal memperbarui catatan', 'error');
    }
    setActionBusy(false);
  }

  async function submitVerifyAnomaly(e) {
    e.preventDefault();
    if (!verifyTarget || !verifyNoteInput.trim()) {
      toast('Catatan peninjauan wajib diisi', 'warning');
      return;
    }
    setActionBusy(true);
    try {
      await api.verifyInternalUsageAnomaly(verifyTarget.id, verifyNoteInput, user?.username || 'admin', user?.role || 'admin');
      toast(`Anomali ${verifyTarget.id} berhasil diverifikasi`, 'success');
      setVerifyTarget(null);
      setVerifyNoteInput('');
      await loadAll();
    } catch (err) {
      toast(err.message || 'Gagal memverifikasi anomali', 'error');
    }
    setActionBusy(false);
  }

  async function submitVoidUsage(e) {
    e.preventDefault();
    if (!voidTarget || !voidReasonInput.trim()) {
      toast('Alasan pembatalan wajib diisi', 'warning');
      return;
    }
    setActionBusy(true);
    try {
      await api.voidInternalUsage(voidTarget.id, voidReasonInput, user?.username || 'admin', user?.role || 'admin');
      toast(`${voidTarget.id} dibatalkan, stok BOM & kuota staf dikembalikan`, 'success');
      setVoidTarget(null);
      setVoidReasonInput('');
      await loadAll();
    } catch (err) {
      toast(err.message || 'Gagal membatalkan catatan', 'error');
    }
    setActionBusy(false);
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300 }}>
        <div className="spin" style={{ width: 26, height: 26, border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%' }} />
      </div>
    );
  }

  const shiftMealCount = activeShiftValidUsages.filter(u => u.type === 'staff_meal').length;
  const shiftCalCount = activeShiftValidUsages.filter(u => u.type === 'calibration').length;

  const scopedActive = scopedUsages.filter(u => u.status !== 'voided');
  const scopedHpp = scopedActive.reduce((s, u) => s + (Number(u.hppCost) || 0), 0);
  const scopedPendingAnomalies = scopedActive.filter(u => u.flagged && !u.verified).length;
  const scopedAllAnomalies = scopedActive.filter(u => u.flagged).length;
  const scopedVoidCount = scopedUsages.filter(u => u.status === 'voided').length;

  const filterTabs = isAdmin
    ? [
        { key: 'all', label: 'Semua' },
        { key: 'staff_meal', label: 'Staff Meal' },
        { key: 'calibration', label: 'Kalibrasi' },
        { key: 'anomaly', label: `Anomali (${scopedAllAnomalies})` },
        { key: 'voided', label: `Void (${scopedVoidCount})` },
      ]
    : [
        { key: 'all', label: 'Semua' },
        { key: 'staff_meal', label: 'Staff Meal' },
        { key: 'calibration', label: 'Kalibrasi' },
      ];

  return (
    <div>
      {/* Header Shift & Aksi Cepat */}
      <div className={craft.shiftBanner}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className={`stat-icon ${activeShift ? 'success' : 'warning'}`} style={{ width: 38, height: 38, marginBottom: 0 }}>
            <Clock size={18} strokeWidth={1.75} />
          </div>
          <div>
            <div style={{ fontWeight: 800 }}>
              {activeShift ? `Shift Aktif · PIC Kasir: ${activeShift.cashierName}` : 'Belum Ada Shift Aktif'}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {activeShift
                ? isAdmin
                  ? `Dibuka ${formatDate(activeShift.startTime)} · ${dutyStaff.length} kru hadir · Kuota ${staffMealLimit}x/staf, batas wajar kalibrasi ${calLimit}x/shift`
                  : `Dibuka ${formatDate(activeShift.startTime)} · ${dutyStaff.length} kru sudah absen hadir · Kalibrasi shift ini: ${shiftCalCount}x`
                : 'Buka shift di halaman Kasir terlebih dahulu untuk mencatat Staff Meal atau Kalibrasi Espresso'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {activeShift ? (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-pill btn-sm"
                onClick={openClockInModal}
                disabled={!unclockedStaff.length}
                title={unclockedStaff.length ? 'Absen masuk kru shift via PIN pribadi' : 'Seluruh staf aktif sudah absen'}
              >
                <KeyRound size={14} strokeWidth={2} />
                <span>Absen Kru (PIN){unclockedStaff.length > 0 ? ` · ${unclockedStaff.length}` : ''}</span>
              </button>
              {isAdmin && (
                <button
                  type="button"
                  className="btn btn-secondary btn-pill btn-sm"
                  onClick={openRosterModal}
                  title="Pengecualian koreksi daftar kru manual oleh Admin"
                >
                  <Users size={14} strokeWidth={2} /> Koreksi Kru ({dutyStaff.length})
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-pill btn-sm"
                onClick={() => openUsageModal('calibration')}
              >
                <Coffee size={14} strokeWidth={2} /> Catat Kalibrasi
              </button>
              <button
                type="button"
                className="btn btn-primary btn-pill btn-sm"
                onClick={() => openUsageModal('staff_meal')}
              >
                <Utensils size={14} strokeWidth={2} /> Catat Staff Meal
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-pill btn-sm"
              onClick={() => router.push('/kasir')}
            >
              Buka Kasir <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Ringkasan Berbeda Sesuai Peran: Admin (Kontrol Biaya & Audit) vs Kasir (Kru Hadir & Ambil Jatah 1-Klik) */}
      {isAdmin ? (
        <div className="stats-grid" style={{ marginBottom: 18 }}>
          <div className="stat-card">
            <div className="stat-icon accent"><Utensils size={18} /></div>
            <div className="stat-value">{formatNumber(shiftMealCount)} / {formatNumber(dutyStaff.length * staffMealLimit)}</div>
            <div className="stat-label">Jatah Staf Terpakai (Shift Aktif)</div>
          </div>

          <div className="stat-card">
            <div className={`stat-icon ${shiftCalCount > calLimit ? 'danger' : 'info'}`}><Coffee size={18} /></div>
            <div className="stat-value" style={{ color: shiftCalCount > calLimit ? 'var(--danger)' : 'var(--text)' }}>
              {shiftCalCount} / {calLimit}
            </div>
            <div className="stat-label">Kalibrasi Espresso Shift Aktif</div>
          </div>

          <div className="stat-card">
            <div className="stat-icon warning"><ShieldAlert size={18} /></div>
            <div className="stat-value" style={{ color: 'var(--warning)' }}>{formatRupiah(scopedHpp)}</div>
            <div className="stat-label">
              Beban HPP Aktif ({scope === 'active' && activeShift ? 'Shift Aktif' : 'Semua Riwayat'})
            </div>
          </div>

          <div className="stat-card">
            <div className={`stat-icon ${scopedPendingAnomalies > 0 ? 'danger' : 'success'}`}><AlertTriangle size={18} /></div>
            <div className="stat-value" style={{ color: scopedPendingAnomalies > 0 ? 'var(--danger)' : 'var(--success)' }}>
              {formatNumber(scopedPendingAnomalies)}
            </div>
            <div className="stat-label">Anomali Belum Ditinjau</div>
          </div>
        </div>
      ) : activeShift ? (
        <div className="card" style={{ marginBottom: 18 }}>
          <div className="card-header" style={{ marginBottom: 12 }}>
            <div>
              <div className="card-title">Kru Hadir &amp; Jatah Staff Meal Shift Ini</div>
              <div className="card-subtitle">
                Kru baru datang cukup klik <strong>Absen Kru (PIN)</strong> di atas dengan PIN pribadinya agar otomatis masuk daftar dan membuka kuota jatah
              </div>
            </div>
            <span className="badge badge-muted">{dutyStaff.length} kru hadir</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(255px, 1fr))', gap: 10 }}>
            {dutyStaff.map(member => {
              const used = mealUsedByEmp[String(member.id)] || 0;
              const remaining = Math.max(0, staffMealLimit - used);
              const done = remaining === 0;
              const clockEntry = clockInByEmp[String(member.id)];
              const clockLabel = clockEntry?.time ? `Hadir ${formatShortTime(clockEntry.time)}` : 'Hadir';
              return (
                <div
                  key={member.id}
                  style={{
                    background: 'var(--surface-subtle)',
                    border: `1px solid ${done ? 'var(--border)' : 'var(--accent-border)'}`,
                    borderRadius: 16,
                    padding: '12px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 800, fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {member.name}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                      <span className="badge badge-muted">{member.division}</span>
                      <span className={`badge ${done ? 'badge-muted' : 'badge-success'}`}>
                        {done ? 'Sudah Diambil' : `Sisa ${remaining}/${staffMealLimit}`}
                      </span>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 4 }}>
                      {clockLabel}
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`btn btn-xs btn-pill ${done ? 'btn-secondary' : 'btn-primary'}`}
                    disabled={done}
                    onClick={() => openUsageModal('staff_meal', member.id)}
                    style={{ flexShrink: 0 }}
                  >
                    {done ? 'Selesai' : 'Ambil Jatah'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Filter & Pencarian */}
      <div className="filter-bar" style={{ justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {isAdmin && (
            <div className="seg-tabs">
              <button
                type="button"
                className={`seg-tab${scope === 'active' ? ' active' : ''}`}
                disabled={!activeShift}
                onClick={() => setScope('active')}
              >
                Shift Aktif ({activeShiftAllUsages.length})
              </button>
              <button
                type="button"
                className={`seg-tab${scope === 'all' ? ' active' : ''}`}
                onClick={() => setScope('all')}
              >
                Semua Riwayat ({internalUsages.length})
              </button>
            </div>
          )}

          <div className="seg-tabs">
            {filterTabs.map(f => (
              <button
                key={f.key}
                type="button"
                className={`seg-tab${typeFilter === f.key ? ' active' : ''}`}
                onClick={() => setTypeFilter(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ position: 'relative', flex: 1, minWidth: 200, maxWidth: 320 }}>
          <Search size={14} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--text-dim)' }} />
          <input
            className="form-control"
            style={{ paddingLeft: 34, height: 38 }}
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Cari ID, menu, staf, atau catatan..."
          />
        </div>
      </div>

      {/* Tabel Riwayat Pemakaian Internal */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Waktu</th>
                <th>ID</th>
                <th>Jenis</th>
                <th>Item &amp; Pemotongan BOM</th>
                <th>Penerima / Staf</th>
                {isAdmin && <th className="num">HPP Internal</th>}
                {isAdmin && <th>Status Audit</th>}
                {isAdmin && <th>Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {filteredUsages.map(u => {
                const isVoid = u.status === 'voided';
                const rowOpacity = isVoid ? 0.58 : 1;
                return (
                  <tr key={u.id} style={{ opacity: rowOpacity }}>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {formatDate(u.createdAt)}
                    </td>
                    <td className="tabular" style={{ fontWeight: 700, fontSize: 12 }}>{u.id}</td>
                    <td>
                      <span className={`badge ${u.type === 'staff_meal' ? 'badge-accent' : 'badge-info'}`}>
                        {u.type === 'staff_meal' ? 'Staff Meal' : 'Kalibrasi'}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 700, fontSize: 13, textDecoration: isVoid ? 'line-through' : 'none' }}>
                        {u.itemLabel}
                      </div>
                      {u.ingredients?.length > 0 && (
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                          BOM: {u.ingredients.map(i => `${i.name} -${i.qty}${i.unit}`).join(', ')}
                        </div>
                      )}
                      {u.notes && (
                        <div style={{ fontSize: 11, color: 'var(--text-dim)', fontStyle: 'italic', marginTop: 2 }}>
                          Catatan: {u.notes}
                        </div>
                      )}
                      {isAdmin && isVoid && u.voidReason && (
                        <div style={{ fontSize: 11, color: 'var(--danger)', fontWeight: 700, marginTop: 2 }}>
                          Dibatalkan ({u.voidedBy}): {u.voidReason}
                        </div>
                      )}
                      {isAdmin && u.verified && u.verifiedNote && !isVoid && (
                        <div style={{ fontSize: 11, color: 'var(--success)', fontWeight: 600, marginTop: 2 }}>
                          Ditinjau ({u.verifiedBy}): {u.verifiedNote}
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: 12.5 }}>{u.employeeName}</div>
                      {u.actor && (
                        <div style={{ fontSize: 10.5, color: 'var(--text-dim)' }}>
                          Input: {u.actor}
                        </div>
                      )}
                    </td>
                    {isAdmin && (
                      <td
                        className="num"
                        style={{
                          fontWeight: 700,
                          color: isVoid ? 'var(--text-dim)' : 'var(--warning)',
                          textDecoration: isVoid ? 'line-through' : 'none',
                        }}
                      >
                        {formatRupiah(u.hppCost || 0)}
                      </td>
                    )}
                    {isAdmin && (
                      <td>
                        {isVoid ? (
                          <span className="badge badge-danger">Void</span>
                        ) : u.flagged && !u.verified ? (
                          <>
                            <span className="badge badge-danger" title={u.flagReason || 'Anomali kuota'}>
                              <AlertTriangle size={10} /> Anomali
                            </span>
                            {u.flagReason && (
                              <div style={{ fontSize: 10.5, color: 'var(--danger)', marginTop: 3 }}>
                                {u.flagReason}
                              </div>
                            )}
                          </>
                        ) : u.flagged && u.verified ? (
                          <span className="badge badge-info">
                            <CheckCircle2 size={10} /> Terverifikasi
                          </span>
                        ) : (
                          <span className="badge badge-success">Normal</span>
                        )}
                      </td>
                    )}
                    {isAdmin && (
                      <td>
                        {isVoid ? (
                          <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>BOM kembali</span>
                        ) : (
                          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-xs"
                              onClick={() => {
                                setEditNoteTarget(u);
                                setEditNoteInput(u.notes || '');
                              }}
                              title="Edit catatan"
                            >
                              <Pencil size={12} />
                            </button>
                            {u.flagged && !u.verified && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-xs"
                                style={{ color: 'var(--success)', borderColor: 'var(--success)' }}
                                onClick={() => {
                                  setVerifyTarget(u);
                                  setVerifyNoteInput('');
                                }}
                                title="Verifikasi anomali"
                              >
                                <CheckCircle2 size={12} />
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-danger btn-xs"
                              onClick={() => {
                                setVoidTarget(u);
                                setVoidReasonInput('');
                              }}
                              title="Batalkan & kembalikan stok BOM"
                            >
                              <Ban size={12} /> Void
                            </button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
              {!filteredUsages.length && (
                <tr>
                  <td colSpan={isAdmin ? 8 : 5} style={{ textAlign: 'center', color: 'var(--text-dim)', padding: 28 }}>
                    {activeShift
                      ? 'Belum ada catatan pemakaian internal pada filter ini.'
                      : 'Buka shift di Kasir untuk mulai mencatat pemakaian internal.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal 0: Absen Masuk Kru via PIN Pribadi */}
      {clockInModal && activeShift && (
        <div className="modal-overlay" onClick={() => !clockingIn && setClockInModal(false)}>
          <div className={`modal ${craft.modalAnimated}`} onClick={e => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="modal-header">
              <div>
                <div className="modal-title">Absen Masuk Kru (PIN)</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Staf memasukkan PIN pribadinya sendiri agar tercatat hadir &amp; membuka jatah shift
                </div>
              </div>
              <button type="button" className="modal-close" onClick={() => setClockInModal(false)} aria-label="Tutup">
                <X size={15} />
              </button>
            </div>

            <form onSubmit={submitClockIn}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Pilih Nama Kru yang Baru Hadir</label>
                  <select
                    className="form-control"
                    value={clockInEmpId}
                    onChange={e => {
                      setClockInEmpId(e.target.value);
                      setClockInPin('');
                    }}
                  >
                    {unclockedStaff.map(emp => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} · {emp.division}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">PIN Pribadi (4-6 Digit)</label>
                  <input
                    className="form-control tabular"
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={clockInPin}
                    onChange={e => setClockInPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="••••"
                    style={{ textAlign: 'center', fontSize: 22, letterSpacing: '0.4em', fontWeight: 800, height: 48 }}
                    autoFocus
                  />
                </div>

                <div className="pos-numpad" style={{ marginBottom: 12 }}>
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLR', '0', 'DEL'].map(k => (
                    <button
                      key={k}
                      type="button"
                      className="numpad-key"
                      onClick={() => tapPinKey(k)}
                    >
                      {k === 'DEL' ? <Delete size={16} /> : k}
                    </button>
                  ))}
                </div>

                <div
                  style={{
                    background: 'var(--surface-subtle)',
                    border: '1px solid var(--border)',
                    borderRadius: 12,
                    padding: '8px 11px',
                    fontSize: 11.5,
                    color: 'var(--text-muted)',
                    lineHeight: 1.5,
                  }}
                >
                  <strong style={{ color: 'var(--text)' }}>PIN Demo Pengujian:</strong>{' '}
                  Bagas (<code>4444</code>) · Fajar (<code>3333</code>) · Ratna (<code>2222</code>) · Bowo (<code>1111</code>)
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary btn-pill" onClick={() => setClockInModal(false)} disabled={clockingIn}>
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn btn-primary btn-pill"
                  disabled={clockingIn || clockInPin.length < 4 || !clockInEmpId}
                >
                  <KeyRound size={14} /> {clockingIn ? 'Memverifikasi...' : 'Konfirmasi Absen Masuk'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 1: Catat Pemakaian Internal */}
      {usageModal && activeShift && (
        <div className="modal-overlay" onClick={() => !submittingUsage && setUsageModal(false)}>
          <div className={`modal modal-md ${craft.modalAnimated}`} onClick={e => e.stopPropagation()} style={{ maxWidth: 520 }}>
            <div className="modal-header">
              <div>
                <div className="modal-title">Catat Pemakaian Internal</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Stok bahan baku (BOM) terpotong otomatis sesuai resep dan tercatat di Log Audit
                </div>
              </div>
              <button type="button" className="modal-close" onClick={() => setUsageModal(false)} aria-label="Tutup">
                <X size={15} />
              </button>
            </div>

            <form onSubmit={submitInternalUsage}>
              <div className="modal-body">
                <div className="seg-tabs" style={{ width: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr', marginBottom: 14 }}>
                  <button
                    type="button"
                    className={`seg-tab${usageType === 'staff_meal' ? ' active' : ''}`}
                    onClick={() => {
                      setUsageType('staff_meal');
                      setAdminOverride(false);
                      setOverrideReason('');
                    }}
                  >
                    Jatah Staf (Staff Meal)
                  </button>
                  <button
                    type="button"
                    className={`seg-tab${usageType === 'calibration' ? ' active' : ''}`}
                    onClick={() => {
                      setUsageType('calibration');
                      setAdminOverride(false);
                      setOverrideReason('');
                    }}
                  >
                    Kalibrasi Espresso
                  </button>
                </div>

                <div className="form-group">
                  <label className="form-label">
                    {usageType === 'staff_meal' ? 'Penerima Jatah Staf' : 'Barista / Staf Pelaksana'}
                  </label>
                  <select
                    className="form-control"
                    value={selectedEmpId}
                    onChange={e => {
                      setSelectedEmpId(e.target.value);
                      setAdminOverride(false);
                      setOverrideReason('');
                    }}
                  >
                    {modalStaffOptions.map(emp => {
                      const used = mealUsedByEmp[String(emp.id)] || 0;
                      const rem = Math.max(0, staffMealLimit - used);
                      const onDuty = dutyEmployeeIds.includes(emp.id);
                      const quotaTag = usageType === 'staff_meal'
                        ? (rem > 0 ? `Sisa ${rem}/${staffMealLimit}` : 'Kuota Habis')
                        : (onDuty ? 'Hadir' : 'Belum Absen');
                      return (
                        <option key={emp.id} value={emp.id}>
                          {emp.name} · {emp.division} ({quotaTag})
                        </option>
                      );
                    })}
                  </select>
                </div>

                {usageType === 'staff_meal' ? (
                  <div className="grid-2">
                    <div className="form-group">
                      <label className="form-label">Menu Jatah</label>
                      <select
                        className="form-control"
                        value={selectedProductId}
                        onChange={e => handleSelectProduct(e.target.value)}
                      >
                        {products.map(p => (
                          <option key={p.id} value={p.id}>{p.name} ({p.category})</option>
                        ))}
                      </select>
                    </div>

                    {selectedProduct?.variants?.length > 0 && (
                      <div className="form-group">
                        <label className="form-label">Varian</label>
                        <select
                          className="form-control"
                          value={selectedVariant}
                          onChange={e => setSelectedVariant(e.target.value)}
                        >
                          {selectedProduct.variants.map(v => (
                            <option key={v.name} value={v.name}>{v.name}</option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="form-group">
                    <label className="form-label">Pilih Preset Kalibrasi (Black &amp; White)</label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      {CALIBRATION_PRESETS.map(preset => {
                        const active = selectedPresetId === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => setSelectedPresetId(preset.id)}
                            className={`${craft.choiceBtn} ${active ? craft.choiceBtnActive : ''}`}
                            style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 3, padding: '10px 12px' }}
                          >
                            <span style={{ fontSize: 12.5 }}>{preset.label}</span>
                            <span className={`${craft.choiceSub} ${active ? craft.choiceSubActive : ''}`} style={{ fontSize: 11 }}>
                              {preset.desc}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {previewRecipe.length > 0 && (
                  <div style={{ background: 'var(--surface-subtle)', border: '1px solid var(--border)', borderRadius: 12, padding: '10px 12px', marginBottom: 14, fontSize: 12 }}>
                    <div style={{ fontWeight: 700, marginBottom: 5, color: 'var(--text-muted)' }}>
                      Stok Bahan Baku (BOM) yang Akan Terpotong:
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {previewRecipe.map(r => {
                        const mat = rawById.get(r.rawMaterialId);
                        return (
                          <span key={r.rawMaterialId} className="badge badge-muted">
                            {mat?.name || r.rawMaterialId}: -{r.qty} {mat?.unit || ''}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}

                {!policyPreview.allowed && (
                  <div style={{ background: 'var(--danger-bg)', border: '1px solid var(--danger-border)', borderRadius: 12, padding: '10px 12px', marginBottom: 14, fontSize: 12, color: 'var(--danger)' }}>
                    <div style={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <AlertTriangle size={14} /> {policyPreview.reason}
                    </div>
                    {isAdmin ? (
                      <div style={{ marginTop: 8 }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, cursor: 'pointer', color: 'var(--text)' }}>
                          <input
                            type="checkbox"
                            checked={adminOverride}
                            onChange={e => setAdminOverride(e.target.checked)}
                          />
                          <span>Gunakan Otorisasi Override Admin (tercatat Anomali di Audit Log)</span>
                        </label>
                        {adminOverride && (
                          <input
                            className="form-control"
                            style={{ marginTop: 8, background: 'var(--surface)' }}
                            value={overrideReason}
                            onChange={e => setOverrideReason(e.target.value)}
                            placeholder="Wajib isi alasan override (mis: Lembur double shift)..."
                          />
                        )}
                      </div>
                    ) : (
                      <div style={{ marginTop: 4, color: 'var(--text-muted)' }}>
                        Kuota staf ini sudah habis. Pilih rekan hadir lain atau hubungi Admin untuk otorisasi tambahan.
                      </div>
                    )}
                  </div>
                )}

                {isAdmin && policyPreview.allowed && policyPreview.flagged && (
                  <div style={{ background: 'var(--warning-bg)', border: '1px solid rgba(201, 122, 22, 0.4)', borderRadius: 12, padding: '10px 12px', marginBottom: 14, fontSize: 12, color: 'var(--warning)', fontWeight: 700 }}>
                    <AlertTriangle size={13} style={{ verticalAlign: -2, marginRight: 5 }} />
                    {policyPreview.reason}. Pencatatan tetap diizinkan, namun otomatis ditandai Anomali untuk audit Admin.
                  </div>
                )}

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Catatan Operasional (Opsional)</label>
                  <input
                    className="form-control"
                    value={usageNotes}
                    onChange={e => setUsageNotes(e.target.value)}
                    placeholder={
                      usageType === 'calibration'
                        ? 'Contoh: Dial-in pagi / ganti batch biji kopi baru'
                        : 'Contoh: Jatah shift pagi'
                    }
                    maxLength={140}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary btn-pill" onClick={() => setUsageModal(false)} disabled={submittingUsage}>
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn btn-primary btn-pill"
                  disabled={submittingUsage || (!policyPreview.allowed && (!isAdmin || !adminOverride || !overrideReason.trim()))}
                >
                  {submittingUsage ? 'Menyimpan...' : 'Simpan & Potong BOM'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2 (Khusus Admin): Koreksi Manual Kru Shift */}
      {rosterModal && activeShift && isAdmin && (
        <div className="modal-overlay" onClick={() => !savingRoster && setRosterModal(false)}>
          <div className={`modal ${craft.modalAnimated}`} onClick={e => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div className="modal-header">
              <div>
                <div className="modal-title">Koreksi Kru Shift (Pengecualian Admin)</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Normalnya kru absen sendiri lewat PIN. Gunakan ini hanya jika ada staf lupa PIN atau koreksi kehadiran.
                </div>
              </div>
              <button type="button" className="modal-close" onClick={() => setRosterModal(false)} aria-label="Tutup">
                <X size={15} />
              </button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {staffRoster.map(emp => {
                  const checked = rosterDraft.includes(emp.id);
                  return (
                    <label
                      key={emp.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: '10px 12px',
                        borderRadius: 12,
                        cursor: 'pointer',
                        background: checked ? 'var(--accent-subtle)' : 'var(--surface-subtle)',
                        border: `1px solid ${checked ? 'var(--accent-border)' : 'var(--border)'}`,
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleRosterMember(emp.id)}
                        />
                        <span>
                          <strong style={{ display: 'block', fontSize: 13.5 }}>{emp.name}</strong>
                          <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{emp.division}</span>
                        </span>
                      </span>
                      <span className={`badge ${checked ? 'badge-accent' : 'badge-muted'}`}>
                        {checked ? 'Hadir' : 'Belum Absen'}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary btn-pill" onClick={() => setRosterModal(false)} disabled={savingRoster}>
                Batal
              </button>
              <button type="button" className="btn btn-primary btn-pill" onClick={saveRoster} disabled={savingRoster || !rosterDraft.length}>
                {savingRoster ? 'Menyimpan...' : `Simpan Koreksi (${rosterDraft.length})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 3 (Admin): Edit Catatan */}
      {editNoteTarget && isAdmin && (
        <div className="modal-overlay" onClick={() => !actionBusy && setEditNoteTarget(null)}>
          <div className={`modal ${craft.modalAnimated}`} onClick={e => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="modal-header">
              <div>
                <div className="modal-title">Edit Catatan {editNoteTarget.id}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {editNoteTarget.itemLabel} · {editNoteTarget.employeeName}
                </div>
              </div>
              <button type="button" className="modal-close" onClick={() => setEditNoteTarget(null)}><X size={15} /></button>
            </div>
            <form onSubmit={submitEditNote}>
              <div className="modal-body">
                <label className="form-label">Catatan Operasional</label>
                <textarea
                  className="form-control"
                  value={editNoteInput}
                  onChange={e => setEditNoteInput(e.target.value)}
                  placeholder="Masukkan catatan tambahan..."
                  maxLength={140}
                  autoFocus
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary btn-pill" onClick={() => setEditNoteTarget(null)} disabled={actionBusy}>
                  Batal
                </button>
                <button type="submit" className="btn btn-primary btn-pill" disabled={actionBusy}>
                  {actionBusy ? 'Menyimpan...' : 'Simpan Catatan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 4 (Admin): Verifikasi Anomali */}
      {verifyTarget && isAdmin && (
        <div className="modal-overlay" onClick={() => !actionBusy && setVerifyTarget(null)}>
          <div className={`modal ${craft.modalAnimated}`} onClick={e => e.stopPropagation()} style={{ maxWidth: 430 }}>
            <div className="modal-header">
              <div>
                <div className="modal-title">Verifikasi Anomali {verifyTarget.id}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {verifyTarget.itemLabel} · {verifyTarget.employeeName}
                </div>
              </div>
              <button type="button" className="modal-close" onClick={() => setVerifyTarget(null)}><X size={15} /></button>
            </div>
            <form onSubmit={submitVerifyAnomaly}>
              <div className="modal-body">
                <div style={{ background: 'var(--warning-bg)', borderRadius: 12, padding: '10px 12px', fontSize: 12, color: 'var(--warning)', fontWeight: 700, marginBottom: 12 }}>
                  Pemicu: {verifyTarget.flagReason || 'Melebihi batas wajar shift'}
                </div>
                <label className="form-label">Catatan Peninjauan Admin *</label>
                <textarea
                  className="form-control"
                  value={verifyNoteInput}
                  onChange={e => setVerifyNoteInput(e.target.value)}
                  placeholder="Contoh: Valid, ganti batch biji kopi baru dan setel ulang grinder"
                  maxLength={140}
                  autoFocus
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary btn-pill" onClick={() => setVerifyTarget(null)} disabled={actionBusy}>
                  Batal
                </button>
                <button type="submit" className="btn btn-primary btn-pill" disabled={actionBusy || !verifyNoteInput.trim()}>
                  <CheckCircle2 size={14} /> {actionBusy ? 'Memproses...' : 'Tandai Terverifikasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 5 (Admin): Void Pemakaian Internal & Kembalikan Stok BOM */}
      {voidTarget && isAdmin && (
        <div className="modal-overlay" onClick={() => !actionBusy && setVoidTarget(null)}>
          <div className={`modal ${craft.modalAnimated}`} onClick={e => e.stopPropagation()} style={{ maxWidth: 430 }}>
            <div className="modal-header">
              <div>
                <div className="modal-title">Batalkan (Void) {voidTarget.id}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {voidTarget.itemLabel} · {voidTarget.employeeName}
                </div>
              </div>
              <button type="button" className="modal-close" onClick={() => setVoidTarget(null)}><X size={15} /></button>
            </div>
            <form onSubmit={submitVoidUsage}>
              <div className="modal-body">
                <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 12, lineHeight: 1.55 }}>
                  Membatalkan catatan ini akan <strong>mengembalikan stok bahan baku BOM ke gudang</strong>, mengembalikan kuota staf jika Staff Meal, mengeluarkan beban HPP dari laporan, dan mencatat hash di Log Audit.
                </p>
                <label className="form-label">Alasan Pembatalan *</label>
                <textarea
                  className="form-control"
                  value={voidReasonInput}
                  onChange={e => setVoidReasonInput(e.target.value)}
                  placeholder="Contoh: Salah pilih menu / input dobel oleh kasir"
                  maxLength={160}
                  autoFocus
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary btn-pill" onClick={() => setVoidTarget(null)} disabled={actionBusy}>
                  Batal
                </button>
                <button type="submit" className="btn btn-danger btn-pill" disabled={actionBusy || !voidReasonInput.trim()}>
                  <Ban size={14} /> {actionBusy ? 'Memproses...' : 'Konfirmasi Void & Kembalikan BOM'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}