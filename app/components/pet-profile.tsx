'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  X, PawPrint, Phone, Cake, Scale, Edit2, Trash2, FileText, QrCode, Cpu,
  CalendarDays, Image as ImageIcon, Folder, GitBranch, CheckCircle2, Plus, Activity, FileDown,
  FilePlus2, Receipt,
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts';
import { Card, Badge, Button, Modal, Field, Input, NumberInput, Select, DateInput, Checkbox, Textarea, ImagePicker } from './ui';
import VisitFileTab from './visit-file-tab';
import type { DB, Pet, Owner, Appointment, Invoice, PetPhoto, PetDocument } from '../lib/api';
import { newId, today } from '../lib/store';
import { useAuth } from '../lib/auth';
import { useHospital, isPageAllowed } from '../lib/hospital';
import { useFeatures } from '../lib/features';
import { useSettings } from '../lib/settings';
import { canAccessModule } from '../lib/platform';
import { setBillingPrefill, setRxPrefill } from '../lib/visit-handoff';
import { confirmDelete } from '../lib/helpers';
import { downloadPatientHistoryPdf, getPatientHistoryStats } from '../lib/patient-history-pdf';

const age = (birth: string) => {
  if (!birth) return '—';
  const months = Math.floor((Date.now() - new Date(birth).getTime()) / (1000 * 60 * 60 * 24 * 30));
  if (months < 1) return '<1mo';
  if (months < 12) return `${months}mo`;
  return `${Math.floor(months / 12)}y ${months % 12}mo`;
};

const invTotal = (i: Invoice) =>
  typeof i.total === 'number' && i.total > 0
    ? i.total
    : (i.items || []).reduce((s, it) => s + it.qty * it.unitPrice, 0) +
      (i.consultantCharge || 0) +
      (i.fileCharge || 0) +
      (i.dripperCharge || 0) +
      (i.injectionCharge || 0) +
      (i.surgeryCharge || 0);

type ProfileProps = {
  pet: Pet;
  owner: Owner | undefined;
  appointments: Appointment[];
  invoices: Invoice[];
  db?: DB | null;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onUpdate: (patch: Partial<Pet>) => void;
};

type TabId = 'overview' | 'visits' | 'gallery' | 'documents' | 'pedigree';

function fallbackDbForPet(pet: Pet, owner: Owner | undefined, appointments: Appointment[], invoices: Invoice[]): DB {
  return {
    owners: owner ? [owner] : [],
    pets: [pet],
    appointments,
    medRecords: [],
    medStock: [],
    invoices,
    expenses: [],
    staff: [],
    boarding: [],
    grooming: [],
    vaccinations: [],
    prescriptions: [],
    surgeries: [],
    labTests: [],
    suppliers: [],
    purchases: [],
    pharmacySales: [],
    warehouses: [],
    inventoryItems: [],
    stockTransfers: [],
    stockAdjustments: [],
    campaigns: [],
    segments: [],
    messages: [],
    siteReviews: [],
    subscribers: [],
    reports: [],
    certificates: [],
    xrays: [],
  };
}

