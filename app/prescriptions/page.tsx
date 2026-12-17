'use client';

import { useMemo, useState, useEffect } from 'react';
import {
  FileText,
  Plus,
  Search,
  Printer,
  Trash2,
  Edit2,
  Stethoscope,
  Activity,
  Pill,
  CalendarDays,
  CheckCircle2,
  ShieldAlert,
  MessageCircle,
  X,
} from 'lucide-react';
import Shell from '../components/Shell';
import {
  Card,
  StatCard,
  Badge,
  Button,
  EmptyState,
  Modal,
  Field,
  Input,
  SearchInput,
  DateInput,
  Select,
  Textarea,
} from '../components/ui';
import { useDB, newId, today } from '../lib/store';
import { useHospital } from '../lib/hospital';
import { useSettings } from '../lib/settings';
import { useAuth } from '../lib/auth';
import { useFeatures } from '../lib/features';
import { sendDocumentOnWhatsApp } from '../lib/whatsapp';
import { DOCTOR_ROLES } from '../lib/platform';
import { confirmDelete, nextDocNumber } from '../lib/helpers';
import { buildPrescriptionPdf } from '../lib/prescription-pdf';
import { consumeRxPrefill } from '../lib/visit-handoff';
import type { Prescription, PrescriptionItem, PrescriptionVitals } from '../lib/api';

const FREQUENCY_OPTIONS: PrescriptionItem['frequency'][] = [
  'Once daily',
  'Twice daily',
  'Three times daily',
  'Four times daily',
  'Every 8 hours',
  'Every 12 hours',
  'As needed',
  'Weekly',
];

const FOOD_OPTIONS: PrescriptionItem['foodRestriction'][] = [
  'After food',
  'Before food',
  'With food',
  'Empty stomach',
  'With water',
  'None',
];

const ROUTE_OPTIONS: PrescriptionItem['route'][] = [
  'Oral',
  'Topical',
  'Injectable (IM)',
  'Injectable (IV)',
  'Injectable (SC)',
  'Inhalation',
  'Ophthalmic',
  'Otic',
  'Sublingual',
];

const DOSAGE_UNITS: PrescriptionItem['dosageUnit'][] = [
  'tablet',
  'capsule',
  'mg',
  'ml',
  'drop',
  'mg/kg',
  'ml/kg',
  'IU',
  'spray',
];

const DURATION_UNITS: PrescriptionItem['durationUnit'][] = ['days', 'weeks', 'months', 'ongoing'];

const IGNORED_CLINICAL_TEXT = new Set(['', 'none', 'none known', 'no', 'n/a', 'na', 'nil', '-', '—']);
function meaningfulAlertText(value?: string): string {
  const s = (value || '').trim();
  return s && !IGNORED_CLINICAL_TEXT.has(s.toLowerCase()) ? s : '';
}

function emptyItem(): PrescriptionItem {
  return {
    medicineName: '',
    medicineId: '',
    dosage: '1 tablet',
    dosageValue: 1,
    dosageUnit: 'tablet',
    frequency: 'Twice daily',
    duration: '5 days',
    durationValue: 5,
    durationUnit: 'days',
    route: 'Oral',
    instructions: '',
    foodRestriction: 'After food',
    foodRestrictionNotes: '',
    alternatives: [],
    quantity: 10,
    refillsRemaining: 0,
    stockItemId: '',
  };
}

function emptyVitals(): PrescriptionVitals {
  return {
    bpSys: '',
    bpDia: '',
    pulse: '',
    tempC: '',
    spo2: '',
    respRate: '',
    weightKg: '',
    heightCm: '',
  };
}

