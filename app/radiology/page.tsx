'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ScanLine, Plus, Edit2, Trash2, Search, CheckCircle2, Clock, FileCheck,
  Sparkles, Download, MessageCircle, Columns2, AlertCircle, Eye, FileText,
} from 'lucide-react';
import Shell from '../components/Shell';
import {
  Card, Badge, Button, EmptyState, Modal, Field, Input, Select,
  DatePicker, NumberInput, Textarea, Checkbox, StatCard, Tabs,
} from '../components/ui';
import { ImagingGalleryGrid, ImagingLightbox, ImagingUploader, type ScanItem } from '../components/imaging-gallery';
import { useDB, today, newId, type XrayStudy, type XrayImage } from '../lib/store';
import { authFetch, useAuth } from '../lib/auth';
import { useHospital } from '../lib/hospital';
import { useSettings, formatDate } from '../lib/settings';
import { DOCTOR_ROLES, canAccessModule, type Role } from '../lib/platform';
import { confirmDelete, showAlert } from '../lib/helpers';
import { buildXrayReportPdf } from '../lib/xray-pdf';
import type { DicomMeta } from '../lib/api';

const STUDY_TYPES: XrayStudy['studyType'][] = [
  'Digital X-Ray (DR)',
  'CR X-Ray',
  'Portable X-Ray',
  'Dental X-Ray',
  'Fluoroscopy',
  'Contrast Study',
];

const PRIORITIES: XrayStudy['priority'][] = ['Routine', 'Urgent', 'STAT'];

const STATUSES: XrayStudy['status'][] = [
  'Ordered',
  'X-Ray Taken',
  'Radiologist Review',
  'Reported',
  'Cancelled',
];

const VET_REGIONS = [
  'Thorax / Chest',
  'Abdomen',
  'Pelvis / Hip (HD)',
  'Spine (Cervical / Thoracolumbar)',
  'Forelimb (Radius / Ulna / Carpus)',
  'Hindlimb (Femur / Tibia / Stifle)',
  'Skull / Dental',
  'Whole Body',
];

const HUMAN_REGIONS = [
  'Chest / Thorax',
  'Abdomen (KUB / Erect)',
  'Pelvis / Hip',
  'Cervical / Lumbar Spine',
  'Shoulder / Humerus / Elbow',
  'Wrist / Hand',
  'Knee / Femur / Ankle',
  'Skull / PNS / Dental',
];

const VET_PROJECTIONS = [
  'VD (Ventrodorsal)',
  'DV (Dorsoventral)',
  'Right Lateral',
  'Left Lateral',
  'VD + Lateral (2 Views)',
  'AP',
  'Oblique',
  'Dental Full Mouth',
];

const HUMAN_PROJECTIONS = [
  'PA',
  'AP',
  'Lateral',
  'AP + Lateral (2 Views)',
  'Oblique',
  'Erect / Supine',
  'OPG / Dental',
];

function priorityTone(priority: XrayStudy['priority']): string {
  if (priority === 'STAT') return 'bg-coral/15 text-coral border-coral/25';
  if (priority === 'Urgent') return 'bg-amber-100 text-amber-800 border-amber-200';
  return 'bg-canvas text-ink/60 border-line';
}

function nextWorkflowStatus(status: XrayStudy['status']): { next: XrayStudy['status']; label: string } | null {
  if (status === 'Ordered') return { next: 'X-Ray Taken', label: 'Mark X-Ray Taken' };
  if (status === 'X-Ray Taken') return { next: 'Radiologist Review', label: 'Send to Review' };
  if (status === 'Radiologist Review') return { next: 'Reported', label: 'Finalize Report' };
  return null;
}

const blankForm = (isHuman: boolean) => ({
  petId: '',
  branch: '',
  studyType: 'Digital X-Ray (DR)' as XrayStudy['studyType'],
  bodyRegion: isHuman ? 'Chest / Thorax' : 'Thorax / Chest',
  projection: isHuman ? 'PA' : 'VD + Lateral (2 Views)',
  kvp: '',
  mas: '',
  contrastUsed: false,
  contrastAgent: '',
  priority: 'Routine' as XrayStudy['priority'],
  status: 'Ordered' as XrayStudy['status'],
  orderedBy: '',
  technician: '',
  radiologist: '',
  radiologistQualification: '',
  studyDate: today(),
  reportedDate: '',
  clinicalHistory: '',
  findings: '',
  impression: '',
  recommendations: '',
  aiDraft: '',
  images: [] as XrayImage[],
  cost: 0,
});