export function PetProfileDrawer({ pet, owner, appointments, invoices, db, onClose, onEdit, onDelete, onUpdate }: ProfileProps) {
  const router = useRouter();
  const [tab, setTab] = useState<TabId>('overview');
  const [visitModalOpen, setVisitModalOpen] = useState(false);
  const { user } = useAuth();
  const { hospital, isHuman } = useHospital();
  const { features } = useFeatures();
  const { settings } = useSettings();
  const effectiveDb = useMemo(
    () => db ?? fallbackDbForPet(pet, owner, appointments, invoices),
    [db, pet, owner, appointments, invoices],
  );
  const visitCount = useMemo(
    () => effectiveDb.medRecords.filter((m) => m.petId === pet.id).length,
    [effectiveDb.medRecords, pet.id],
  );
  const triggerHistoryDownload = () =>
    downloadPatientHistoryPdf({ pet, owner, db: effectiveDb, hospital, settings });

  const canWriteRx = Boolean(
    user && canAccessModule(user.role, 'prescriptions', user.pagePermissions) && isPageAllowed(hospital, 'prescriptions'),
  );
  const canBill = Boolean(
    user && canAccessModule(user.role, 'billing', user.pagePermissions) && isPageAllowed(hospital, 'billing'),
  );

  const tabs: { id: TabId; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    ...(features.visitFiles ? [{ id: 'visits' as const, label: `Visits (${visitCount})` }] : []),
    { id: 'gallery', label: 'Gallery' },
    { id: 'documents', label: 'Documents' },
    ...(!isHuman ? [{ id: 'pedigree' as const, label: 'Pedigree' }] : []),
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/35 backdrop-blur-[4px]" onClick={onClose} />
      <div className="relative w-full max-w-2xl h-full bg-surface shadow-apple-sheet overflow-y-auto flex flex-col">
        {/* Header */}
        <div className="sticky top-0 apple-glass border-b border-ink/[0.07] px-5 h-14 flex items-center justify-between z-10 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <PawPrint className="w-4 h-4 text-plum shrink-0" />
            <h3 className="text-sm font-semibold text-ink truncate">{pet.name} · Patient Profile</h3>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {features.visitFiles && (
              <Button
                size="sm"
                onClick={() => {
                  setTab('visits');
                  setVisitModalOpen(true);
                }}
              >
                <Plus className="w-3.5 h-3.5" /> New Visit
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={triggerHistoryDownload}>
              <FileDown className="w-3.5 h-3.5 text-plum" />
              <span className="hidden sm:inline">Full File PDF</span>
            </Button>
            <button onClick={onClose} className="w-8 h-8 rounded-full hover:bg-ink/[0.06] text-ink/55 hover:text-ink flex items-center justify-center">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Pet identity banner */}
        <div className="px-5 py-4 border-b border-line bg-gradient-to-b from-lilac/30 to-white">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-2xl bg-lilac text-plum flex items-center justify-center text-xl font-semibold shrink-0">
              {pet.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-lg font-semibold text-ink">{pet.name}</span>
                <span className="text-[11px] text-ink/40 font-mono">
                  {isHuman && pet.patientUid ? pet.patientUid : `#${pet.id}`}
                </span>
              </div>
              <div className="text-xs text-ink/50 mt-0.5">
                {isHuman
                  ? `${pet.gender} · Blood Group: ${pet.bloodGroup || 'Unknown'}`
                  : `${pet.species} · ${pet.breed || 'Mixed'} · ${pet.gender} · ${pet.color || 'N/A'}`}
              </div>
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                {isHuman && pet.abhaId && (
                  <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium">
                    ABHA: {pet.abhaId}
                  </span>
                )}
                {!isHuman && pet.microchipNumber && (
                  <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 font-medium">
                    <Cpu className="w-3 h-3" /> Chip: {pet.microchipNumber}
                  </span>
                )}
                {!isHuman && pet.rfidNumber && (
                  <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-medium">
                    <QrCode className="w-3 h-3" /> RFID: {pet.rfidNumber}
                  </span>
                )}
                {pet.qrCodeId && (
                  <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-lilac text-plum font-medium">
                    <QrCode className="w-3 h-3" /> QR: {pet.qrCodeId}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Tab bar */}
        <div className="sticky top-14 bg-white border-b border-line px-5 py-2.5 z-10">
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`hv-lift inline-flex items-center shrink-0 px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap ${
                  tab === t.id
                    ? 'bg-plum text-white shadow-lift-sm'
                    : 'bg-white text-ink/60 border border-line hover:border-plum/40 hover:bg-lilac/40 hover:text-plum'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tab content */}
        <div className="p-5 flex-1">
          {tab === 'overview' && (
            <div className="space-y-4">
              {(features.visitFiles || canWriteRx || canBill) && (
                <div className="flex flex-wrap gap-2">
                  {features.visitFiles && (
                    <Button
                      size="sm"
                      variant="soft"
                      onClick={() => {
                        setTab('visits');
                        setVisitModalOpen(true);
                      }}
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Visit to File
                    </Button>
                  )}
                  {canWriteRx && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setRxPrefill({ petId: pet.id, date: today() });
                        router.push('/prescriptions');
                      }}
                    >
                      <FilePlus2 className="w-3.5 h-3.5 text-plum" /> Write Prescription
                    </Button>
                  )}
                  {canBill && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setBillingPrefill({ ownerId: owner?.id || pet.ownerId || '', petId: pet.id, date: today() });
                        router.push('/billing');
                      }}
                    >
                      <Receipt className="w-3.5 h-3.5 text-plum" /> Send to Billing
                    </Button>
                  )}
                </div>
              )}
              <OverviewTab
                pet={pet}
                owner={owner}
                db={effectiveDb}
                onDownloadHistory={triggerHistoryDownload}
              />
            </div>
          )}
          {features.visitFiles && tab === 'visits' && (
            <VisitFileTab
              pet={pet}
              owner={owner}
              db={effectiveDb}
              modalOpen={visitModalOpen}
              onModalOpenChange={setVisitModalOpen}
            />
          )}
          {tab === 'gallery' && <GalleryTab pet={pet} onUpdate={onUpdate} />}
          {tab === 'documents' && <DocumentsTab pet={pet} onUpdate={onUpdate} />}
          {tab === 'pedigree' && <PedigreeTab pet={pet} onUpdate={onUpdate} />}
        </div>

        {/* Footer actions */}
        <div className="sticky bottom-0 apple-glass border-t border-ink/[0.07] px-5 h-14 flex items-center gap-2 shrink-0">
          <Button variant="soft" onClick={triggerHistoryDownload} className="flex-1">
            <FileDown className="w-4 h-4" /> Full File PDF
          </Button>
          <Button variant="outline" onClick={onEdit} className="flex-1">
            <Edit2 className="w-4 h-4" /> Edit profile
          </Button>
          <Button variant="danger" onClick={onDelete} className="flex-1">
            <Trash2 className="w-4 h-4" /> Delete
          </Button>
        </div>
      </div>
    </div>
  );
}

function InfoRow({ icon: Icon, label, value }: { icon: typeof PawPrint; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2.5 py-1.5">
      <Icon className="w-3.5 h-3.5 text-ink/40 shrink-0" />
      <span className="text-[11px] text-ink/50 w-24 shrink-0">{label}</span>
      <span className="text-xs text-ink font-medium flex-1">{value || '—'}</span>
    </div>
  );
}

function InfoCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="p-4">
      <div className="text-[10px] text-ink/40 uppercase tracking-wide font-semibold mb-2">{title}</div>
      {children}
    </Card>
  );
}

type VitalPoint = {
  date: string;
  weightKg?: number;
  pulse?: number;
  tempC?: number;
  spo2?: number;
  bpSys?: number;
};

type VitalMetricKey = 'weightKg' | 'pulse' | 'tempC' | 'spo2' | 'bpSys';

const VITAL_METRICS: { key: VitalMetricKey; label: string; unit: string; color: string }[] = [
  { key: 'weightKg', label: 'Weight', unit: 'kg', color: '#4C1D95' },
  { key: 'pulse', label: 'Pulse', unit: 'bpm', color: '#0EA5E9' },
  { key: 'tempC', label: 'Temp', unit: '°C', color: '#F17F65' },
  { key: 'spo2', label: 'SpO2', unit: '%', color: '#10B981' },
  { key: 'bpSys', label: 'BP Sys', unit: 'mmHg', color: '#7C3AED' },
];

function WeightVitalsChart({ pet, db }: { pet: Pet; db: DB }) {
  const [metric, setMetric] = useState<VitalMetricKey>('weightKg');

  const points = useMemo(() => {
    const byDate = new Map<string, VitalPoint>();
    const upsert = (dateRaw: string | undefined, patch: Partial<VitalPoint>) => {
      const date = (dateRaw || '').slice(0, 10);
      if (!date) return;
      const cur = byDate.get(date) || { date };
      for (const [k, v] of Object.entries(patch)) {
        if (typeof v === 'number' && !Number.isNaN(v) && v > 0) {
          (cur as Record<string, string | number | undefined>)[k] = v;
        }
      }
      byDate.set(date, cur);
    };

    for (const w of pet.weightHistory || []) {
      upsert(w.date, { weightKg: Number(w.weightKg) });
    }
    for (const rx of db.prescriptions.filter((r) => r.petId === pet.id)) {
      const rv = rx.vitals;
      if (rv) {
        upsert(rx.date, {
          weightKg: parseFloat(rv.weightKg || ''),
          pulse: parseFloat(rv.pulse || ''),
          tempC: parseFloat(rv.tempC || ''),
          spo2: parseFloat(rv.spo2 || ''),
          bpSys: parseFloat(rv.bpSys || ''),
        });
      }
    }
    for (const mr of db.medRecords.filter((m) => m.petId === pet.id)) {
      const mv = mr.vitalSigns;
      if (mv) {
        upsert(mr.date, {
          weightKg: Number(mv.weightKg),
          pulse: Number(mv.heartRate),
          tempC: Number(mv.temperatureC),
          spo2: Number(mv.oxygenLevel),
          bpSys: Number(mv.bloodPressureSys),
        });
      }
    }
    if (pet.weightKg > 0 && !Array.from(byDate.values()).some((p) => typeof p.weightKg === 'number')) {
      upsert(pet.createdAt || today(), { weightKg: Number(pet.weightKg) });
    }

    return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [pet, db]);

  const series = useMemo(
    () => points.filter((p) => typeof p[metric] === 'number').map((p) => ({ date: p.date, value: p[metric] as number })),
    [points, metric],
  );
  const meta = VITAL_METRICS.find((m) => m.key === metric) || VITAL_METRICS[0];

  return (
    <Card className="p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-plum" />
          <span className="text-xs font-semibold text-ink">Weight &amp; Vitals Trend</span>
        </div>
        <div className="flex flex-wrap gap-1">
          {VITAL_METRICS.map((m) => {
            const hasData = points.some((p) => typeof p[m.key] === 'number');
            if (!hasData && m.key !== 'weightKg') return null;
            return (
              <button
                key={m.key}
                onClick={() => setMetric(m.key)}
                className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition-colors ${
                  metric === m.key ? 'bg-plum text-white' : 'bg-canvas text-ink/60 hover:bg-lilac/60 hover:text-plum'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {series.length === 0 ? (
        <div className="text-xs text-ink/45 text-center py-6 bg-canvas/50 rounded-xl">
          No {meta.label.toLowerCase()} readings recorded yet. Vitals added in OPD consultations will plot here.
        </div>
      ) : (
        <>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="petVitalFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={meta.color} stopOpacity={0.25} />
                    <stop offset="95%" stopColor={meta.color} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E3F3" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#6E6484' }} />
                <YAxis tick={{ fontSize: 10, fill: '#6E6484' }} domain={['auto', 'auto']} />
                <Tooltip
                  formatter={(v: unknown) => [`${v} ${meta.unit}`, meta.label]}
                  contentStyle={{ fontSize: 11, borderRadius: 10, borderColor: '#E8E3F3' }}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke={meta.color}
                  strokeWidth={2.2}
                  fill="url(#petVitalFill)"
                  dot={{ r: 4, fill: meta.color }}
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          {series.length === 1 && (
            <div className="text-[11px] text-ink/50 text-center">
              Latest {meta.label}: <span className="font-semibold text-ink">{series[0].value} {meta.unit}</span> ({series[0].date}) — add more visits to view progression curve.
            </div>
          )}
        </>
      )}
    </Card>
  );
}

function OverviewTab({
  pet,
  owner,
  db,
  onDownloadHistory,
}: {
  pet: Pet;
  owner?: Owner;
  db: DB;
  onDownloadHistory: () => void;
}) {
  const { isHuman } = useHospital();
  const stats = useMemo(() => getPatientHistoryStats(db, pet.id), [db, pet.id]);
  const bmi =
    pet.weightKg > 0 && pet.heightCm > 0
      ? (pet.weightKg / ((pet.heightCm / 100) * (pet.heightCm / 100))).toFixed(1)
      : '';

  return (
    <div className="space-y-4">
      {/* All-in-One Full History PDF Card */}
      <Card className="p-4 bg-gradient-to-r from-lilac/50 to-white border-plum/20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-plum uppercase tracking-wide">Complete Medical File (All-in-One)</div>
            <div className="text-[11px] text-ink/65 mt-1">
              {stats.visits} Visit{stats.visits !== 1 ? 's' : ''} · {stats.prescriptions} Rx ({stats.medicines} Meds) · {stats.vaccinations} Vaccine{stats.vaccinations !== 1 ? 's' : ''} · {stats.labsAndReports} Lab/Report · {stats.surgeries} Surger{stats.surgeries !== 1 ? 'ies' : 'y'}
            </div>
          </div>
          <Button size="sm" onClick={onDownloadHistory}>
            <FileDown className="w-3.5 h-3.5" />
            Download Full File PDF
          </Button>
        </div>
      </Card>

      {/* Weight & Vitals Trend Chart */}
      <WeightVitalsChart pet={pet} db={db} />
      {/* Quick stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl bg-canvas p-3 text-center">
          <Cake className="w-4 h-4 text-ink/40 mx-auto" />
          <div className="text-sm font-semibold text-ink mt-1">{age(pet.birthDate)}</div>
          <div className="text-[10px] text-ink/50">Age</div>
        </div>
        <div className="rounded-xl bg-canvas p-3 text-center">
          <Scale className="w-4 h-4 text-ink/40 mx-auto" />
          <div className="text-sm font-semibold text-ink mt-1">{pet.weightKg}kg</div>
          <div className="text-[10px] text-ink/50">Weight</div>
        </div>
        {isHuman && (
          <>
            <div className="rounded-xl bg-canvas p-3 text-center">
              <div className="text-sm font-semibold text-ink mt-1">{pet.heightCm ? `${pet.heightCm} cm` : '—'}</div>
              <div className="text-[10px] text-ink/50">Height{bmi ? ` • BMI ${bmi}` : ''}</div>
            </div>
            <div className="rounded-xl bg-canvas p-3 text-center">
              <div className="text-sm font-semibold text-rose-600 mt-1">{pet.bloodGroup || 'Unknown'}</div>
              <div className="text-[10px] text-ink/50">Blood Group</div>
            </div>
          </>
        )}
      </div>

      {!isHuman && (
      <Card className="p-4">
        <div className="flex items-center gap-4">
          <div className="w-24 h-24 rounded-xl bg-canvas border-2 border-dashed border-line flex flex-col items-center justify-center shrink-0">
            <QrCode className="w-8 h-8 text-ink/30" />
            <span className="text-[8px] text-ink/30 mt-1">QR PLACEHOLDER</span>
          </div>
          <div className="flex-1">
            <div className="text-sm font-semibold text-ink">QR Code & Verification</div>
            <div className="text-[11px] text-ink/50 mt-0.5">
              ID: {pet.qrCodeId || 'Not assigned'}
            </div>
            <div className="flex items-center gap-1.5 mt-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-plum" />
              <span className="text-[11px] text-plum font-medium">
                {pet.microchipNumber ? 'Microchip verified' : 'No microchip registered'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 mt-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-plum" />
              <span className="text-[11px] text-plum font-medium">
                {pet.rfidNumber ? 'RFID active' : 'No RFID tag'}
              </span>
            </div>
          </div>
        </div>
      </Card>
      )}

      {/* Physical / Clinical attributes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <InfoCard title={isHuman ? 'Demographics & Medical History' : 'Physical Attributes'}>
          {!isHuman && <InfoRow icon={PawPrint} label="Species" value={pet.species} />}
          {!isHuman && <InfoRow icon={PawPrint} label="Breed" value={pet.breed} />}
          <InfoRow icon={PawPrint} label="Gender" value={pet.gender} />
          {!isHuman && <InfoRow icon={PawPrint} label="Color" value={pet.color} />}
          <InfoRow icon={Cake} label="Date of birth" value={pet.birthDate} />
          <InfoRow icon={Scale} label="Weight" value={`${pet.weightKg} kg`} />
          <InfoRow icon={FileText} label="Allergies" value={pet.allergies || 'None known'} />
          <InfoRow icon={FileText} label={isHuman ? 'Chronic Cond.' : 'Conditions'} value={(isHuman ? pet.chronicDiseases : pet.conditions) || 'None'} />
          {isHuman && <InfoRow icon={FileText} label="Marital Status" value={pet.maritalStatus || '—'} />}
        </InfoCard>

        {isHuman && (
          <InfoCard title="Identifiers & Emergency Contact">
            <InfoRow icon={FileText} label="UHID" value={pet.patientUid || '—'} />
            <InfoRow icon={FileText} label="ABHA ID" value={pet.abhaId || '—'} />
            <InfoRow icon={FileText} label="Referring Dr" value={pet.referringDoctor || '—'} />
            <InfoRow
              icon={Phone}
              label="Emergency"
              value={
                pet.emergencyContactName
                  ? `${pet.emergencyContactName}${pet.emergencyContactRelation ? ` (${pet.emergencyContactRelation})` : ''} ${pet.emergencyContactPhone || ''}`
                  : '—'
              }
            />
          </InfoCard>
        )}
      </div>

      {/* Registration */}
      <InfoCard title="Registration">
        <InfoRow icon={CalendarDays} label="Registered" value={pet.createdAt} />
        <InfoRow icon={PawPrint} label={isHuman ? 'Record ID' : 'Pet ID'} value={pet.id} />
      </InfoCard>

      {/* Owner / Contact */}
      {owner && (
        <InfoCard title={isHuman ? 'Primary Contact / Guardian' : 'Owner'}>
          <div className="space-y-1.5">
            <div className="text-sm font-medium text-ink">{owner.name}</div>
            <div className="flex items-center gap-1.5 text-xs text-ink/70"><Phone className="w-3 h-3" /> {owner.phone}</div>
            {owner.address && <div className="text-xs text-ink/50">{owner.address}</div>}
          </div>
        </InfoCard>
      )}

      {/* Notes */}
      {pet.notes && (
        <InfoCard title="Notes">
          <div className="text-xs text-ink/70">{pet.notes}</div>
        </InfoCard>
      )}
    </div>
  );
}

function GalleryTab({ pet, onUpdate }: { pet: Pet; onUpdate: (patch: Partial<Pet>) => void }) {
  const [showModal, setShowModal] = useState(false);
  const [url, setUrl] = useState('');
  const [caption, setCaption] = useState('');

  const addPhoto = () => {
    if (!url) return;
    const photo: PetPhoto = { id: newId('pho'), url, caption, date: today() };
    onUpdate({ photos: [...(pet.photos || []), photo] });
    setShowModal(false);
    setUrl('');
    setCaption('');
  };

  const removePhoto = async (id: string) => {
    if (!await confirmDelete('this photo')) return;
    onUpdate({ photos: (pet.photos || []).filter((p) => p.id !== id) });
  };

  const photos = pet.photos || [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold text-ink">Photo Gallery ({photos.length})</div>
        <Button size="sm" onClick={() => setShowModal(true)}>
          <Plus className="w-3.5 h-3.5" /> Add photo
        </Button>
      </div>
      {photos.length === 0 ? (
        <Card className="p-4">
          <div className="text-center py-8">
            <ImageIcon className="w-8 h-8 text-ink/30 mx-auto mb-2" />
            <div className="text-sm text-ink/50">No photos yet. Upload one from your device, or paste an image URL.</div>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {photos.map((p) => (
            <div key={p.id} className="group relative rounded-xl overflow-hidden border border-line">
              <img src={p.url} alt={p.caption} className="w-full h-32 object-cover" />
              {p.caption && (
                <div className="absolute bottom-0 inset-x-0 bg-ink/60 text-white text-[10px] px-2 py-1 truncate">{p.caption}</div>
              )}
              <button
                onClick={() => removePhoto(p.id)}
                className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-ink/60 text-white transition-opacity flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          ))}
        </div>
      )}
      <Modal open={showModal} onClose={() => setShowModal(false)} title="Add photo">
        <div className="space-y-4">
          <ImagePicker
            label="Photo"
            hint="Upload from this device, or paste a link to an image."
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            aspect="aspect-[4/3]"
            maxPx={1200}
          />
          <Field label="Caption (optional)">
            <Input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="After grooming session" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button onClick={addPhoto}>Add photo</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function DocumentsTab({ pet, onUpdate }: { pet: Pet; onUpdate: (patch: Partial<Pet>) => void }) {
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState('Diagnostic Report');
  const [url, setUrl] = useState('');

  const addDoc = () => {
    if (!name) return;
    const doc: PetDocument = { id: newId('doc'), name, type, url, date: today() };
    onUpdate({ documents: [...(pet.documents || []), doc] });
    setShowModal(false);
    setName('');
    setType('Diagnostic Report');
    setUrl('');
  };

  const removeDoc = async (id: string) => {
    const d = (pet.documents || []).find((x) => x.id === id);
    const label = d?.name ? `document "${d.name}"` : 'this document';
    if (!await confirmDelete(label)) return;
    onUpdate({ documents: (pet.documents || []).filter((doc) => doc.id !== id) });
  };

  const docs = pet.documents || [];
  const docTypes = ['Medical Report', 'Diagnostic Report', 'Lab Result', 'Vaccination Certificate', 'Insurance', 'Pedigree Certificate', 'Other'];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold text-ink">Uploaded Documents ({docs.length})</div>
        <Button size="sm" onClick={() => setShowModal(true)}>
          <Plus className="w-3.5 h-3.5" /> Add document
        </Button>
      </div>
      {docs.length === 0 ? (
        <Card className="p-4">
          <div className="text-center py-8">
            <Folder className="w-8 h-8 text-ink/30 mx-auto mb-2" />
            <div className="text-sm text-ink/50">No documents uploaded yet.</div>
          </div>
        </Card>
      ) : (
        <div className="space-y-2">
          {docs.map((d) => (
            <div key={d.id} className="group flex items-center gap-3 rounded-xl border border-line p-3">
              <div className="w-9 h-9 rounded-lg bg-canvas flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4 text-ink/40" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-medium text-ink truncate">{d.name}</div>
                <div className="text-[10px] text-ink/50">{d.type} · {d.date}</div>
              </div>
              {d.url && (
                <a href={d.url} target="_blank" rel="noopener noreferrer" className="text-[11px] text-plum font-medium hover:underline">View</a>
              )}
              <button
                onClick={() => removeDoc(d.id)}
                className="w-6 h-6 rounded-lg text-ink/40 hover:text-coral hover:bg-coral/10 flex items-center justify-center transition-opacity"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            </div>
          ))}
        </div>
      )}
      <Modal open={showModal} onClose={() => setShowModal(false)} title="Add document">
        <div className="space-y-4">
          <Field label="Document name">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Blood panel results" />
          </Field>
          <Field label="Type">
            <Select value={type} onChange={(e) => setType(e.target.value)}>
              {docTypes.map((t) => <option key={t}>{t}</option>)}
            </Select>
          </Field>
          <Field label="URL (optional)">
            <Input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button onClick={addDoc}>Add document</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function PedigreeTab({ pet, onUpdate }: { pet: Pet; onUpdate: (patch: Partial<Pet>) => void }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(pet.pedigreeInfo || '');

  const save = () => {
    onUpdate({ pedigreeInfo: text });
    setEditing(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-plum" />
          <span className="text-sm font-semibold text-ink">Pedigree Information</span>
        </div>
        {!editing ? (
          <Button size="sm" variant="outline" onClick={() => { setText(pet.pedigreeInfo || ''); setEditing(true); }}>
            <Edit2 className="w-3.5 h-3.5" /> Edit
          </Button>
        ) : (
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
            <Button size="sm" onClick={save}>Save</Button>
          </div>
        )}
      </div>
      <Card className="p-4">
        {editing ? (
          <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Enter pedigree details: bloodline, parents, grandparents, registration numbers, awards, lineage notes…" className="min-h-[200px]" />
        ) : pet.pedigreeInfo ? (
          <div className="text-xs text-ink/70 whitespace-pre-wrap leading-relaxed">{pet.pedigreeInfo}</div>
        ) : (
          <div className="text-center py-8 text-sm text-ink/50">
            <GitBranch className="w-6 h-6 text-ink/30 mx-auto mb-2" />
            No pedigree information recorded.
          </div>
        )}
      </Card>
    </div>
  );
}