export default function PrescriptionsPage() {
  const { db, create, update, remove } = useDB();
  const { hospital, isHuman, branchNames } = useHospital();
  const { settings } = useSettings();
  const { user } = useAuth();
  const { features } = useFeatures();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Prescription | null>(null);
  const [toast, setToast] = useState('');
  const [sendingWaId, setSendingWaId] = useState('');
  const [waError, setWaError] = useState('');

  // Form fields
  const [petId, setPetId] = useState('');
  const [medRecordId, setMedRecordId] = useState('');
  const [vet, setVet] = useState('');
  const [branch, setBranch] = useState('');
  const [date, setDate] = useState(today());
  const [status, setStatus] = useState<Prescription['status']>('Active');
  const [vitals, setVitals] = useState<PrescriptionVitals>(emptyVitals);
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [examination, setExamination] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [items, setItems] = useState<PrescriptionItem[]>([emptyItem()]);
  const [labOrdersText, setLabOrdersText] = useState('');
  const [advice, setAdvice] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [notes, setNotes] = useState('');
  const [editingAllergy, setEditingAllergy] = useState(false);
  const [allergyDraft, setAllergyDraft] = useState('');

  const doctors = useMemo(() => {
    if (!db) return [];
    const list = db.staff.filter((s) => (DOCTOR_ROLES as readonly string[]).includes(s.role) && s.status === 'Active');
    return list.length > 0 ? list : db.staff;
  }, [db]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const sortedPatients = useMemo(() => {
    if (!db) return [];
    return [...db.pets].sort((a, b) => a.name.localeCompare(b.name));
  }, [db]);

  const selectedModalPet = useMemo(() => {
    if (!db || !petId) return null;
    return db.pets.find((p) => p.id === petId) || null;
  }, [db, petId]);

  const modalAllergyText = meaningfulAlertText(selectedModalPet?.allergies);
  const modalChronicText = isHuman ? meaningfulAlertText(selectedModalPet?.chronicDiseases) : '';
  const allergyDrugMatches = useMemo(() => {
    if (!modalAllergyText) return [] as string[];
    const tokens = modalAllergyText
      .toLowerCase()
      .split(/[,;/\s]+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 3);
    if (tokens.length === 0) return [];
    const matched = new Set<string>();
    for (const it of items) {
      const med = (it.medicineName || '').toLowerCase();
      if (!med) continue;
      if (tokens.some((tok) => med.includes(tok) || tok.includes(med))) {
        matched.add(it.medicineName.trim());
      }
    }
    return Array.from(matched);
  }, [modalAllergyText, items]);

  const filtered = useMemo(() => {
    if (!db) return [];
    const q = query.trim().toLowerCase();
    return [...db.prescriptions]
      .filter((rx) => {
        if (statusFilter !== 'All' && rx.status !== statusFilter) return false;
        if (!q) return true;
        const pet = db.pets.find((p) => p.id === rx.petId);
        const owner = db.owners.find((o) => o.id === rx.ownerId);
        return (
          (rx.prescriptionNumber || '').toLowerCase().includes(q) ||
          (rx.diagnosis || '').toLowerCase().includes(q) ||
          (rx.vet || '').toLowerCase().includes(q) ||
          (pet?.name || '').toLowerCase().includes(q) ||
          (owner?.name || '').toLowerCase().includes(q) ||
          (rx.items || []).some((it) => it.medicineName.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [db, query, statusFilter]);

  const bmiInfo = useMemo(() => {
    const w = parseFloat(vitals.weightKg || '');
    const h = parseFloat(vitals.heightCm || '');
    if (!w || !h || h <= 0) return null;
    const bmi = w / ((h / 100) * (h / 100));
    const category =
      bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Normal' : bmi < 30 ? 'Overweight' : 'Obese';
    return { value: bmi.toFixed(1), category };
  }, [vitals.weightKg, vitals.heightCm]);

  useEffect(() => {
    if (!db) return;
    const prefill = consumeRxPrefill();
    if (!prefill) return;
    const pt = db.pets.find((p) => p.id === prefill.petId);
    setEditing(null);
    setPetId(prefill.petId || sortedPatients[0]?.id || '');
    setMedRecordId(prefill.medRecordId || '');
    setVet(
      prefill.vet ||
        doctors.find((d) => d.name === user?.name)?.name ||
        doctors[0]?.name ||
        user?.name ||
        '',
    );
    setBranch(user?.branch || branchNames[0] || '');
    setDate(prefill.date || today());
    setStatus('Active');
    setVitals({
      ...emptyVitals(),
      weightKg: pt?.weightKg ? String(pt.weightKg) : '',
      heightCm: pt?.heightCm ? String(pt.heightCm) : '',
      ...(prefill.vitals || {}),
    });
    setChiefComplaint(prefill.chiefComplaint || '');
    setExamination(prefill.examination || '');
    setDiagnosis(prefill.diagnosis || '');
    setItems([emptyItem()]);
    setLabOrdersText('');
    setAdvice(prefill.advice || '');
    setFollowUpDate('');
    setNotes('');
    setModalOpen(true);
  }, [db, sortedPatients, doctors, user, branchNames]);

  const openNew = () => {
    setEditing(null);
    setMedRecordId('');
    setPetId(sortedPatients[0]?.id || '');
    setVet(
      doctors.find((d) => d.name === user?.name)?.name ||
        doctors[0]?.name ||
        user?.name ||
        '',
    );
    setBranch(user?.branch || branchNames[0] || '');
    setDate(today());
    setStatus('Active');
    setVitals(emptyVitals());
    setChiefComplaint('');
    setExamination('');
    setDiagnosis('');
    setItems([emptyItem()]);
    setLabOrdersText('');
    setAdvice('');
    setFollowUpDate('');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (rx: Prescription) => {
    setEditing(rx);
    setMedRecordId(rx.medRecordId || '');
    setPetId(rx.petId);
    setVet(rx.vet);
    setBranch(rx.branch || user?.branch || branchNames[0] || '');
    setDate(rx.date || today());
    setStatus(rx.status || 'Active');
    setVitals({ ...emptyVitals(), ...(rx.vitals || {}) });
    setChiefComplaint(rx.chiefComplaint || '');
    setExamination(rx.examination || '');
    setDiagnosis(rx.diagnosis || '');
    setItems(rx.items && rx.items.length > 0 ? rx.items.map((it) => ({ ...it })) : [emptyItem()]);
    setLabOrdersText(
      (Array.isArray(rx.labOrders) ? rx.labOrders : rx.labOrders ? [String(rx.labOrders)] : []).join(', '),
    );
    setAdvice(rx.advice || '');
    setFollowUpDate(rx.followUpDate || '');
    setNotes(rx.notes || '');
    setModalOpen(true);
  };

  const handlePatientSelect = (pid: string) => {
    setPetId(pid);
    const pt = db?.pets.find((p) => p.id === pid);
    if (pt) {
      setVitals((prev) => ({
        ...prev,
        weightKg: prev.weightKg || (pt.weightKg ? String(pt.weightKg) : ''),
        heightCm: prev.heightCm || (pt.heightCm ? String(pt.heightCm) : ''),
      }));
    }
  };

  const updateItem = (idx: number, patch: Partial<PrescriptionItem>) => {
    setItems((prev) => {
      const next = [...prev];
      const merged = { ...next[idx], ...patch };
      merged.dosage = `${merged.dosageValue || 1} ${merged.dosageUnit}`;
      merged.duration = `${merged.durationValue || 1} ${merged.durationUnit}`;
      next[idx] = merged;
      return next;
    });
  };

  const handleStockPick = (idx: number, stockId: string) => {
    const stockItem = db?.medStock.find((m) => m.id === stockId);
    if (!stockItem) return;
    updateItem(idx, {
      stockItemId: stockItem.id,
      medicineId: stockItem.id,
      medicineName: `${stockItem.name}${stockItem.strength ? ` (${stockItem.strength})` : ''}`,
    });
  };

  const handleSave = async () => {
    if (!db) return;
    if (!petId) {
      setToast(`Please select a ${isHuman ? 'patient' : 'pet'}.`);
      return;
    }
    const cleanItems = items.filter((it) => it.medicineName.trim());
    if (cleanItems.length === 0 && !diagnosis.trim()) {
      setToast('Add a diagnosis or at least one medicine to save.');
      return;
    }

    const pt = db.pets.find((p) => p.id === petId);
    const payload = {
      prescriptionNumber:
        editing?.prescriptionNumber ||
        nextDocNumber('RX', db.prescriptions.map((p) => p.prescriptionNumber)),
      petId,
      ownerId: pt?.ownerId || '',
      medRecordId: editing?.medRecordId || medRecordId || '',
      vet: vet || user?.name || 'Attending Doctor',
      branch,
      date,
      status,
      vitals,
      chiefComplaint,
      examination,
      diagnosis,
      items: cleanItems,
      labOrders: labOrdersText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      advice,
      followUpDate,
      notes,
      isRepeat: editing?.isRepeat ?? false,
      repeatCount: editing?.repeatCount ?? 0,
      maxRepeats: editing?.maxRepeats ?? 3,
      parentPrescriptionId: editing?.parentPrescriptionId ?? '',
      expiresAt: followUpDate || '',
      verified: true,
      dispensed: editing?.dispensed ?? false,
      dispensedDate: editing?.dispensedDate ?? '',
      dispensedBy: editing?.dispensedBy ?? '',
    };

    if (editing) {
      await update('prescriptions', editing.id, payload);
      setToast(`Updated ${payload.prescriptionNumber}`);
    } else {
      await create('prescriptions', { id: newId('rx'), ...payload } as Prescription);
      setToast(`Saved ${payload.prescriptionNumber}`);
    }
    setModalOpen(false);
  };

  const handlePrintPdf = (rx: Prescription) => {
    if (!db) return;
    const pet = db.pets.find((p) => p.id === rx.petId);
    const owner = db.owners.find((o) => o.id === rx.ownerId);
    const doc = buildPrescriptionPdf({
      prescription: rx,
      pet,
      owner,
      hospital,
      settings,
    });
    doc.save(`${rx.prescriptionNumber || 'Rx'}-${pet?.name || 'patient'}.pdf`);
    setToast('Downloaded E-Prescription PDF.');
  };

  const handleSendWhatsApp = async (rx: Prescription) => {
    if (!db) return;
    setSendingWaId(rx.id);
    setWaError('');
    try {
      const pet = db.pets.find((p) => p.id === rx.petId);
      const owner = db.owners.find((o) => o.id === rx.ownerId);
      const doc = buildPrescriptionPdf({
        prescription: rx,
        pet,
        owner,
        hospital,
        settings,
      });
      const pdfData = doc.output('datauristring');
      const res = await sendDocumentOnWhatsApp('prescriptions', rx.id, pdfData);
      setToast(`Sent ${rx.prescriptionNumber || 'Prescription'} PDF on WhatsApp (${res.to || owner?.phone || 'patient'}).`);
    } catch (err) {
      setWaError((err as Error).message || 'Could not send prescription on WhatsApp.');
    } finally {
      setSendingWaId('');
    }
  };

  const handleDelete = async (rx: Prescription) => {
    const ok = await confirmDelete(`prescription ${rx.prescriptionNumber || ''}`);
    if (!ok) return;
    await remove('prescriptions', rx.id);
    setToast('Prescription deleted.');
  };

  if (!db) {
    return (
      <Shell module="prescriptions" title={isHuman ? 'OPD & E-Prescriptions' : 'OPD & Prescriptions'}>
        <div className="text-sm text-ink/50">Loading clinical records…</div>
      </Shell>
    );
  }

  const activeCount = db.prescriptions.filter((p) => p.status === 'Active').length;
  const dispensedCount = db.prescriptions.filter((p) => p.dispensed).length;
  const todaysCount = db.prescriptions.filter((p) => p.date === today()).length;

  return (
    <Shell
      module="prescriptions"
      title={isHuman ? 'OPD & E-Prescriptions' : 'OPD & Prescriptions'}
      subtitle={
        isHuman
          ? 'Record patient vitals, OPD clinical exam, diagnosis, and printable e-prescriptions'
          : 'Clinical consultation notes, vitals, and veterinary prescriptions'
      }
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard icon={FileText} label="Total Prescriptions" value={db.prescriptions.length} tone="plum" />
        <StatCard icon={CalendarDays} label="Today's OPD" value={todaysCount} tone="sky" />
        <StatCard icon={Activity} label="Active Rx" value={activeCount} tone="amber" />
        <StatCard icon={Pill} label="Dispensed" value={dispensedCount} tone="coral" />
      </div>

      <Card className="p-4 mb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
            <SearchInput
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Rx no, patient, diagnosis, medicine, doctor..."
              className="max-w-sm flex-1"
            />
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-36"
            >
              <option value="All">All</option>
              <option value="Active">Active</option>
              <option value="Completed">Completed</option>
              <option value="Pending">Pending</option>
              <option value="Cancelled">Cancelled</option>
            </Select>
          </div>
          <Button icon={Plus} onClick={openNew}>
            New {isHuman ? 'OPD Consultation' : 'Prescription'}
          </Button>
        </div>
      </Card>

      {waError && (
        <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-coral/25 bg-coral/10 px-4 py-2.5 text-xs font-medium text-coral">
          <span>{waError}</span>
          <button type="button" onClick={() => setWaError('')} className="text-coral/70 hover:text-coral">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {filtered.length === 0 ? (
        <Card className="p-8">
          <EmptyState
            icon={Stethoscope}
            title="No consultations or prescriptions yet"
            hint="Create a new consultation to record vitals, diagnosis, and printable Rx."
            action={
              <Button icon={Plus} onClick={openNew}>
                Create Prescription
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((rx) => {
            const pet = db.pets.find((p) => p.id === rx.petId);
            const owner = db.owners.find((o) => o.id === rx.ownerId);
            return (
              <Card key={rx.id} hover className="p-4 flex flex-col justify-between gap-3">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-plum bg-lilac px-2 py-0.5 rounded-md">
                          {rx.prescriptionNumber || 'RX'}
                        </span>
                        <span className="text-xs text-ink/50">{rx.date}</span>
                        <Badge status={rx.status} />
                      </div>
                      <h3 className="font-semibold text-ink text-sm mt-1.5">
                        {pet?.name || 'Unknown Patient'}
                        {!isHuman && owner?.name ? (
                          <span className="text-xs text-ink/50 font-normal"> • Owner: {owner.name}</span>
                        ) : null}
                      </h3>
                      <p className="text-xs text-ink/60">Doctor: {rx.vet || '—'}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {features.whatsapp && (
                        <button
                          onClick={() => handleSendWhatsApp(rx)}
                          disabled={sendingWaId === rx.id}
                          title="Send Rx PDF on WhatsApp"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold disabled:opacity-50"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          {sendingWaId === rx.id ? 'Sending…' : 'WhatsApp'}
                        </button>
                      )}
                      <button
                        onClick={() => handlePrintPdf(rx)}
                        title="Download Printable Rx PDF"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-lilac/70 hover:bg-lilac text-plum text-xs font-semibold"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Rx PDF
                      </button>
                    </div>
                  </div>

                  {rx.vitals && (rx.vitals.bpSys || rx.vitals.tempC || rx.vitals.spo2 || rx.vitals.pulse) && (
                    <div className="flex flex-wrap gap-1.5 text-[11px] bg-sky-50/70 text-sky-900 px-2.5 py-1.5 rounded-lg">
                      {rx.vitals.bpSys && rx.vitals.bpDia && <span>BP: {rx.vitals.bpSys}/{rx.vitals.bpDia}</span>}
                      {rx.vitals.pulse && <span>• Pulse: {rx.vitals.pulse}</span>}
                      {rx.vitals.tempC && <span>• Temp: {rx.vitals.tempC}°C</span>}
                      {rx.vitals.spo2 && <span>• SpO2: {rx.vitals.spo2}%</span>}
                    </div>
                  )}

                  {meaningfulAlertText(pet?.allergies) && (
                    <div className="flex items-center gap-1.5 text-[11px] font-medium bg-rose-50 text-rose-800 border border-rose-200 px-2.5 py-1.5 rounded-lg">
                      <ShieldAlert className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span className="truncate">Allergies: {meaningfulAlertText(pet?.allergies)}</span>
                    </div>
                  )}

                  {rx.diagnosis && (
                    <div className="text-xs text-ink/80">
                      <span className="font-semibold text-ink">Diagnosis:</span> {rx.diagnosis}
                    </div>
                  )}

                  <div className="space-y-1">
                    {(rx.items || []).slice(0, 4).map((it, i) => (
                      <div key={i} className="flex items-center justify-between text-xs bg-canvas/70 px-2.5 py-1.5 rounded-lg">
                        <span className="font-medium text-ink">{it.medicineName}</span>
                        <span className="text-ink/60">
                          {it.dosage} • {it.frequency} • {it.duration}
                        </span>
                      </div>
                    ))}
                    {(rx.items || []).length > 4 && (
                      <div className="text-[11px] text-ink/50">+ {rx.items.length - 4} more medicine(s)</div>
                    )}
                  </div>
                </div>

                <div className="pt-2.5 border-t border-line flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    {!rx.dispensed ? (
                      <button
                        onClick={() =>
                          update('prescriptions', rx.id, {
                            dispensed: true,
                            dispensedDate: today(),
                            dispensedBy: user?.name || 'Pharmacy',
                          })
                        }
                        className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-medium"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Mark Dispensed
                      </button>
                    ) : (
                      <span className="text-emerald-700 font-medium inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Dispensed {rx.dispensedDate}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEdit(rx)}
                      className="p-1.5 rounded-lg hover:bg-lilac text-ink/60 hover:text-plum"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(rx)}
                      className="p-1.5 rounded-lg hover:bg-rose-50 text-ink/60 hover:text-rose-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Consultation & E-Prescription Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.prescriptionNumber}` : isHuman ? 'New OPD Consultation & Rx' : 'New Prescription'}
        wide
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <Field label={isHuman ? 'Patient *' : 'Pet Patient *'} className="md:col-span-2">
              <select
                value={petId}
                onChange={(e) => handlePatientSelect(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-line text-sm bg-white"
              >
                <option value="">Select {isHuman ? 'patient' : 'pet'}...</option>
                {sortedPatients.map((p) => {
                  const o = db.owners.find((x) => x.id === p.ownerId);
                  return (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {!isHuman && o ? ` (${o.name})` : ''}
                      {isHuman && p.patientUid ? ` [${p.patientUid}]` : ''}
                    </option>
                  );
                })}
              </select>
            </Field>

            <Field label={isHuman ? 'Consulting Doctor' : 'Veterinarian'}>
              <select
                value={vet}
                onChange={(e) => setVet(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-line text-sm bg-white"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Date">
              <DateInput value={date} onChange={(e) => setDate(e.target.value)} allowPast />
            </Field>
          </div>

          {selectedModalPet && (
            <div className={`rounded-xl border px-4 py-3 space-y-1.5 ${
              modalAllergyText || modalChronicText ? 'border-rose-300 bg-rose-50 text-rose-950' : 'border-line bg-canvas/60 text-ink'
            }`}>
              <div className="flex items-center justify-between gap-2">
                <div className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wide ${
                  modalAllergyText || modalChronicText ? 'text-rose-700' : 'text-ink/70'
                }`}>
                  <ShieldAlert className={`w-4 h-4 shrink-0 ${modalAllergyText || modalChronicText ? 'text-rose-600' : 'text-ink/45'}`} />
                  {modalAllergyText || modalChronicText
                    ? `Doctor Clinical Safety Alert — ${selectedModalPet.name}`
                    : `Allergy Status — ${selectedModalPet.name}`}
                </div>
                {!editingAllergy && (
                  <button
                    type="button"
                    onClick={() => {
                      setAllergyDraft(selectedModalPet.allergies || '');
                      setEditingAllergy(true);
                    }}
                    className="text-[11px] font-semibold text-plum hover:underline"
                  >
                    {modalAllergyText ? 'Edit Allergies' : '+ Add Allergy'}
                  </button>
                )}
              </div>

              {editingAllergy ? (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Input
                    value={allergyDraft}
                    onChange={(e) => setAllergyDraft(e.target.value)}
                    placeholder="e.g. Penicillin, Sulfa drugs, Chicken protein"
                    className="flex-1 min-w-[200px] h-8 text-xs bg-white"
                  />
                  <Button
                    size="sm"
                    onClick={async () => {
                      await update('pets', selectedModalPet.id, { allergies: allergyDraft.trim() });
                      setEditingAllergy(false);
                      setToast(`Updated allergies for ${selectedModalPet.name}.`);
                    }}
                  >
                    Save
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditingAllergy(false)}>
                    Cancel
                  </Button>
                </div>
              ) : (
                <>
                  {modalAllergyText ? (
                    <div className="text-xs font-semibold">
                      Recorded Allergies: <span className="text-rose-800">{modalAllergyText}</span>
                    </div>
                  ) : (
                    <div className="text-xs text-ink/55">No allergies recorded. Click &ldquo;+ Add Allergy&rdquo; to flag drug or food allergies.</div>
                  )}
                  {modalChronicText && (
                    <div className="text-xs">
                      Chronic Conditions: <span className="font-medium">{modalChronicText}</span>
                    </div>
                  )}
                  {allergyDrugMatches.length > 0 && (
                    <div className="text-xs font-bold text-rose-800 bg-rose-100 border border-rose-300 rounded-lg px-2.5 py-1.5 mt-1">
                      Warning: Prescribed item ({allergyDrugMatches.join(', ')}) matches recorded allergy notes!
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Vitals */}
          <div className="p-3.5 rounded-xl bg-sky-50/50 border border-sky-200/70 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-sky-900 uppercase tracking-wider">
                OPD Vitals & Anthropometry
              </span>
              {bmiInfo && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white border border-sky-200 text-sky-800">
                  BMI: {bmiInfo.value} ({bmiInfo.category})
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
              <div>
                <label className="text-[10px] text-ink/60 font-medium">BP Sys</label>
                <Input
                  value={vitals.bpSys || ''}
                  onChange={(e) => setVitals({ ...vitals, bpSys: e.target.value })}
                  placeholder="120"
                />
              </div>
              <div>
                <label className="text-[10px] text-ink/60 font-medium">BP Dia</label>
                <Input
                  value={vitals.bpDia || ''}
                  onChange={(e) => setVitals({ ...vitals, bpDia: e.target.value })}
                  placeholder="80"
                />
              </div>
              <div>
                <label className="text-[10px] text-ink/60 font-medium">Pulse (bpm)</label>
                <Input
                  value={vitals.pulse || ''}
                  onChange={(e) => setVitals({ ...vitals, pulse: e.target.value })}
                  placeholder="72"
                />
              </div>
              <div>
                <label className="text-[10px] text-ink/60 font-medium">Temp (°C)</label>
                <Input
                  value={vitals.tempC || ''}
                  onChange={(e) => setVitals({ ...vitals, tempC: e.target.value })}
                  placeholder="37.0"
                />
              </div>
              <div>
                <label className="text-[10px] text-ink/60 font-medium">SpO2 (%)</label>
                <Input
                  value={vitals.spo2 || ''}
                  onChange={(e) => setVitals({ ...vitals, spo2: e.target.value })}
                  placeholder="98"
                />
              </div>
              <div>
                <label className="text-[10px] text-ink/60 font-medium">Resp Rate</label>
                <Input
                  value={vitals.respRate || ''}
                  onChange={(e) => setVitals({ ...vitals, respRate: e.target.value })}
                  placeholder="16"
                />
              </div>
              <div>
                <label className="text-[10px] text-ink/60 font-medium">Weight (kg)</label>
                <Input
                  value={vitals.weightKg || ''}
                  onChange={(e) => setVitals({ ...vitals, weightKg: e.target.value })}
                  placeholder="65"
                />
              </div>
              <div>
                <label className="text-[10px] text-ink/60 font-medium">Height (cm)</label>
                <Input
                  value={vitals.heightCm || ''}
                  onChange={(e) => setVitals({ ...vitals, heightCm: e.target.value })}
                  placeholder="170"
                />
              </div>
            </div>
          </div>

          {/* Clinical Notes */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Field label="Chief Complaint">
              <Textarea
                rows={2}
                value={chiefComplaint}
                onChange={(e) => setChiefComplaint(e.target.value)}
                placeholder="Fever, cough since 2 days..."
              />
            </Field>
            <Field label="Physical Examination">
              <Textarea
                rows={2}
                value={examination}
                onChange={(e) => setExamination(e.target.value)}
                placeholder="Chest clear, throat congested..."
              />
            </Field>
            <Field label="Provisional / Final Diagnosis">
              <Textarea
                rows={2}
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="Acute viral pharyngitis..."
              />
            </Field>
          </div>

          {/* Medicines */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold text-ink uppercase tracking-wider">Rx — Medications</h4>
              <Button
                size="sm"
                variant="outline"
                icon={Plus}
                onClick={() => setItems((prev) => [...prev, emptyItem()])}
              >
                Add Medicine
              </Button>
            </div>

            {items.map((it, idx) => (
              <div key={idx} className="p-3 rounded-xl border border-line bg-canvas/50 space-y-2">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end">
                  <div className="md:col-span-4">
                    <label className="block text-[10px] text-ink/60 mb-1">Medicine Name</label>
                    <input
                      value={it.medicineName}
                      onChange={(e) => updateItem(idx, { medicineName: e.target.value })}
                      placeholder="Tab. Paracetamol 650mg"
                      className="w-full h-9 px-2.5 rounded-lg border border-line text-xs bg-white"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-[10px] text-ink/60 mb-1">Or Pick from Pharmacy Stock</label>
                    <select
                      value={it.stockItemId}
                      onChange={(e) => handleStockPick(idx, e.target.value)}
                      className="w-full h-9 px-2 rounded-lg border border-line text-xs bg-white"
                    >
                      <option value="">— Select stock item —</option>
                      {db.medStock.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} (Stock: {m.stock})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[10px] text-ink/60 mb-1">Dose Qty / Unit</label>
                    <div className="flex gap-1">
                      <input
                        type="number"
                        min={0.25}
                        step={0.25}
                        value={it.dosageValue}
                        onChange={(e) => updateItem(idx, { dosageValue: Number(e.target.value) || 1 })}
                        className="w-14 h-9 px-2 rounded-lg border border-line text-xs bg-white"
                      />
                      <select
                        value={it.dosageUnit}
                        onChange={(e) =>
                          updateItem(idx, { dosageUnit: e.target.value as PrescriptionItem['dosageUnit'] })
                        }
                        className="flex-1 h-9 px-1.5 rounded-lg border border-line text-xs bg-white"
                      >
                        {DOSAGE_UNITS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[10px] text-ink/60 mb-1">Frequency</label>
                    <select
                      value={it.frequency}
                      onChange={(e) =>
                        updateItem(idx, { frequency: e.target.value as PrescriptionItem['frequency'] })
                      }
                      className="w-full h-9 px-2 rounded-lg border border-line text-xs bg-white"
                    >
                      {FREQUENCY_OPTIONS.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-1 flex justify-end">
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="h-9 px-2 rounded-lg text-rose-600 hover:bg-rose-50"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[10px] text-ink/60 mb-1">Food Timing</label>
                    <select
                      value={it.foodRestriction}
                      onChange={(e) =>
                        updateItem(idx, {
                          foodRestriction: e.target.value as PrescriptionItem['foodRestriction'],
                        })
                      }
                      className="w-full h-8 px-2 rounded-lg border border-line text-xs bg-white"
                    >
                      {FOOD_OPTIONS.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-ink/60 mb-1">Route</label>
                    <select
                      value={it.route}
                      onChange={(e) => updateItem(idx, { route: e.target.value as PrescriptionItem['route'] })}
                      className="w-full h-8 px-2 rounded-lg border border-line text-xs bg-white"
                    >
                      {ROUTE_OPTIONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-ink/60 mb-1">Duration</label>
                    <div className="flex gap-1">
                      <input
                        type="number"
                        min={1}
                        value={it.durationValue}
                        onChange={(e) => updateItem(idx, { durationValue: Number(e.target.value) || 1 })}
                        className="w-16 h-8 px-2 rounded-lg border border-line text-xs bg-white"
                      />
                      <select
                        value={it.durationUnit}
                        onChange={(e) =>
                          updateItem(idx, { durationUnit: e.target.value as PrescriptionItem['durationUnit'] })
                        }
                        className="flex-1 h-8 px-1.5 rounded-lg border border-line text-xs bg-white"
                      >
                        {DURATION_UNITS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] text-ink/60 mb-1">Instructions</label>
                    <input
                      value={it.instructions}
                      onChange={(e) => updateItem(idx, { instructions: e.target.value })}
                      placeholder="SOS for fever > 100°F"
                      className="w-full h-8 px-2 rounded-lg border border-line text-xs bg-white"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Field label="Lab Orders / Investigations (comma separated)">
              <Input
                value={labOrdersText}
                onChange={(e) => setLabOrdersText(e.target.value)}
                placeholder="CBC, CRP, Thyroid Profile"
              />
            </Field>
            <Field label="Follow-up Date">
              <DateInput value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} />
            </Field>
            <Field label="Status">
              <Select
                value={status}
                onChange={(e) => setStatus(e.target.value as Prescription['status'])}
              >
                <option value="Active">Active</option>
                <option value="Completed">Completed</option>
                <option value="Pending">Pending</option>
                <option value="Cancelled">Cancelled</option>
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Patient Advice / Dietary Guidelines">
              <Textarea
                rows={2}
                value={advice}
                onChange={(e) => setAdvice(e.target.value)}
                placeholder="Hydrate well, rest for 3 days, avoid cold beverages..."
              />
            </Field>
            <Field label="Additional Notes">
              <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Internal clinical notes..." />
            </Field>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-line">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave}>
              {editing ? 'Update Prescription' : 'Save Consultation & Rx'}
            </Button>
          </div>
        </div>
      </Modal>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-ink text-white text-xs font-medium shadow-lg">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast('')} className="text-white/70 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </Shell>
  );
}