export default function RadiologyPage() {
  const { user } = useAuth();
  const { db, create, update, remove, refresh } = useDB();
  const { hospital, isHuman, branchNames, branchEnabled } = useHospital();
  const { settings } = useSettings();

  const [statusFilter, setStatusFilter] = useState<'all' | XrayStudy['status']>('all');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<XrayStudy | null>(null);
  const [form, setForm] = useState(() => blankForm(isHuman));
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [imagingAnalysis, setImagingAnalysis] = useState<{
    metrics?: {
      exposureStatus?: string;
      sharpnessStatus?: string;
      asymmetryPct?: number;
      denseHighlightPct?: number;
      dynamicRange?: number;
    };
    ocrMarkers?: {
      laterality?: string[];
      views?: string[];
      kvp?: string;
      mas?: string;
      rawLabels?: string[];
    };
    source?: string;
  } | null>(null);
  const [waBusyId, setWaBusyId] = useState('');
  const [pdfBusyId, setPdfBusyId] = useState('');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Side-by-side comparison modal / lightbox
  const [comparePickerOpen, setComparePickerOpen] = useState(false);
  const [compareIdA, setCompareIdA] = useState('');
  const [compareIdB, setCompareIdB] = useState('');
  const [compareItems, setCompareItems] = useState<ScanItem[] | null>(null);
  const [compareIdx, setCompareIdx] = useState<number | null>(null);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const studies = useMemo(() => db?.xrays || [], [db]);
  const staff = useMemo(() => db?.staff || [], [db]);
  const pets = useMemo(() => db?.pets || [], [db]);
  const owners = useMemo(() => db?.owners || [], [db]);

  const doctorNames = useMemo(() => {
    const docs = staff.filter(
      (s) => DOCTOR_ROLES.includes(s.role as Role) || s.role === 'Admin' || s.role === 'Clinic Owner',
    );
    return (docs.length > 0 ? docs : staff).map((s) => s.name);
  }, [staff]);

  const techNames = useMemo(() => {
    const techs = staff.filter((s) =>
      ['Laboratory Technician', 'Veterinary Nurse', 'Staff Nurse', 'Veterinarian', 'Doctor'].includes(s.role),
    );
    return (techs.length > 0 ? techs : staff).map((s) => s.name);
  }, [staff]);

  const petById = (id: string) => pets.find((p) => p.id === id);
  const ownerById = (id: string) => owners.find((o) => o.id === id);

  const stats = useMemo(() => {
    return {
      total: studies.length,
      pending: studies.filter((s) => s.status === 'Ordered' || s.status === 'X-Ray Taken').length,
      review: studies.filter((s) => s.status === 'Radiologist Review').length,
      reported: studies.filter((s) => s.status === 'Reported').length,
    };
  }, [studies]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return studies.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      const pet = petById(s.petId);
      const owner = ownerById(s.ownerId || pet?.ownerId || '');
      return (
        (s.studyNumber || '').toLowerCase().includes(q) ||
        (s.bodyRegion || '').toLowerCase().includes(q) ||
        (s.projection || '').toLowerCase().includes(q) ||
        (pet?.name || '').toLowerCase().includes(q) ||
        (owner?.name || '').toLowerCase().includes(q) ||
        (s.impression || '').toLowerCase().includes(q)
      );
    });
  }, [studies, statusFilter, search, pets, owners]);

  const studiesWithImages = useMemo(
    () => studies.filter((s) => (s.images || []).some((im) => im.url && !im.url.startsWith('data:application/pdf'))),
    [studies],
  );

  if (!db) {
    return (
      <Shell module="radiology" title="X-Ray & Radiology" subtitle="Loading...">
        <div className="text-sm text-ink/50">Loading radiology studies...</div>
      </Shell>
    );
  }

  const canEdit = Boolean(user && canAccessModule(user.role, 'radiology', user.pagePermissions));
  const regionChoices = isHuman ? HUMAN_REGIONS : VET_REGIONS;
  const projectionChoices = isHuman ? HUMAN_PROJECTIONS : VET_PROJECTIONS;
  const fmtMoney = (n: number) =>
    `${settings.currencySymbol}${(Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

  const set = <K extends keyof typeof form>(key: K, val: (typeof form)[K]) =>
    setForm((prev) => ({ ...prev, [key]: val }));

  const openNew = () => {
    setEditing(null);
    setFormError('');
    setImagingAnalysis(null);
    const defaultPet = pets[0]?.id || '';
    setForm({
      ...blankForm(isHuman),
      petId: defaultPet,
      branch: branchNames[0] || 'Main Branch',
      orderedBy: doctorNames[0] || user?.name || '',
      radiologist: doctorNames[0] || user?.name || '',
      radiologistQualification: hospital?.doctorQualification || '',
      technician: techNames[0] || user?.name || '',
    });
    setOpen(true);
  };

  const openEdit = (study: XrayStudy) => {
    setEditing(study);
    setFormError('');
    setImagingAnalysis(null);
    setForm({
      petId: study.petId,
      branch: study.branch || branchNames[0] || 'Main Branch',
      studyType: study.studyType || 'Digital X-Ray (DR)',
      bodyRegion: study.bodyRegion || (isHuman ? 'Chest / Thorax' : 'Thorax / Chest'),
      projection: study.projection || (isHuman ? 'PA' : 'VD + Lateral (2 Views)'),
      kvp: study.kvp || '',
      mas: study.mas || '',
      contrastUsed: Boolean(study.contrastUsed),
      contrastAgent: study.contrastAgent || '',
      priority: study.priority || 'Routine',
      status: study.status || 'Ordered',
      orderedBy: study.orderedBy || '',
      technician: study.technician || '',
      radiologist: study.radiologist || '',
      radiologistQualification: study.radiologistQualification || hospital?.doctorQualification || '',
      studyDate: study.studyDate || today(),
      reportedDate: study.reportedDate || '',
      clinicalHistory: study.clinicalHistory || '',
      findings: study.findings || '',
      impression: study.impression || '',
      recommendations: study.recommendations || '',
      aiDraft: study.aiDraft || '',
      images: study.images || [],
      cost: Number(study.cost) || 0,
    });
    setOpen(true);
  };

  const handleDicomMetaExtracted = (meta: DicomMeta) => {
    setForm((prev) => ({
      ...prev,
      kvp: meta.kvp || prev.kvp,
      mas: meta.exposureMas || prev.mas,
      bodyRegion: meta.bodyPart || prev.bodyRegion,
      projection: meta.viewPosition || prev.projection,
      studyDate: meta.studyDate || prev.studyDate,
      clinicalHistory: prev.clinicalHistory || meta.studyDescription || '',
      status: prev.status === 'Ordered' ? 'X-Ray Taken' : prev.status,
    }));
    setBanner({
      type: 'success',
      text: `DICOM metadata imported${meta.kvp ? ` (${meta.kvp} kVp` : ''}${meta.exposureMas ? ` / ${meta.exposureMas} mAs)` : meta.kvp ? ')' : ''}.`,
    });
  };

  const handleGenerateAiDraft = async () => {
    setAiBusy(true);
    setFormError('');
    try {
      const pet = petById(form.petId);
      const firstImage = form.images.find((im) => im.url && im.url.startsWith('data:image/'))?.url || '';
      const res = (await authFetch('/xrays/ai-draft', {
        method: 'POST',
        body: JSON.stringify({
          bodyRegion: form.bodyRegion,
          projection: form.projection,
          clinicalHistory: form.clinicalHistory,
          species: pet?.species || '',
          isHuman,
          contrastUsed: form.contrastUsed,
          imageUrl: firstImage,
        }),
      })) as {
        findings?: string;
        impression?: string;
        recommendations?: string;
        source?: string;
        metrics?: {
          exposureStatus?: string;
          sharpnessStatus?: string;
          asymmetryPct?: number;
          denseHighlightPct?: number;
          dynamicRange?: number;
        };
        ocrMarkers?: {
          laterality?: string[];
          views?: string[];
          kvp?: string;
          mas?: string;
          rawLabels?: string[];
        };
      };

      if (res.metrics || res.ocrMarkers) {
        setImagingAnalysis({ metrics: res.metrics, ocrMarkers: res.ocrMarkers, source: res.source });
      }

      setForm((prev) => ({
        ...prev,
        kvp: prev.kvp || res.ocrMarkers?.kvp || '',
        mas: prev.mas || res.ocrMarkers?.mas || '',
        findings: res.findings || prev.findings,
        impression: res.impression || prev.impression,
        recommendations: res.recommendations || prev.recommendations,
        aiDraft:
          res.source === 'radiograph-analyzer' || res.source === 'python-cv'
            ? 'Generated with automated radiograph screening'
            : 'Generated from structured radiology checklist',
      }));
    } catch (err) {
      setFormError((err as Error).message || 'Could not generate radiology draft.');
    } finally {
      setAiBusy(false);
    }
  };

  const saveStudy = async (downloadAfter = false): Promise<XrayStudy | null> => {
    if (!form.petId) {
      setFormError(isHuman ? 'Please select a patient.' : 'Please select a pet.');
      return null;
    }
    if (!form.bodyRegion.trim()) {
      setFormError('Please specify the body region / anatomical area.');
      return null;
    }

    setBusy(true);
    setFormError('');
    try {
      const pet = petById(form.petId);
      const resolvedOwnerId = pet?.ownerId || editing?.ownerId || '';
      const reportedDate =
        form.status === 'Reported' ? form.reportedDate || today() : form.reportedDate || '';

      const payload: Omit<XrayStudy, 'id'> = {
        studyNumber: editing?.studyNumber || `XRY-${Date.now().toString().slice(-6)}`,
        petId: form.petId,
        ownerId: resolvedOwnerId,
        appointmentId: editing?.appointmentId || '',
        medRecordId: editing?.medRecordId || '',
        invoiceId: editing?.invoiceId || '',
        branch: form.branch || branchNames[0] || 'Main Branch',
        studyType: form.studyType,
        bodyRegion: form.bodyRegion.trim(),
        projection: form.projection.trim(),
        kvp: form.kvp.trim(),
        mas: form.mas.trim(),
        contrastUsed: form.contrastUsed,
        contrastAgent: form.contrastUsed ? form.contrastAgent.trim() : '',
        priority: form.priority,
        status: form.status,
        orderedBy: form.orderedBy.trim(),
        technician: form.technician.trim(),
        radiologist: form.radiologist.trim(),
        radiologistQualification: form.radiologistQualification.trim(),
        studyDate: form.studyDate || today(),
        reportedDate,
        clinicalHistory: form.clinicalHistory.trim(),
        findings: form.findings.trim(),
        impression: form.impression.trim(),
        recommendations: form.recommendations.trim(),
        aiDraft: form.aiDraft || '',
        images: form.images,
        cost: Number(form.cost) || 0,
        whatsappSentAt: editing?.whatsappSentAt || '',
        createdAt: editing?.createdAt || today(),
      };

      let saved: XrayStudy;
      if (editing) {
        await update('xrays', editing.id, payload);
        saved = { ...editing, ...payload, id: editing.id };
      } else {
        const tempId = newId('xry');
        saved = await create('xrays', { id: tempId, ...payload });
      }

      if (downloadAfter) {
        await handleDownloadPdf(saved);
      }

      setOpen(false);
      setEditing(null);
      return saved;
    } catch (err) {
      setFormError((err as Error).message || 'Could not save X-ray study.');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAnnotatedOnCard = async (study: XrayStudy, imgIndex: number, dataUrl: string, count: number) => {
    const src = study.images[imgIndex];
    if (!src) return;
    const annotated: XrayImage = {
      ...src,
      id: `ann-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: `${src.name} (Annotated)`,
      url: dataUrl,
      annotationsCount: count,
      date: today(),
    };
    const nextImages = [...study.images, annotated];
    await update('xrays', study.id, { images: nextImages });
    setBanner({ type: 'success', text: `Saved annotated snapshot to ${study.studyNumber}.` });
  };

  const handleAdvanceStatus = async (study: XrayStudy, next: XrayStudy['status']) => {
    const patch: Partial<XrayStudy> = {
      status: next,
      ...(next === 'Reported' && !study.reportedDate ? { reportedDate: today() } : {}),
    };
    await update('xrays', study.id, patch);
  };

  const handleDownloadPdf = async (study: XrayStudy) => {
    setPdfBusyId(study.id);
    try {
      const pet = petById(study.petId);
      const owner = ownerById(study.ownerId || pet?.ownerId || '');
      const out = buildXrayReportPdf({ study, pet, owner, hospital, settings });
      out.doc.save(out.filename);
      await update('xrays', study.id, { pdfData: out.dataUrl, hasPdf: true });
      setBanner({ type: 'success', text: `Generated & saved PDF report for ${study.studyNumber}.` });
    } catch (err) {
      await showAlert((err as Error).message || 'Failed to generate Radiology PDF.', 'PDF Error');
    } finally {
      setPdfBusyId('');
    }
  };

  const handleSendWhatsapp = async (study: XrayStudy) => {
    setWaBusyId(study.id);
    setBanner(null);
    try {
      const pet = petById(study.petId);
      const owner = ownerById(study.ownerId || pet?.ownerId || '');
      const out = buildXrayReportPdf({ study, pet, owner, hospital, settings });
      const res = (await authFetch('/whatsapp/send-document', {
        method: 'POST',
        body: JSON.stringify({
          kind: 'xrays',
          id: study.id,
          pdfData: out.dataUrl,
        }),
      })) as { sentAt?: string; to?: string };
      await update('xrays', study.id, {
        pdfData: out.dataUrl,
        hasPdf: true,
        whatsappSentAt: res.sentAt || new Date().toISOString(),
      });
      setBanner({
        type: 'success',
        text: `Radiology X-Ray report sent on WhatsApp (${owner?.phone || res.to || 'patient contact'}).`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: (err as Error).message || 'Could not send X-Ray report via WhatsApp.',
      });
    } finally {
      setWaBusyId('');
    }
  };

  const handleDelete = async (study: XrayStudy) => {
    const pet = petById(study.petId);
    const label = `${study.studyNumber} (${pet?.name || study.bodyRegion})`;
    if (!(await confirmDelete(label, 'This X-ray study and attached scans will be removed.'))) return;
    await remove('xrays', study.id);
  };

  const openComparePicker = () => {
    if (studiesWithImages.length < 2) {
      showAlert('Upload images in at least 2 X-Ray studies to compare them side-by-side.', 'Compare X-Rays');
      return;
    }
    setCompareIdA(studiesWithImages[0]?.id || '');
    setCompareIdB(studiesWithImages[1]?.id || '');
    setComparePickerOpen(true);
  };

  const launchSideBySideCompare = () => {
    const stA = studies.find((s) => s.id === compareIdA);
    const stB = studies.find((s) => s.id === compareIdB);
    const imA = stA?.images.find((i) => i.url && !i.url.startsWith('data:application/pdf'));
    const imB = stB?.images.find((i) => i.url && !i.url.startsWith('data:application/pdf'));
    if (!imA || !imB || !stA || !stB) return;
    const petA = petById(stA.petId)?.name || '';
    const petB = petById(stB.petId)?.name || '';
    setCompareItems([
      {
        ...imA,
        name: `${stA.studyNumber} · ${petA} (${stA.bodyRegion})`,
        description: `${stA.studyDate} · ${stA.projection}`,
      },
      {
        ...imB,
        name: `${stB.studyNumber} · ${petB} (${stB.bodyRegion})`,
        description: `${stB.studyDate} · ${stB.projection}`,
      },
    ]);
    setCompareIdx(0);
    setComparePickerOpen(false);
  };

  return (
    <Shell
      module="radiology"
      title="X-Ray & Radiology"
      subtitle="Digital radiography, DICOM windowing, ortho/VHS measurements, smart screening, PDF reports & WhatsApp sharing"
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard icon={ScanLine} label="Total X-Ray Studies" value={String(stats.total)} tone="plum" />
        <StatCard icon={Clock} label="Pending / Shot Queue" value={String(stats.pending)} tone="amber" />
        <StatCard icon={Eye} label="Radiologist Review" value={String(stats.review)} tone="sky" />
        <StatCard icon={CheckCircle2} label="Reported" value={String(stats.reported)} tone="plum" />
      </div>

      {banner && (
        <div
          className={`mb-4 px-4 py-3 rounded-2xl border text-xs flex items-center justify-between gap-3 ${
            banner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-coral/10 border-coral/25 text-coral'
          }`}
        >
          <span className="flex items-center gap-2 font-medium">
            {banner.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            {banner.text}
          </span>
          <button type="button" onClick={() => setBanner(null)} className="text-[11px] font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-5">
        <Tabs
          value={statusFilter}
          onChange={setStatusFilter}
          size="sm"
          className="mb-0"
          tabs={[
            { key: 'all', label: 'All', count: studies.length },
            { key: 'Ordered', label: 'Ordered', count: studies.filter((s) => s.status === 'Ordered').length },
            { key: 'X-Ray Taken', label: 'X-Ray Taken', count: studies.filter((s) => s.status === 'X-Ray Taken').length },
            { key: 'Radiologist Review', label: 'Review', count: stats.review },
            { key: 'Reported', label: 'Reported', count: stats.reported },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <Search className="w-3.5 h-3.5 text-ink/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search patient, region, #..."
              className="pl-8 h-9 text-xs"
            />
          </div>
          {studiesWithImages.length >= 2 && (
            <Button variant="outline" size="sm" onClick={openComparePicker} icon={Columns2}>
              Compare X-Rays
            </Button>
          )}
          {canEdit && (
            <Button size="sm" onClick={openNew} icon={Plus}>
              New X-Ray Study
            </Button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card className="p-8">
          <EmptyState
            icon={ScanLine}
            title="No X-ray studies found"
            hint="Create a new X-Ray study to upload digital radiographs or .dcm DICOM files, run measurements, and generate Radiology PDF reports."
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {filtered.map((study) => {
            const pet = petById(study.petId);
            const owner = ownerById(study.ownerId || pet?.ownerId || '');
            const stepNext = nextWorkflowStatus(study.status);
            const exposure = [study.kvp ? `${study.kvp} kVp` : '', study.mas ? `${study.mas} mAs` : ''].filter(Boolean).join(' / ');
            const hasDicom = (study.images || []).some((im) => im.isDicom);

            return (
              <Card key={study.id} className="p-5 space-y-4">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-plum bg-lilac px-2.5 py-0.5 rounded-lg">
                        {study.studyNumber}
                      </span>
                      <span className="text-sm font-semibold text-ink">
                        {pet?.name || 'Patient'}
                      </span>
                      {owner?.name && (
                        <span className="text-xs text-ink/55">({owner.name})</span>
                      )}
                      <Badge status={study.status} />
                      <span className={`text-[10.5px] font-semibold px-2 py-0.5 rounded-full border ${priorityTone(study.priority)}`}>
                        {study.priority}
                      </span>
                      {hasDicom && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sky-100 text-sky-700 border border-sky-200">
                          DICOM
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink/65">
                      <span><strong>Region:</strong> {study.bodyRegion}</span>
                      <span><strong>View:</strong> {study.projection}</span>
                      <span><strong>Modality:</strong> {study.studyType}</span>
                      {exposure && <span><strong>Exposure:</strong> {exposure}</span>}
                      {study.contrastUsed && (
                        <span className="text-amber-700 font-medium">Contrast: {study.contrastAgent || 'Yes'}</span>
                      )}
                      <span><strong>Date:</strong> {study.studyDate ? formatDate(study.studyDate, settings) : '—'}</span>
                      {study.cost > 0 && <span><strong>Fee:</strong> {fmtMoney(study.cost)}</span>}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {stepNext && canEdit && (
                      <Button
                        size="sm"
                        variant="soft"
                        onClick={() => handleAdvanceStatus(study, stepNext.next)}
                      >
                        <FileCheck className="w-3.5 h-3.5" /> {stepNext.label}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={pdfBusyId === study.id}
                      onClick={() => handleDownloadPdf(study)}
                    >
                      <Download className="w-3.5 h-3.5 text-plum" />
                      {pdfBusyId === study.id ? 'Generating...' : 'PDF Report'}
                    </Button>
                    {hospital?.features?.whatsapp !== false && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={waBusyId === study.id}
                        onClick={() => handleSendWhatsapp(study)}
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                        {waBusyId === study.id ? 'Sending...' : study.whatsappSentAt ? 'Resend WA' : 'WhatsApp'}
                      </Button>
                    )}
                    {canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(study)}
                          className="w-8 h-8 rounded-xl border border-line hover:bg-canvas flex items-center justify-center text-ink/60 hover:text-ink"
                          title="Edit X-Ray Study"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(study)}
                          className="w-8 h-8 rounded-xl border border-line hover:bg-coral/10 flex items-center justify-center text-ink/50 hover:text-coral"
                          title="Delete X-Ray Study"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Scans Gallery */}
                {(study.images || []).length > 0 && (
                  <div className="pt-1">
                    <ImagingGalleryGrid
                      items={study.images.map((im) => ({
                        ...im,
                        projection: im.projection || study.projection,
                      }))}
                      onSaveAnnotatedImage={(idx, dataUrl, count) =>
                        handleSaveAnnotatedOnCard(study, idx, dataUrl, count)
                      }
                    />
                  </div>
                )}

                {/* Clinical Findings & Impression Summary */}
                {(study.clinicalHistory || study.findings || study.impression) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-line/70 text-xs">
                    {(study.clinicalHistory || study.findings) && (
                      <div className="p-3 rounded-xl bg-canvas/55 border border-line/60 space-y-1">
                        {study.clinicalHistory && (
                          <div className="text-ink/70">
                            <span className="font-semibold text-ink">Indication:</span> {study.clinicalHistory}
                          </div>
                        )}
                        {study.findings && (
                          <div className="text-ink/80 whitespace-pre-line">
                            <span className="font-semibold text-ink block mb-0.5">Findings:</span>
                            {study.findings}
                          </div>
                        )}
                      </div>
                    )}
                    {study.impression && (
                      <div className="p-3 rounded-xl bg-lilac/35 border border-plum/15 space-y-1">
                        <div className="font-semibold text-plum flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5" /> Radiologist Impression
                        </div>
                        <div className="text-ink/85 whitespace-pre-line">{study.impression}</div>
                        {study.recommendations && (
                          <div className="text-[11px] text-ink/60 pt-1">
                            <strong>Plan:</strong> {study.recommendations}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* New / Edit X-Ray Study Modal */}
      <Modal
        open={open}
        onClose={() => { setOpen(false); setEditing(null); }}
        title={editing ? `Edit X-Ray Study · ${editing.studyNumber}` : 'New X-Ray / Radiology Study'}
        wide
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label={isHuman ? 'Patient' : 'Pet / Patient'}>
              <Select value={form.petId} onChange={(e) => set('petId', e.target.value)}>
                <option value="">Select...</option>
                {pets.map((p) => {
                  const own = ownerById(p.ownerId);
                  return (
                    <option key={p.id} value={p.id}>
                      {p.name}{own?.name ? ` (${own.name})` : ''}
                    </option>
                  );
                })}
              </Select>
            </Field>
            <Field label="Modality">
              <Select value={form.studyType} onChange={(e) => set('studyType', e.target.value as XrayStudy['studyType'])}>
                {STUDY_TYPES.map((t) => <option key={t}>{t}</option>)}
              </Select>
            </Field>
            <Field label="Priority">
              <Select value={form.priority} onChange={(e) => set('priority', e.target.value as XrayStudy['priority'])}>
                {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
              </Select>
            </Field>
          </div>

          <div className="space-y-1.5">
            <Field label="Body Region / Anatomical Area">
              <Input
                value={form.bodyRegion}
                onChange={(e) => set('bodyRegion', e.target.value)}
                placeholder={isHuman ? 'e.g. Chest / Thorax, Knee, Lumbar Spine' : 'e.g. Thorax / Chest, Pelvis / Hip, Stifle'}
              />
            </Field>
            <div className="flex flex-wrap gap-1.5">
              {regionChoices.map((reg) => (
                <button
                  key={reg}
                  type="button"
                  onClick={() => set('bodyRegion', reg)}
                  className={`px-2 py-0.5 rounded-full text-[11px] font-medium border transition-colors ${
                    form.bodyRegion === reg
                      ? 'bg-plum text-white border-plum'
                      : 'bg-canvas text-ink/65 border-line hover:border-plum/40'
                  }`}
                >
                  {reg}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Field label="Projection / View">
              <Select value={projectionChoices.includes(form.projection) ? form.projection : '__custom'} onChange={(e) => {
                if (e.target.value !== '__custom') set('projection', e.target.value);
              }}>
                {projectionChoices.map((pr) => <option key={pr} value={pr}>{pr}</option>)}
                {!projectionChoices.includes(form.projection) && (
                  <option value="__custom">{form.projection || 'Custom'}</option>
                )}
              </Select>
            </Field>
            <Field label="kVp (Exposure)">
              <Input value={form.kvp} onChange={(e) => set('kvp', e.target.value)} placeholder="e.g. 68" />
            </Field>
            <Field label="mAs (Exposure)">
              <Input value={form.mas} onChange={(e) => set('mas', e.target.value)} placeholder="e.g. 4.5" />
            </Field>
            <Field label="Workflow Status">
              <Select value={form.status} onChange={(e) => set('status', e.target.value as XrayStudy['status'])}>
                {STATUSES.map((s) => <option key={s}>{s}</option>)}
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Field label="Ordered By">
              <Select value={form.orderedBy} onChange={(e) => set('orderedBy', e.target.value)}>
                <option value="">Select clinician</option>
                {doctorNames.map((n) => <option key={n} value={n}>{n}</option>)}
              </Select>
            </Field>
            <Field label="Radiographer / Tech">
              <Select value={form.technician} onChange={(e) => set('technician', e.target.value)}>
                <option value="">Select technician</option>
                {techNames.map((n) => <option key={n} value={n}>{n}</option>)}
              </Select>
            </Field>
            <Field label="Study Date">
              <DatePicker value={form.studyDate} onChange={(e) => set('studyDate', e.target.value)} allowPast />
            </Field>
            <Field label="Fee">
              <NumberInput value={String(form.cost)} onChange={(e) => set('cost', parseFloat(e.target.value) || 0)} />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <Field label="Reporting Radiologist / Doctor">
              <Input value={form.radiologist} onChange={(e) => set('radiologist', e.target.value)} placeholder="Dr. Name" />
            </Field>
            <Field label="Radiologist Qualification">
              <Input value={form.radiologistQualification} onChange={(e) => set('radiologistQualification', e.target.value)} placeholder="e.g. M.V.Sc / MD Radiology" />
            </Field>
            {branchEnabled && (
              <Field label="Branch">
                <Select value={form.branch} onChange={(e) => set('branch', e.target.value)}>
                  {branchNames.map((b) => <option key={b} value={b}>{b}</option>)}
                </Select>
              </Field>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Checkbox checked={form.contrastUsed} onChange={(e) => set('contrastUsed', e.target.checked)} label="Contrast Study Used" />
            {form.contrastUsed && (
              <Input
                value={form.contrastAgent}
                onChange={(e) => set('contrastAgent', e.target.value)}
                placeholder="Contrast agent (e.g. Iohexol / Barium sulfate)"
                className="flex-1 min-w-[220px]"
              />
            )}
          </div>

          {/* X-Ray & DICOM Uploader */}
          <div className="p-3.5 rounded-2xl border border-ink/[0.08] bg-canvas/40">
            <ImagingUploader
              label="X-Ray Images & DICOM (.dcm) Files"
              allowPdf
              allowDicom
              items={form.images}
              onDicomMetaExtracted={handleDicomMetaExtracted}
              onChange={(next) =>
                set('images', next.map((n) => ({
                  ...n,
                  projection: n.projection || form.projection,
                })))
              }
            />
          </div>

          <Field label="Clinical Indication / History">
            <Input
              value={form.clinicalHistory}
              onChange={(e) => set('clinicalHistory', e.target.value)}
              placeholder="e.g. Persistent cough / limping after trauma / pre-op staging"
            />
          </Field>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div>
              <div className="text-xs font-semibold text-ink">Radiographic Report &amp; Smart Imaging Assistant</div>
              <div className="text-[11px] text-ink/50">
                Automatically checks radiograph exposure, symmetry, and film markers, then drafts structured findings for doctor review.
              </div>
            </div>
            <Button type="button" size="sm" variant="soft" disabled={aiBusy} onClick={handleGenerateAiDraft}>
              <Sparkles className="w-3.5 h-3.5" />
              {aiBusy ? 'Analyzing...' : 'Analyze & Draft Report'}
            </Button>
          </div>

          {imagingAnalysis?.metrics && (
            <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-200 text-[11px] space-y-1.5">
              <div className="font-semibold text-sky-900">Automated Image Screening Results</div>
              <div className="flex flex-wrap gap-2 text-sky-800">
                <span className="px-2 py-0.5 rounded-md bg-white border border-sky-200">
                  <strong>Exposure:</strong> {imagingAnalysis.metrics.exposureStatus}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white border border-sky-200">
                  <strong>Sharpness:</strong> {imagingAnalysis.metrics.sharpnessStatus}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white border border-sky-200">
                  <strong>L/R Symmetry:</strong> {imagingAnalysis.metrics.asymmetryPct}% diff
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white border border-sky-200">
                  <strong>High Radiopacity:</strong> {imagingAnalysis.metrics.denseHighlightPct}%
                </span>
                {imagingAnalysis.ocrMarkers?.laterality && imagingAnalysis.ocrMarkers.laterality.length > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-white border border-sky-200">
                    <strong>Film Markers:</strong> {imagingAnalysis.ocrMarkers.laterality.join(', ')}
                  </span>
                )}
                {imagingAnalysis.ocrMarkers?.views && imagingAnalysis.ocrMarkers.views.length > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-white border border-sky-200">
                    <strong>Detected View:</strong> {imagingAnalysis.ocrMarkers.views.join(', ')}
                  </span>
                )}
              </div>
            </div>
          )}

          <Field label="Radiographic Findings">
            <Textarea
              rows={5}
              value={form.findings}
              onChange={(e) => set('findings', e.target.value)}
              placeholder="Document tracheal, cardiopulmonary, visceral, or osseous findings..."
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Radiologist Impression / Conclusion">
              <Textarea
                rows={3}
                value={form.impression}
                onChange={(e) => set('impression', e.target.value)}
                placeholder="Primary diagnostic impression..."
              />
            </Field>
            <Field label="Follow-Up Recommendations">
              <Textarea
                rows={3}
                value={form.recommendations}
                onChange={(e) => set('recommendations', e.target.value)}
                placeholder="e.g. Repeat radiograph in 4 weeks to assess callus formation"
              />
            </Field>
          </div>

          {formError && <p className="text-xs text-coral font-medium">{formError}</p>}

          <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-line">
            <Button variant="ghost" onClick={() => { setOpen(false); setEditing(null); }}>Cancel</Button>
            <Button variant="outline" disabled={busy} onClick={() => saveStudy(true)}>
              <Download className="w-3.5 h-3.5" /> Save &amp; PDF
            </Button>
            <Button disabled={busy} onClick={() => saveStudy(false)}>
              {busy ? 'Saving...' : editing ? 'Save Changes' : 'Save X-Ray Study'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Compare 2 X-Ray Studies Picker */}
      <Modal
        open={comparePickerOpen}
        onClose={() => setComparePickerOpen(false)}
        title="Compare Two X-Ray Studies Side-by-Side"
      >
        <div className="space-y-4">
          <p className="text-xs text-ink/60">
            Select two studies with uploaded X-Ray images (such as Pre-Op vs Post-Op or Baseline vs Follow-Up) to view side-by-side.
          </p>
          <Field label="Study A (Left)">
            <Select value={compareIdA} onChange={(e) => setCompareIdA(e.target.value)}>
              {studiesWithImages.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.studyNumber} · {petById(s.petId)?.name || 'Patient'} · {s.bodyRegion} ({s.studyDate})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Study B (Right)">
            <Select value={compareIdB} onChange={(e) => setCompareIdB(e.target.value)}>
              {studiesWithImages.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.studyNumber} · {petById(s.petId)?.name || 'Patient'} · {s.bodyRegion} ({s.studyDate})
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setComparePickerOpen(false)}>Cancel</Button>
            <Button onClick={launchSideBySideCompare} icon={Columns2}>Open Comparison Viewer</Button>
          </div>
        </div>
      </Modal>

      {compareItems && (
        <ImagingLightbox
          items={compareItems}
          index={compareIdx}
          onClose={() => { setCompareItems(null); setCompareIdx(null); }}
          onIndexChange={setCompareIdx}
        />
      )}
    </Shell>
  );
}
