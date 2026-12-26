'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus, Edit2, Trash2, Stethoscope, Activity, FilePlus2, Receipt,
  ChevronDown, ChevronUp, ClipboardList, Pill,
} from 'lucide-react';
import {
  Card, Badge, Button, EmptyState, Modal, Field, Input, Select,
  DateInput, NumberInput, Textarea,
} from './ui';
import { ImagingGalleryGrid, ImagingUploader, type ScanItem } from './imaging-gallery';
import { newId, today, useDB, type DB, type MedRecord, type Owner, type Pet } from '../lib/store';
import { useAuth } from '../lib/auth';
import { useHospital, isPageAllowed } from '../lib/hospital';
import { useFeatures } from '../lib/features';
import { canAccessModule, DOCTOR_ROLES } from '../lib/platform';
import { confirmDelete } from '../lib/helpers';
import { setBillingPrefill, setRxPrefill } from '../lib/visit-handoff';

const VISIT_TYPES: MedRecord['type'][] = [
  'Consultation',
  'Imaging',
  'Lab',
  'Surgery',
  'Vaccination',
  'Prescription',
];

type VisitDraft = {
  type: MedRecord['type'];
  date: string;
  vet: string;
  title: string;
  chiefComplaint: string;
  medicalHistory: string;
  physicalExamination: string;
  findings: string;
  diagnosis: string;
  treatmentPlan: string;
  treatment: string;
  weightKg: string;
  temperatureC: string;
  heartRate: string;
  respiratoryRate: string;
  bloodPressureSys: string;
  bloodPressureDia: string;
  oxygenLevel: string;
  soapSubjective: string;
  soapObjective: string;
  soapAssessment: string;
  soapPlan: string;
  attachments: ScanItem[];
};

function blankVisitDraft(pet: Pet, defaultVet: string): VisitDraft {
  return {
    type: 'Consultation',
    date: today(),
    vet: defaultVet,
    title: '',
    chiefComplaint: '',
    medicalHistory: '',
    physicalExamination: '',
    findings: '',
    diagnosis: '',
    treatmentPlan: '',
    treatment: '',
    weightKg: pet.weightKg ? String(pet.weightKg) : '',
    temperatureC: '',
    heartRate: '',
    respiratoryRate: '',
    bloodPressureSys: '',
    bloodPressureDia: '',
    oxygenLevel: '',
    soapSubjective: '',
    soapObjective: '',
    soapAssessment: '',
    soapPlan: '',
    attachments: [],
  };
}

function draftFromRecord(mr: MedRecord): VisitDraft {
  const v = mr.vitalSigns || ({} as MedRecord['vitalSigns']);
  const soap = mr.soapNotes || ({} as MedRecord['soapNotes']);
  return {
    type: mr.type || 'Consultation',
    date: mr.date || today(),
    vet: mr.vet || '',
    title: mr.title || '',
    chiefComplaint: mr.chiefComplaint || '',
    medicalHistory: mr.medicalHistory || '',
    physicalExamination: mr.physicalExamination || '',
    findings: mr.findings || '',
    diagnosis: mr.diagnosis || '',
    treatmentPlan: mr.treatmentPlan || '',
    treatment: mr.treatment || '',
    weightKg: v?.weightKg ? String(v.weightKg) : '',
    temperatureC: v?.temperatureC ? String(v.temperatureC) : '',
    heartRate: v?.heartRate ? String(v.heartRate) : '',
    respiratoryRate: v?.respiratoryRate ? String(v.respiratoryRate) : '',
    bloodPressureSys: v?.bloodPressureSys ? String(v.bloodPressureSys) : '',
    bloodPressureDia: v?.bloodPressureDia ? String(v.bloodPressureDia) : '',
    oxygenLevel: v?.oxygenLevel ? String(v.oxygenLevel) : '',
    soapSubjective: soap?.subjective || '',
    soapObjective: soap?.objective || '',
    soapAssessment: soap?.assessment || '',
    soapPlan: soap?.plan || '',
    attachments: (mr.attachments || []).map((a) => ({
      id: a.id,
      name: a.name,
      url: a.url,
      type: a.type,
      date: a.date,
    })),
  };
}

export default function VisitFileTab({
  pet,
  owner,
  db,
  modalOpen,
  onModalOpenChange,
}: {
  pet: Pet;
  owner?: Owner;
  db: DB;
  modalOpen: boolean;
  onModalOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const { create, update, remove } = useDB();
  const { user } = useAuth();
  const { hospital, isHuman } = useHospital();
  const { features } = useFeatures();

  const [editing, setEditing] = useState<MedRecord | null>(null);
  const [showSoap, setShowSoap] = useState(false);
  const [busy, setBusy] = useState(false);

  const doctors = useMemo(() => {
    const list = db.staff.filter((s) => (DOCTOR_ROLES as readonly string[]).includes(s.role) && s.status === 'Active');
    return list.length > 0 ? list : db.staff;
  }, [db.staff]);

  const defaultVet =
    doctors.find((d) => d.name === user?.name)?.name ||
    doctors[0]?.name ||
    user?.name ||
    'Attending Doctor';

  const [draft, setDraft] = useState<VisitDraft>(() => blankVisitDraft(pet, defaultVet));

  const visits = useMemo(
    () =>
      [...db.medRecords]
        .filter((m) => m.petId === pet.id)
        .sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    [db.medRecords, pet.id],
  );

  const canWriteRx = Boolean(
    user && canAccessModule(user.role, 'prescriptions', user.pagePermissions) && isPageAllowed(hospital, 'prescriptions'),
  );
  const canBill = Boolean(
    user && canAccessModule(user.role, 'billing', user.pagePermissions) && isPageAllowed(hospital, 'billing'),
  );

  const set = <K extends keyof VisitDraft>(k: K, v: VisitDraft[K]) =>
    setDraft((prev) => ({ ...prev, [k]: v }));

  const openNew = () => {
    setEditing(null);
    setDraft(blankVisitDraft(pet, defaultVet));
    setShowSoap(false);
    onModalOpenChange(true);
  };

  const openEdit = (mr: MedRecord) => {
    setEditing(mr);
    setDraft(draftFromRecord(mr));
    setShowSoap(Boolean(mr.soapNotes?.subjective || mr.soapNotes?.objective || mr.soapNotes?.assessment || mr.soapNotes?.plan));
    onModalOpenChange(true);
  };

  const buildRecordPayload = (): Omit<MedRecord, 'id'> => ({
    petId: pet.id,
    date: draft.date || today(),
    type: draft.type,
    title:
      draft.title.trim() ||
      draft.diagnosis.trim() ||
      draft.chiefComplaint.trim() ||
      `${draft.type} Visit`,
    vet: draft.vet.trim() || defaultVet,
    findings: draft.findings.trim() || draft.physicalExamination.trim(),
    treatment: draft.treatment.trim() || draft.treatmentPlan.trim(),
    chiefComplaint: draft.chiefComplaint.trim(),
    medicalHistory: draft.medicalHistory.trim(),
    physicalExamination: draft.physicalExamination.trim(),
    vitalSigns: {
      weightKg: parseFloat(draft.weightKg) || 0,
      temperatureC: parseFloat(draft.temperatureC) || 0,
      heartRate: parseFloat(draft.heartRate) || 0,
      respiratoryRate: parseFloat(draft.respiratoryRate) || 0,
      bloodPressureSys: parseFloat(draft.bloodPressureSys) || 0,
      bloodPressureDia: parseFloat(draft.bloodPressureDia) || 0,
      oxygenLevel: parseFloat(draft.oxygenLevel) || 0,
    },
    diagnosis: draft.diagnosis.trim(),
    treatmentPlan: draft.treatmentPlan.trim(),
    soapNotes: {
      subjective: draft.soapSubjective.trim(),
      objective: draft.soapObjective.trim(),
      assessment: draft.soapAssessment.trim(),
      plan: draft.soapPlan.trim(),
    },
    attachments: draft.attachments.map((a) => {
      const isPdf =
        a.type === 'PDF' ||
        a.url.startsWith('data:application/pdf') ||
        a.name.toLowerCase().endsWith('.pdf');
      const attType: 'PDF' | 'Image' | 'Audio' | 'Video' = isPdf ? 'PDF' : 'Image';
      return {
        id: a.id,
        name: a.name,
        type: attType,
        url: a.url,
        date: a.date || today(),
      };
    }),
  });

  const handleSave = async (launchRxAfter = false) => {
    setBusy(true);
    try {
      const payload = buildRecordPayload();
      let recordId = editing?.id || newId('mr');
      if (editing) {
        await update('medRecords', editing.id, payload);
      } else {
        await create('medRecords', { id: recordId, ...payload } as MedRecord);
      }
      onModalOpenChange(false);

      if (launchRxAfter && canWriteRx) {
        setRxPrefill({
          petId: pet.id,
          medRecordId: recordId,
          vet: payload.vet,
          date: payload.date,
          chiefComplaint: payload.chiefComplaint,
          examination: payload.physicalExamination || payload.findings,
          diagnosis: payload.diagnosis,
          advice: payload.treatmentPlan || payload.treatment,
          vitals: {
            weightKg: draft.weightKg,
            tempC: draft.temperatureC,
            pulse: draft.heartRate,
            respRate: draft.respiratoryRate,
            bpSys: draft.bloodPressureSys,
            bpDia: draft.bloodPressureDia,
            spo2: draft.oxygenLevel,
          },
        });
        router.push('/prescriptions');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteVisit = async (mr: MedRecord) => {
    if (!await confirmDelete(`visit "${mr.title || mr.date}"`)) return;
    await remove('medRecords', mr.id);
  };

  const launchRxForVisit = (mr: MedRecord) => {
    const v = mr.vitalSigns;
    setRxPrefill({
      petId: pet.id,
      medRecordId: mr.id,
      vet: mr.vet,
      date: mr.date || today(),
      chiefComplaint: mr.chiefComplaint,
      examination: mr.physicalExamination || mr.findings,
      diagnosis: mr.diagnosis,
      advice: mr.treatmentPlan || mr.treatment,
      vitals: {
        weightKg: v?.weightKg ? String(v.weightKg) : '',
        tempC: v?.temperatureC ? String(v.temperatureC) : '',
        pulse: v?.heartRate ? String(v.heartRate) : '',
        respRate: v?.respiratoryRate ? String(v.respiratoryRate) : '',
        bpSys: v?.bloodPressureSys ? String(v.bloodPressureSys) : '',
        bpDia: v?.bloodPressureDia ? String(v.bloodPressureDia) : '',
        spo2: v?.oxygenLevel ? String(v.oxygenLevel) : '',
      },
    });
    router.push('/prescriptions');
  };

  const launchBillingForVisit = (mr?: MedRecord) => {
    setBillingPrefill({
      ownerId: owner?.id || pet.ownerId || '',
      petId: pet.id,
      date: mr?.date || today(),
      note: mr?.title || '',
    });
    router.push('/billing');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-sm font-semibold text-ink flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-plum" />
            Visit &amp; Case File Timeline ({visits.length})
          </div>
          <p className="text-[11px] text-ink/50 mt-0.5">
            Record complaints, vitals, exam, X-rays, and launch prescriptions or billing in one click.
          </p>
        </div>
        <Button size="sm" onClick={openNew}>
          <Plus className="w-3.5 h-3.5" /> Add Visit
        </Button>
      </div>

      {visits.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={Stethoscope}
            title="No visits recorded yet"
            hint="Click Add Visit when the patient arrives to record symptoms, vitals, scans, and clinical notes."
            action={
              <Button size="sm" onClick={openNew}>
                <Plus className="w-3.5 h-3.5" /> Record First Visit
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {visits.map((mr) => {
            const linkedRx = db.prescriptions.filter(
              (rx) => rx.petId === pet.id && (rx.medRecordId === mr.id || (mr.date && rx.date === mr.date)),
            );
            const v = mr.vitalSigns;
            const hasVitals = Boolean(
              v && (v.weightKg || v.temperatureC || v.heartRate || v.respiratoryRate || v.oxygenLevel || v.bloodPressureSys),
            );
            return (
              <Card key={mr.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge status={mr.type || 'Consultation'} />
                      <span className="text-sm font-semibold text-ink">{mr.title || 'Clinical Visit'}</span>
                    </div>
                    <div className="text-[11px] text-ink/50 mt-1">
                      {mr.date || '—'} · {mr.vet || 'Doctor'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {canWriteRx && (
                      <Button size="sm" variant="soft" onClick={() => launchRxForVisit(mr)}>
                        <FilePlus2 className="w-3.5 h-3.5" /> Write Rx
                      </Button>
                    )}
                    {canBill && (
                      <Button size="sm" variant="outline" onClick={() => launchBillingForVisit(mr)}>
                        <Receipt className="w-3.5 h-3.5" /> Bill
                      </Button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(mr)}
                      className="w-8 h-8 rounded-full hover:bg-canvas text-ink/50 hover:text-ink flex items-center justify-center"
                      title="Edit visit"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteVisit(mr)}
                      className="w-8 h-8 rounded-full hover:bg-coral/10 text-ink/45 hover:text-coral flex items-center justify-center"
                      title="Delete visit"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {hasVitals && (
                  <div className="flex flex-wrap gap-2 text-[11px] bg-canvas/85 border border-ink/[0.06] rounded-xl px-3 py-2">
                    <Activity className="w-3.5 h-3.5 text-plum shrink-0 mt-0.5" />
                    {v.weightKg > 0 && <span>Weight: <strong>{v.weightKg} kg</strong></span>}
                    {v.temperatureC > 0 && <span>· Temp: <strong>{v.temperatureC}°C</strong></span>}
                    {v.heartRate > 0 && <span>· Pulse: <strong>{v.heartRate} bpm</strong></span>}
                    {v.respiratoryRate > 0 && <span>· RR: <strong>{v.respiratoryRate}</strong></span>}
                    {v.oxygenLevel > 0 && <span>· SpO2: <strong>{v.oxygenLevel}%</strong></span>}
                    {v.bloodPressureSys > 0 && (
                      <span>· BP: <strong>{v.bloodPressureSys}/{v.bloodPressureDia || '—'}</strong></span>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                  {mr.chiefComplaint && (
                    <div className="rounded-xl bg-canvas/60 p-2.5">
                      <div className="text-[10px] font-semibold text-ink/45 uppercase tracking-wide">Chief Complaint</div>
                      <div className="text-ink/85 mt-0.5 whitespace-pre-wrap">{mr.chiefComplaint}</div>
                    </div>
                  )}
                  {(mr.physicalExamination || mr.findings) && (
                    <div className="rounded-xl bg-canvas/60 p-2.5">
                      <div className="text-[10px] font-semibold text-ink/45 uppercase tracking-wide">Exam / Findings</div>
                      <div className="text-ink/85 mt-0.5 whitespace-pre-wrap">{mr.physicalExamination || mr.findings}</div>
                    </div>
                  )}
                  {mr.diagnosis && (
                    <div className="rounded-xl bg-lilac/40 p-2.5">
                      <div className="text-[10px] font-semibold text-plum uppercase tracking-wide">Diagnosis</div>
                      <div className="text-ink font-medium mt-0.5 whitespace-pre-wrap">{mr.diagnosis}</div>
                    </div>
                  )}
                  {(mr.treatmentPlan || mr.treatment) && (
                    <div className="rounded-xl bg-canvas/60 p-2.5">
                      <div className="text-[10px] font-semibold text-ink/45 uppercase tracking-wide">Treatment &amp; Advice</div>
                      <div className="text-ink/85 mt-0.5 whitespace-pre-wrap">{mr.treatmentPlan || mr.treatment}</div>
                    </div>
                  )}
                </div>

                {linkedRx.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-plum bg-lilac/35 px-3 py-1.5 rounded-xl">
                    <Pill className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-semibold">Linked Rx:</span>
                    {linkedRx.map((rx) => (
                      <span key={rx.id} className="px-2 py-0.5 rounded-full bg-surface border border-plum/20 font-medium">
                        {rx.prescriptionNumber} ({rx.items?.length || 0} meds)
                      </span>
                    ))}
                  </div>
                )}

                {features.xrayImaging && mr.attachments && mr.attachments.length > 0 && (
                  <div className="pt-1">
                    <div className="text-[10.5px] font-semibold text-ink/50 uppercase tracking-wide mb-2">
                      Attached X-Rays, Scans &amp; Files ({mr.attachments.length})
                    </div>
                    <ImagingGalleryGrid
                      items={mr.attachments.map((a) => ({
                        id: a.id,
                        name: a.name,
                        url: a.url,
                        type: a.type,
                        date: a.date,
                      }))}
                    />
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Unified Visit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => onModalOpenChange(false)}
        title={editing ? `Edit Visit · ${pet.name}` : `New Patient Visit · ${pet.name}`}
        wide
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Visit Type">
              <Select value={draft.type} onChange={(e) => set('type', e.target.value as MedRecord['type'])}>
                {VISIT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </Select>
            </Field>
            <Field label="Date">
              <DateInput value={draft.date} onChange={(e) => set('date', e.target.value)} allowPast />
            </Field>
            <Field label={isHuman ? 'Attending Doctor' : 'Attending Veterinarian'}>
              <Select value={draft.vet} onChange={(e) => set('vet', e.target.value)}>
                {doctors.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
              </Select>
            </Field>
          </div>

          <Field label="Visit Title / Summary">
            <Input
              value={draft.title}
              onChange={(e) => set('title', e.target.value)}
              placeholder={isHuman ? 'e.g. Fever & Cough Follow-up' : 'e.g. Limping / Skin Allergy Checkup'}
            />
          </Field>

          {/* Vitals */}
          <div className="rounded-2xl bg-canvas/75 border border-ink/[0.06] p-3.5 space-y-2.5">
            <div className="text-xs font-semibold text-ink flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-plum" /> Vital Signs
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Field label="Weight (kg)">
                <NumberInput step={0.1} min={0} value={draft.weightKg} onChange={(e) => set('weightKg', e.target.value)} placeholder="12.5" />
              </Field>
              <Field label="Temp (°C)">
                <NumberInput step={0.1} min={0} value={draft.temperatureC} onChange={(e) => set('temperatureC', e.target.value)} placeholder="38.5" />
              </Field>
              <Field label="Pulse (bpm)">
                <NumberInput min={0} value={draft.heartRate} onChange={(e) => set('heartRate', e.target.value)} placeholder="90" />
              </Field>
              <Field label="Resp Rate">
                <NumberInput min={0} value={draft.respiratoryRate} onChange={(e) => set('respiratoryRate', e.target.value)} placeholder="24" />
              </Field>
              <Field label="SpO2 (%)">
                <NumberInput min={0} max={100} value={draft.oxygenLevel} onChange={(e) => set('oxygenLevel', e.target.value)} placeholder="98" />
              </Field>
              <Field label="BP Sys">
                <NumberInput min={0} value={draft.bloodPressureSys} onChange={(e) => set('bloodPressureSys', e.target.value)} placeholder="120" />
              </Field>
              <Field label="BP Dia">
                <NumberInput min={0} value={draft.bloodPressureDia} onChange={(e) => set('bloodPressureDia', e.target.value)} placeholder="80" />
              </Field>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label={isHuman ? 'Chief Complaint / Symptoms' : 'Owner Complaint / Symptoms'}>
              <Textarea
                rows={3}
                value={draft.chiefComplaint}
                onChange={(e) => set('chiefComplaint', e.target.value)}
                placeholder="What brought the patient in today..."
              />
            </Field>
            <Field label="Physical Examination & Findings">
              <Textarea
                rows={3}
                value={draft.physicalExamination}
                onChange={(e) => set('physicalExamination', e.target.value)}
                placeholder="Clinical exam observations..."
              />
            </Field>
            <Field label="Diagnosis / Assessment">
              <Textarea
                rows={2}
                value={draft.diagnosis}
                onChange={(e) => set('diagnosis', e.target.value)}
                placeholder="Provisional or confirmed diagnosis..."
              />
            </Field>
            <Field label="Treatment Plan & Advice">
              <Textarea
                rows={2}
                value={draft.treatmentPlan}
                onChange={(e) => set('treatmentPlan', e.target.value)}
                placeholder="Procedures, supportive care, diet, follow-up..."
              />
            </Field>
          </div>

          {/* Expandable SOAP notes */}
          <div className="rounded-2xl border border-ink/[0.07] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowSoap((v) => !v)}
              className="w-full px-4 py-2.5 bg-canvas/60 flex items-center justify-between text-xs font-semibold text-ink/75 hover:text-ink"
            >
              <span>Detailed SOAP Notes &amp; History (Optional)</span>
              {showSoap ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            {showSoap && (
              <div className="p-3.5 space-y-3 bg-surface border-t border-ink/[0.06]">
                <Field label="Medical History">
                  <Textarea rows={2} value={draft.medicalHistory} onChange={(e) => set('medicalHistory', e.target.value)} placeholder="Past conditions, medications..." />
                </Field>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Subjective (S)">
                    <Textarea rows={2} value={draft.soapSubjective} onChange={(e) => set('soapSubjective', e.target.value)} />
                  </Field>
                  <Field label="Objective (O)">
                    <Textarea rows={2} value={draft.soapObjective} onChange={(e) => set('soapObjective', e.target.value)} />
                  </Field>
                  <Field label="Assessment (A)">
                    <Textarea rows={2} value={draft.soapAssessment} onChange={(e) => set('soapAssessment', e.target.value)} />
                  </Field>
                  <Field label="Plan (P)">
                    <Textarea rows={2} value={draft.soapPlan} onChange={(e) => set('soapPlan', e.target.value)} />
                  </Field>
                </div>
              </div>
            )}
          </div>

          {/* X-Ray / Scans / Documents Upload */}
          {features.xrayImaging && (
            <div className="rounded-2xl border border-ink/[0.07] p-3.5 bg-canvas/35">
              <ImagingUploader
                label="Attach X-Rays, Ultrasound Scans, or Prior Reports"
                allowPdf
                items={draft.attachments}
                onChange={(next) => set('attachments', next)}
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-line">
            <Button variant="ghost" onClick={() => onModalOpenChange(false)}>
              Cancel
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => handleSave(false)}>
              {busy ? 'Saving...' : editing ? 'Save Changes' : 'Save Visit'}
            </Button>
            {canWriteRx && (
              <Button disabled={busy} onClick={() => handleSave(true)}>
                <FilePlus2 className="w-4 h-4" /> Save &amp; Write Rx
              </Button>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
