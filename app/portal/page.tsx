'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { jsPDF } from 'jspdf';
import {
  LayoutDashboard, CalendarDays, PawPrint, FileText, Award, Plus,
  Clock, ShieldAlert, FileDown, CheckCircle2, AlertCircle, Edit2,
  Stethoscope, CalendarPlus, Download, ScanLine,
} from 'lucide-react';
import {
  Card, Badge, Button, EmptyState, Modal, Field, Input, Select, DateInput, NumberInput, Textarea, StatCard,
} from '../components/ui';
import { ImagingGalleryGrid } from '../components/imaging-gallery';
import { buildXrayReportPdf } from '../lib/xray-pdf';
import PortalShell, { type PortalNavItem } from '../components/PortalShell';
import { authFetch, changePassword, logout, useAuth } from '../lib/auth';
import { type HospitalProfile } from '../lib/hospital';
import { useSettings, formatDate } from '../lib/settings';
import { buildPrescriptionPdf } from '../lib/prescription-pdf';
import { downloadPatientHistoryPdf } from '../lib/patient-history-pdf';
import { drawPdfBrandFooter, drawPdfClinicLogo, resolvePdfBrand } from '../lib/pdf-brand';
import { createReportPdf } from '../lib/report-pdf';
import type { ReportDraft, SavedReport } from '../lib/report-types';
import { createCertificatePdf } from '../lib/certificate-pdf';
import { DEFAULT_LETTERHEAD, type LetterheadSettings, type SavedCertificate } from '../lib/certificate-templates';
import type {
  Appointment, DB, LabTest, Owner, Pet, Prescription, XrayStudy,
} from '../lib/api';

type PortalReport = DB['reports'][number];
type PortalCertificate = DB['certificates'][number];

type PortalTab = 'dashboard' | 'appointments' | 'pets' | 'reports' | 'certificates';

type SlotEntry = {
  time: string;
  status: 'available' | 'booked' | 'past';
};

type PortalDoctor = {
  id: string;
  name: string;
  role: string;
  branch?: string;
};

type PortalData = {
  owner: Owner & { customerId?: string };
  hospital: HospitalProfile;
  bookingConfig: { enabled: boolean; slotTimes: string[] };
  today: string;
  nowHHMM: string;
  pets: Pet[];
  appointments: Appointment[];
  prescriptions: Prescription[];
  labTests: LabTest[];
  reports: PortalReport[];
  certificates: PortalCertificate[];
  xrays?: XrayStudy[];
  doctors: PortalDoctor[];
};

const speciesOptions = ['Dog', 'Cat', 'Rabbit', 'Bird', 'Reptile', 'Other'];
const dietOptions = ['Standard', 'Hypoallergenic', 'Prescription Renal', 'Senior', 'Puppy/Kitten', 'Raw', 'Vegetarian'];
const serviceOptions = [
  'General Consultation',
  'Vaccination',
  'Follow-up Consultation',
  'Skin & Allergy Check',
  'Dental Checkup',
  'Diagnostic Lab Sample',
  'Surgery Consultation',
];

function emptyPetForm() {
  return {
    id: '',
    name: '',
    species: 'Dog',
    breed: '',
    gender: 'Male' as Pet['gender'],
    color: '',
    birthDate: '',
    weightKg: '',
    sterilized: false,
    dietType: 'Standard',
    microchipNumber: '',
    allergies: '',
    conditions: '',
    notes: '',
  };
}

function apptTone(status: Appointment['status']): 'plum' | 'emerald' | 'amber' | 'coral' | 'slate' {
  switch (status) {
    case 'Completed': return 'emerald';
    case 'Cancelled':
    case 'No-show': return 'slate';
    case 'Checked-in':
    case 'In consultation': return 'amber';
    default: return 'plum';
  }
}

export default function PatientPortalPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { settings } = useSettings();

  const [tab, setTab] = useState<PortalTab>('dashboard');
  const [data, setData] = useState<PortalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Book appointment modal state
  const [bookOpen, setBookOpen] = useState(false);
  const [bookPetId, setBookPetId] = useState('');
  const [bookService, setBookService] = useState(serviceOptions[0]);
  const [bookVet, setBookVet] = useState('');
  const [bookDate, setBookDate] = useState('');
  const [bookTime, setBookTime] = useState('');
  const [bookReason, setBookReason] = useState('');
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slots, setSlots] = useState<SlotEntry[]>([]);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookErr, setBookErr] = useState('');

  // Pet add / edit modal state
  const [petModalOpen, setPetModalOpen] = useState(false);
  const [petForm, setPetForm] = useState(emptyPetForm);
  const [petSaving, setPetSaving] = useState(false);
  const [petErr, setPetErr] = useState('');

  // Change password modal
  const [pwOpen, setPwOpen] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');
  const [downloadingId, setDownloadingId] = useState('');

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const triggerDataUrlDownload = (dataUrl: string, filename: string) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleDownloadLabTest = (lab: LabTest) => {
    if (!data) return;
    const petRec = data.pets.find((p) => p.id === lab.petId);
    const brand = resolvePdfBrand(data.hospital, settings);
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pw = doc.internal.pageSize.getWidth();
    let y = 36;

    drawPdfClinicLogo(doc, brand, 36, y, 48);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(...brand.plum);
    doc.text(brand.clinicName, 96, y + 16);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(90, 90, 105);
    if (brand.clinicAddress) doc.text(doc.splitTextToSize(brand.clinicAddress, pw - 140).slice(0, 2), 96, y + 30);
    const contact = [brand.clinicPhone ? `Ph: ${brand.clinicPhone}` : '', brand.clinicEmail].filter(Boolean).join(' | ');
    if (contact) doc.text(contact, 96, y + 50);

    y += 66;
    doc.setDrawColor(...brand.line);
    doc.line(36, y, pw - 36, y);
    y += 18;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...brand.ink);
    doc.text(`LABORATORY REPORT: ${lab.testName} (${lab.testCategory})`, 36, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`${lab.testNumber || 'LAB'} | Date: ${lab.dateOrdered || '—'}`, pw - 36, y, { align: 'right' });
    y += 18;

    doc.setFillColor(...brand.softTint);
    doc.setDrawColor(...brand.line);
    doc.roundedRect(36, y, pw - 72, 40, 5, 5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...brand.plum);
    doc.text(`${isHuman ? 'Patient' : 'Pet'}: ${petRec?.name || '—'}   |   Owner: ${data.owner.name}   |   Status: ${lab.status}`, 48, y + 24);
    y += 56;

    doc.setFillColor(...brand.plum);
    doc.rect(36, y, pw - 72, 20, 'F');
    doc.setFontSize(8.5);
    doc.setTextColor(255, 255, 255);
    doc.text('Parameter', 44, y + 13);
    doc.text('Result', 240, y + 13);
    doc.text('Unit', 320, y + 13);
    doc.text('Ref. Range', 390, y + 13);
    doc.text('Flag', 505, y + 13);
    y += 24;

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...brand.ink);
    (lab.results || []).forEach((r) => {
      if (y > 760) { doc.addPage(); y = 40; }
      doc.text(r.name || '—', 44, y);
      doc.text(String(r.value || '—'), 240, y);
      doc.text(r.unit || '—', 320, y);
      doc.text(r.refRange || '—', 390, y);
      doc.text(r.flag || 'Normal', 505, y);
      doc.setDrawColor(...brand.line);
      doc.line(36, y + 6, pw - 36, y + 6);
      y += 18;
    });

    if (lab.impression || lab.interpretation) {
      y += 10;
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...brand.plum);
      doc.text('Clinical Interpretation:', 36, y);
      y += 14;
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...brand.ink);
      doc.text(doc.splitTextToSize(lab.impression || lab.interpretation || '', pw - 72), 36, y);
    }

    drawPdfBrandFooter(doc, 36);
    doc.save(`${(lab.testNumber || lab.testName || 'lab-report').replace(/[^a-z0-9_-]+/gi, '-').toLowerCase()}.pdf`);
  };

  const handleDownloadDiagnosticReport = async (report: PortalReport) => {
    if (!data) return;
    setDownloadingId(report.id);
    setError('');
    try {
      const full = (await authFetch(`/portal/reports/${report.id}`)) as SavedReport;
      if (full.analytes && full.analytes.length > 0) {
        const petRec = full.petSnapshot || data.pets.find((p) => p.id === full.petId) || {
          id: full.petId, name: 'Pet', species: '', breed: '', gender: '', birthDate: '', weightKg: 0,
        };
        const ownerRec = full.ownerSnapshot || data.owner;
        const draft: ReportDraft = {
          reportType: full.reportType,
          otherTestType: full.otherTestType,
          interpretation: full.interpretation,
          title: full.title || `${petRec.name}-${full.reportType}`,
          isHuman: isHuman || petRec.species === 'Human',
          clinicName: data.hospital?.name,
          owner: ownerRec,
          pet: petRec,
          patientDetails: full.patientDetails || {
            sampleNo: '', date: data.today, ageGender: '', registeredOn: '', sampleType: '',
            referredBy: '',
            doctorName: data.hospital?.adminName || (isHuman ? 'Attending Physician' : 'Attending Doctor'),
            doctorPosition: data.hospital?.doctorQualification || '',
            uhid: '',
          },
          analytes: full.analytes || [],
          logoDataUrl: full.logoData || data.hospital.logoDataUrl || undefined,
        };
        const blob = createReportPdf(draft);
        triggerBlobDownload(blob, `${(full.title || full.reportType || 'report').replace(/[^a-z0-9_-]+/gi, '-').toLowerCase()}.pdf`);
      } else if (full.pdfData) {
        triggerDataUrlDownload(full.pdfData, `${(full.title || full.reportType || 'report').replace(/[^a-z0-9_-]+/gi, '-').toLowerCase()}.pdf`);
      } else {
        throw new Error('No downloadable PDF data available for this report.');
      }
    } catch (err) {
      setError((err as Error).message || 'Could not download the report PDF.');
    } finally {
      setDownloadingId('');
    }
  };

  const handleDownloadXrayReport = async (study: XrayStudy) => {
    if (!data) return;
    setDownloadingId(study.id);
    setError('');
    try {
      const full = (await authFetch(`/portal/xrays/${study.id}`)) as XrayStudy;
      const petRec = data.pets.find((p) => p.id === (full.petId || study.petId));
      const out = buildXrayReportPdf({
        study: full,
        pet: petRec,
        owner: data.owner,
        hospital: data.hospital,
        settings,
      });
      triggerBlobDownload(out.blob, out.filename);
    } catch (err) {
      setError((err as Error).message || 'Could not download the X-Ray report PDF.');
    } finally {
      setDownloadingId('');
    }
  };

  const handleDownloadCertificate = async (cert: PortalCertificate) => {
    if (!data) return;
    setDownloadingId(cert.id);
    setError('');
    try {
      const full = (await authFetch(`/portal/certificates/${cert.id}`)) as SavedCertificate & { letterhead?: LetterheadSettings | null };
      const filename = `${(cert.certificateNo || cert.certificateType || 'certificate').replace(/[^a-z0-9_-]+/gi, '-').toLowerCase()}.pdf`;
      if (full.pdfData) {
        triggerDataUrlDownload(full.pdfData, filename);
      } else {
        const lh: LetterheadSettings = {
          ...DEFAULT_LETTERHEAD,
          ...(full.letterhead || {}),
          clinicName: full.letterhead?.clinicName || data.hospital.name,
          address: full.letterhead?.address || data.hospital.address,
          phone: full.letterhead?.phone || data.hospital.phone,
          email: full.letterhead?.email || data.hospital.email,
          doctorName: full.letterhead?.doctorName || data.hospital.adminName || DEFAULT_LETTERHEAD.doctorName,
          doctorPosition: full.letterhead?.doctorPosition || data.hospital.doctorQualification || DEFAULT_LETTERHEAD.doctorPosition,
          logoDataUrl: full.letterhead?.logoDataUrl || data.hospital.logoDataUrl || DEFAULT_LETTERHEAD.logoDataUrl,
        };
        const blob = createCertificatePdf(full, lh, full.includeHeader !== false);
        triggerBlobDownload(blob, filename);
      }
    } catch (err) {
      setError((err as Error).message || 'Could not download the certificate PDF.');
    } finally {
      setDownloadingId('');
    }
  };

  const loadPortal = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = (await authFetch('/portal/me')) as PortalData;
      setData(res);
      if (res.pets.length > 0) {
        setBookPetId((prev) => prev || res.pets[0].id);
      }
      setBookDate((prev) => prev || res.today);
    } catch (err) {
      setError((err as Error).message || 'Could not load your patient portal.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/login');
      return;
    }
    if (user.isRootSuperAdmin) {
      router.replace('/superadmin');
      return;
    }
    if (user.accountType !== 'patient' && user.role !== 'Pet Owner') {
      router.replace('/');
      return;
    }
    loadPortal();
  }, [authLoading, user, router, loadPortal]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const fetchSlotsForDate = useCallback(async (dateStr: string) => {
    if (!dateStr) return;
    setSlotsLoading(true);
    setBookErr('');
    try {
      const res = await authFetch(`/portal/slots?date=${encodeURIComponent(dateStr)}`);
      setSlots(Array.isArray(res?.slots) ? res.slots : []);
      setBookTime((prev) => {
        const stillOpen = (res?.slots || []).some((s: SlotEntry) => s.time === prev && s.status === 'available');
        if (stillOpen) return prev;
        const firstOpen = (res?.slots || []).find((s: SlotEntry) => s.status === 'available');
        return firstOpen ? firstOpen.time : '';
      });
    } catch (err) {
      setSlots([]);
      setBookTime('');
      setBookErr((err as Error).message || 'Unable to load slots for that date.');
    } finally {
      setSlotsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (bookOpen && bookDate) {
      fetchSlotsForDate(bookDate);
    }
  }, [bookOpen, bookDate, fetchSlotsForDate]);

  const openBookModal = (preselectPetId?: string) => {
    if (!data) return;
    setBookErr('');
    setBookPetId(preselectPetId || data.pets[0]?.id || '');
    setBookService(serviceOptions[0]);
    setBookVet(data.doctors[0]?.name || '');
    setBookDate(data.today);
    setBookTime('');
    setBookReason('');
    setBookOpen(true);
  };

  const openNewPetModal = () => {
    setPetErr('');
    setPetForm(emptyPetForm());
    setPetModalOpen(true);
  };

  const openEditPetModal = (p: Pet) => {
    setPetErr('');
    setPetForm({
      id: p.id,
      name: p.name || '',
      species: p.species || 'Dog',
      breed: p.breed || '',
      gender: p.gender || 'Unknown',
      color: p.color || '',
      birthDate: p.birthDate || '',
      weightKg: p.weightKg ? String(p.weightKg) : '',
      sterilized: Boolean(p.sterilized),
      dietType: p.dietType || 'Standard',
      microchipNumber: p.microchipNumber || '',
      allergies: p.allergies || '',
      conditions: p.conditions || p.chronicDiseases || '',
      notes: p.notes || '',
    });
    setPetModalOpen(true);
  };

  const handleSavePet = async (e: React.FormEvent) => {
    e.preventDefault();
    setPetErr('');
    if (!petForm.name.trim()) {
      setPetErr('Please enter pet name.');
      return;
    }
    setPetSaving(true);
    try {
      const payload = {
        name: petForm.name.trim(),
        species: petForm.species,
        breed: petForm.breed.trim(),
        gender: petForm.gender,
        color: petForm.color.trim(),
        birthDate: petForm.birthDate,
        weightKg: petForm.weightKg ? Number(petForm.weightKg) : 0,
        sterilized: petForm.sterilized,
        dietType: petForm.dietType,
        microchipNumber: petForm.microchipNumber.trim(),
        allergies: petForm.allergies.trim(),
        conditions: petForm.conditions.trim(),
        notes: petForm.notes.trim(),
      };
      if (petForm.id) {
        await authFetch(`/portal/pets/${petForm.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setToast(`Updated ${payload.name} successfully.`);
      } else {
        await authFetch('/portal/pets', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setToast(`Added ${payload.name} to your profile.`);
      }
      setPetModalOpen(false);
      await loadPortal();
    } catch (err) {
      setPetErr((err as Error).message || 'Could not save pet.');
    } finally {
      setPetSaving(false);
    }
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookErr('');
    if (!bookPetId) {
      setBookErr('Please select a pet.');
      return;
    }
    if (!bookDate || (data && bookDate < data.today)) {
      setBookErr('Please select today or a future date.');
      return;
    }
    if (!bookTime) {
      setBookErr('Please select an available time slot.');
      return;
    }

    setBookingBusy(true);
    try {
      await authFetch('/portal/appointments', {
        method: 'POST',
        body: JSON.stringify({
          petId: bookPetId,
          date: bookDate,
          time: bookTime,
          service: bookService,
          vet: bookVet,
          reason: bookReason.trim(),
        }),
      });
      setBookOpen(false);
      setToast(`Appointment booked for ${formatDate(bookDate, settings)} at ${bookTime}.`);
      await loadPortal();
    } catch (err) {
      setBookErr((err as Error).message || 'Could not book that slot.');
    } finally {
      setBookingBusy(false);
    }
  };

  const handleCancelAppt = async (appt: Appointment) => {
    try {
      await authFetch(`/portal/appointments/${appt.id}/cancel`, { method: 'PATCH' });
      setToast('Appointment cancelled.');
      await loadPortal();
    } catch (err) {
      setError((err as Error).message || 'Could not cancel appointment.');
    }
  };

  const handlePasswordChange = async () => {
    setPwErr('');
    setPwSuccess('');
    if (newPw.length < 6) {
      setPwErr('New password must be at least 6 characters.');
      return;
    }
    try {
      await changePassword(currentPw, newPw);
      setPwSuccess('Password updated.');
      setCurrentPw('');
      setNewPw('');
      setTimeout(() => { setPwOpen(false); setPwSuccess(''); }, 1500);
    } catch (err) {
      setPwErr((err as Error).message);
    }
  };

  const scopedDbForPdf = useMemo<DB | null>(() => {
    if (!data) return null;
    return {
      owners: [data.owner],
      pets: data.pets,
      appointments: data.appointments,
      medRecords: [],
      medStock: [],
      invoices: [],
      expenses: [],
      staff: [],
      boarding: [],
      grooming: [],
      vaccinations: [],
      prescriptions: data.prescriptions,
      surgeries: [],
      labTests: data.labTests,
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
      reports: data.reports,
      certificates: data.certificates,
      xrays: data.xrays || [],
    };
  }, [data]);

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <div className="text-sm text-ink/55">Loading your patient portal...</div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <Card className="p-8 max-w-md w-full text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-coral mx-auto" />
          <div className="text-base font-bold text-ink">Unable to load Patient Portal</div>
          <p className="text-xs text-ink/60">{error || 'Please sign in again.'}</p>
          <div className="flex justify-center gap-2 pt-2">
            <Button size="sm" onClick={loadPortal}>Retry</Button>
            <Button size="sm" variant="outline" onClick={() => { logout(); router.replace('/login'); }}>Sign Out</Button>
          </div>
        </Card>
      </div>
    );
  }

  const { owner, hospital, pets, appointments, prescriptions, labTests, reports, certificates, today } = data;
  const xrays = data.xrays || [];
  const isHuman = hospital.clinicType === 'human';
  const petById = (id: string) => pets.find((p) => p.id === id);

  const upcomingAppts = appointments
    .filter((a) => a.date >= today && a.status !== 'Cancelled' && a.status !== 'No-show' && a.status !== 'Completed')
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  const pastAppts = appointments
    .filter((a) => a.date < today || ['Cancelled', 'No-show', 'Completed'].includes(a.status))
    .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));

  const navItems: PortalNavItem<PortalTab>[] = [
    { id: 'dashboard', label: 'Dashboard', section: 'Overview', icon: LayoutDashboard },
    { id: 'appointments', label: 'Appointments & Book', section: 'Care & Visits', icon: CalendarDays, badge: upcomingAppts.length },
    { id: 'pets', label: isHuman ? 'Patient Profile' : 'My Pets', section: 'Care & Visits', icon: PawPrint, badge: pets.length },
    { id: 'reports', label: 'Reports & Rx', section: 'Medical Records', icon: FileText, badge: labTests.length + reports.length + xrays.length + prescriptions.length },
    { id: 'certificates', label: 'Certificates', section: 'Medical Records', icon: Award, badge: certificates.length },
  ];

  const sectionMeta: Record<PortalTab, { title: string; subtitle: string }> = {
    dashboard: {
      title: 'Dashboard',
      subtitle: isHuman ? 'Overview of your upcoming visits, health summary, and clinical files.' : 'Overview of upcoming visits, pet health alerts, and clinical records.',
    },
    appointments: {
      title: 'Appointments & Booking',
      subtitle: 'Book open clinic slots or track your upcoming and past consultations.',
    },
    pets: {
      title: isHuman ? 'Patient Profile' : 'My Registered Pets',
      subtitle: 'Manage profiles, allergies, medical conditions, and history PDFs.',
    },
    reports: {
      title: 'Reports & Prescriptions',
      subtitle: 'Access diagnostic lab reports and prescriptions with PDF downloads.',
    },
    certificates: {
      title: 'Issued Certificates',
      subtitle: 'Download official medical and vaccination certificates.',
    },
  };

  return (
    <PortalShell
      items={navItems}
      activeId={tab}
      onSelect={setTab}
      title={sectionMeta[tab].title}
      subtitle={sectionMeta[tab].subtitle}
      hospital={hospital}
      owner={owner}
      onPasswordChange={() => setPwOpen(true)}
      onLogout={() => { logout(); router.replace('/login'); }}
      headerActions={
        <>
          {!isHuman && (
            <Button size="sm" variant="outline" onClick={openNewPetModal}>
              <Plus className="w-3.5 h-3.5" /> Add Pet
            </Button>
          )}
          <Button size="sm" onClick={() => openBookModal()} disabled={!data.bookingConfig.enabled}>
            <CalendarPlus className="w-3.5 h-3.5" /> Book Appointment
          </Button>
        </>
      }
    >
      {toast && (
        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 text-xs font-medium text-coral bg-coral/10 border border-coral/25 rounded-xl px-4 py-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ── DASHBOARD SECTION ── */}
      {tab === 'dashboard' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard icon={PawPrint} label={isHuman ? 'Profiles' : 'My Pets'} value={pets.length} sub="registered" tone="plum" />
            <StatCard icon={CalendarDays} label="Upcoming Visits" value={upcomingAppts.length} sub="scheduled" tone="sky" />
            <StatCard icon={FileText} label="Reports & Rx" value={labTests.length + reports.length + xrays.length + prescriptions.length} sub="clinical files" tone="coral" />
            <StatCard icon={Award} label="Certificates" value={certificates.length} sub="issued" tone="amber" />
          </div>

          <div className="space-y-5">
            {/* Next Appointments */}
            <Card className="overflow-hidden p-0">
              <div className="px-5 py-3 border-b border-line flex items-center justify-between">
                <h2 className="text-sm font-bold text-ink">Upcoming Appointments</h2>
                <Button size="sm" variant="ghost" onClick={() => setTab('appointments')}>View All</Button>
              </div>
              {upcomingAppts.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={CalendarDays}
                    title="No upcoming appointments"
                    action={
                      data.bookingConfig.enabled ? (
                        <Button size="sm" onClick={() => openBookModal()}>
                          <CalendarPlus className="w-3.5 h-3.5" /> Book Now
                        </Button>
                      ) : undefined
                    }
                  />
                </div>
              ) : (
                <>
                  {/* Mobile Cards (< md) */}
                  <div className="md:hidden divide-y divide-line">
                    {upcomingAppts.slice(0, 5).map((a) => {
                      const p = petById(a.petId);
                      return (
                        <div key={a.id} className="p-4 space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-semibold text-sm text-ink">{formatDate(a.date, settings)}</div>
                              <div className="text-xs font-semibold text-plum mt-0.5">{a.time || '—'}</div>
                            </div>
                            <Badge status={a.status} />
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div className="bg-canvas/50 p-2 rounded-lg border border-line/50">
                              <span className="text-ink/40 text-[10px] block uppercase font-medium">{isHuman ? 'Patient' : 'Pet'}</span>
                              <span className="font-medium text-ink/85 truncate block">{p?.name || 'Pet'}</span>
                            </div>
                            <div className="bg-canvas/50 p-2 rounded-lg border border-line/50">
                              <span className="text-ink/40 text-[10px] block uppercase font-medium">Doctor</span>
                              <span className="font-medium text-ink/80 truncate block">{a.vet || 'Assigned Doctor'}</span>
                            </div>
                          </div>
                          <div className="bg-canvas/60 px-2.5 py-2 rounded-lg border border-line/50 text-xs flex items-center justify-between gap-2">
                            <span className="text-ink/50 font-medium">Service:</span>
                            <span className="font-semibold text-ink truncate">{a.service || 'Consultation'}</span>
                          </div>
                          {a.status === 'Scheduled' && (
                            <div className="flex justify-end pt-1">
                              <Button size="sm" variant="ghost" onClick={() => handleCancelAppt(a)} className="text-coral">
                                Cancel
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Table (>= md) */}
                  <div className="overflow-x-auto hidden md:block">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-line bg-canvas/60 text-left text-[11px] font-semibold uppercase tracking-wide text-ink/55">
                          <th className="py-2.5 px-4">Date &amp; Slot</th>
                          <th className="py-2.5 px-3">{isHuman ? 'Patient' : 'Pet'}</th>
                          <th className="py-2.5 px-3">Service</th>
                          <th className="py-2.5 px-3">Doctor</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {upcomingAppts.slice(0, 5).map((a) => {
                          const p = petById(a.petId);
                          return (
                            <tr key={a.id} className="hover:bg-canvas/50">
                              <td className="py-3 px-4 whitespace-nowrap">
                                <span className="font-semibold text-ink">{formatDate(a.date, settings)}</span>
                                <span className="ml-2 text-xs font-semibold text-plum">{a.time}</span>
                              </td>
                              <td className="py-3 px-3 font-medium text-ink">{p?.name || 'Pet'}</td>
                              <td className="py-3 px-3 text-xs text-ink/80">{a.service || 'Consultation'}</td>
                              <td className="py-3 px-3 text-xs text-ink/60">{a.vet || 'Assigned Doctor'}</td>
                              <td className="py-3 px-3"><Badge status={a.status} /></td>
                              <td className="py-3 px-4 text-right">
                                {a.status === 'Scheduled' && (
                                  <Button size="sm" variant="ghost" onClick={() => handleCancelAppt(a)} className="text-coral">
                                    Cancel
                                  </Button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </Card>

            {/* My Pets & Allergy Summary */}
            <Card className="overflow-hidden p-0">
              <div className="px-5 py-3 border-b border-line flex items-center justify-between">
                <h2 className="text-sm font-bold text-ink">{isHuman ? 'Patient Summary' : 'My Pets & Health Alerts'}</h2>
                {!isHuman && (
                  <Button size="sm" variant="ghost" onClick={openNewPetModal}>+ Add Pet</Button>
                )}
              </div>
              {pets.length === 0 ? (
                <div className="p-6"><EmptyState icon={PawPrint} title="No pets registered yet" /></div>
              ) : (
                <>
                  {/* Mobile Cards (< md) */}
                  <div className="md:hidden divide-y divide-line">
                    {pets.map((p) => {
                      const hasAllergy = p.allergies && !['none', 'none known', 'no', 'nil', '-'].includes(p.allergies.toLowerCase().trim());
                      return (
                        <div key={p.id} className="p-4 space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-bold text-sm text-ink">{p.name}</div>
                              <div className="text-xs text-ink/60 mt-0.5">
                                {isHuman ? `${p.gender || '—'} · ${p.birthDate || '—'}` : `${p.species}${p.breed ? ` (${p.breed})` : ''}`}
                              </div>
                            </div>
                            <span className="text-xs font-semibold text-ink bg-canvas px-2.5 py-1 rounded-lg border border-line/60">
                              {p.weightKg ? `${p.weightKg} kg` : '—'}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div className="bg-canvas/50 p-2 rounded-lg border border-line/50">
                              <span className="text-ink/40 text-[10px] block uppercase font-medium">Allergies</span>
                              {hasAllergy ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 mt-0.5">
                                  <ShieldAlert className="w-3 h-3 shrink-0" /> {p.allergies}
                                </span>
                              ) : (
                                <span className="text-xs text-ink/55">None</span>
                              )}
                            </div>
                            <div className="bg-canvas/50 p-2 rounded-lg border border-line/50">
                              <span className="text-ink/40 text-[10px] block uppercase font-medium">Conditions</span>
                              <span className="font-medium text-ink/75 truncate block">{p.conditions || p.chronicDiseases || '—'}</span>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1">
                            <Button size="sm" variant="outline" onClick={() => openBookModal(p.id)}>Book</Button>
                            {scopedDbForPdf && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => downloadPatientHistoryPdf({ pet: p, owner, db: scopedDbForPdf, hospital, settings })}
                              >
                                <FileDown className="w-3.5 h-3.5 text-plum" /> History PDF
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Table (>= md) */}
                  <div className="overflow-x-auto hidden md:block">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-line bg-canvas/60 text-left text-[11px] font-semibold uppercase tracking-wide text-ink/55">
                          <th className="py-2.5 px-4">{isHuman ? 'Patient' : 'Pet Name'}</th>
                          <th className="py-2.5 px-3">{isHuman ? 'Gender / DOB' : 'Species & Breed'}</th>
                          <th className="py-2.5 px-3">Weight</th>
                          <th className="py-2.5 px-3">Allergies</th>
                          <th className="py-2.5 px-3">Conditions</th>
                          <th className="py-2.5 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {pets.map((p) => {
                          const hasAllergy = p.allergies && !['none', 'none known', 'no', 'nil', '-'].includes(p.allergies.toLowerCase().trim());
                          return (
                            <tr key={p.id} className="hover:bg-canvas/50">
                              <td className="py-3 px-4 font-bold text-ink">{p.name}</td>
                              <td className="py-3 px-3 text-xs text-ink/70">
                                {isHuman ? `${p.gender || '—'} · ${p.birthDate || '—'}` : `${p.species}${p.breed ? ` (${p.breed})` : ''}`}
                              </td>
                              <td className="py-3 px-3 text-xs font-medium text-ink">{p.weightKg ? `${p.weightKg} kg` : '—'}</td>
                              <td className="py-3 px-3">
                                {hasAllergy ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-[11px] font-semibold text-rose-700">
                                    <ShieldAlert className="w-3 h-3" /> {p.allergies}
                                  </span>
                                ) : (
                                  <span className="text-xs text-ink/45">None</span>
                                )}
                              </td>
                              <td className="py-3 px-3 text-xs text-ink/65">{p.conditions || p.chronicDiseases || '—'}</td>
                              <td className="py-3 px-4 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <Button size="sm" variant="outline" onClick={() => openBookModal(p.id)}>Book</Button>
                                  {scopedDbForPdf && (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => downloadPatientHistoryPdf({ pet: p, owner, db: scopedDbForPdf, hospital, settings })}
                                    >
                                      <FileDown className="w-3.5 h-3.5 text-plum" /> History PDF
                                    </Button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* ── APPOINTMENTS SECTION ── */}
      {tab === 'appointments' && (
        <div className="space-y-5">
          <Card className="p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-ink">Online Appointment Booking</h2>
              <p className="text-xs text-ink/55 mt-0.5">
                {data.bookingConfig.enabled
                  ? 'Book current or upcoming appointment slots directly from clinic-approved times.'
                  : 'Online self-booking is currently paused by this clinic. Please contact the clinic desk.'}
              </p>
            </div>
            <Button onClick={() => openBookModal()} disabled={!data.bookingConfig.enabled}>
              <CalendarPlus className="w-4 h-4" /> Book New Appointment
            </Button>
          </Card>

          <Card className="overflow-hidden p-0">
            <div className="px-5 py-3 border-b border-line font-bold text-sm text-ink">
              My Appointments ({appointments.length})
            </div>
            {appointments.length === 0 ? (
              <div className="p-8">
                <EmptyState icon={CalendarDays} title="No appointments booked yet" />
              </div>
            ) : (
              <>
                {/* Mobile Cards (< md) */}
                <div className="md:hidden divide-y divide-line">
                  {[...upcomingAppts, ...pastAppts].map((a) => {
                    const p = petById(a.petId);
                    return (
                      <div key={a.id} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-sm text-ink">{formatDate(a.date, settings)}</div>
                            <div className="text-xs font-semibold text-plum mt-0.5">{a.time || '—'}</div>
                          </div>
                          <Badge status={a.status} />
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="bg-canvas/50 p-2 rounded-lg border border-line/50">
                            <span className="text-ink/40 text-[10px] block uppercase font-medium">{isHuman ? 'Patient' : 'Pet'}</span>
                            <span className="font-medium text-ink/85 truncate block">{p?.name || '—'}</span>
                          </div>
                          <div className="bg-canvas/50 p-2 rounded-lg border border-line/50">
                            <span className="text-ink/40 text-[10px] block uppercase font-medium">Doctor</span>
                            <span className="font-medium text-ink/80 truncate block">{a.vet || 'Assigned Doctor'}</span>
                          </div>
                        </div>
                        <div className="bg-canvas/60 p-2.5 rounded-lg border border-line/50 text-xs space-y-0.5">
                          <div className="font-semibold text-ink">{a.service || 'Consultation'}</div>
                          {a.reason && <div className="text-ink/55">{a.reason}</div>}
                        </div>
                        {a.status === 'Scheduled' && a.date >= today && (
                          <div className="flex justify-end pt-1">
                            <Button size="sm" variant="ghost" onClick={() => handleCancelAppt(a)} className="text-coral">
                              Cancel
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table (>= md) */}
                <div className="overflow-x-auto hidden md:block">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-line bg-canvas/60 text-left text-[11px] font-semibold uppercase tracking-wide text-ink/55">
                        <th className="py-2.5 px-4">Date &amp; Slot</th>
                        <th className="py-2.5 px-3">{isHuman ? 'Patient' : 'Pet'}</th>
                        <th className="py-2.5 px-3">Service</th>
                        <th className="py-2.5 px-3">Doctor</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {[...upcomingAppts, ...pastAppts].map((a) => {
                        const p = petById(a.petId);
                        return (
                          <tr key={a.id} className="hover:bg-canvas/50">
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="font-semibold text-ink">{formatDate(a.date, settings)}</div>
                              <div className="text-xs text-plum font-medium">{a.time || '—'}</div>
                            </td>
                            <td className="py-3 px-3 font-medium text-ink">{p?.name || '—'}</td>
                            <td className="py-3 px-3">
                              <div className="text-ink">{a.service || 'Consultation'}</div>
                              {a.reason && <div className="text-xs text-ink/50">{a.reason}</div>}
                            </td>
                            <td className="py-3 px-3 text-xs text-ink/70">{a.vet || 'Assigned Doctor'}</td>
                            <td className="py-3 px-3">
                              <Badge status={a.status} />
                            </td>
                            <td className="py-3 px-4 text-right">
                              {a.status === 'Scheduled' && a.date >= today && (
                                <Button size="sm" variant="ghost" onClick={() => handleCancelAppt(a)} className="text-coral">
                                  Cancel
                                </Button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </Card>
        </div>
      )}

      {/* ── MY PETS SECTION ── */}
      {tab === 'pets' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-ink">{isHuman ? 'Patient Profile' : 'Registered Pets'}</h2>
              <p className="text-xs text-ink/55">Manage details, allergies, conditions, and full medical history PDFs.</p>
            </div>
            {!isHuman && (
              <Button size="sm" onClick={openNewPetModal} className="shrink-0 whitespace-nowrap">
                <Plus className="w-3.5 h-3.5" /> Add Another Pet
              </Button>
            )}
          </div>

          {pets.length === 0 ? (
            <Card><EmptyState icon={PawPrint} title="No pets found" /></Card>
          ) : (
            <Card className="overflow-hidden p-0">
              {/* Mobile Cards (< md) */}
              <div className="md:hidden divide-y divide-line">
                {pets.map((p) => {
                  const hasAllergy = p.allergies && !['none', 'none known', 'no', 'nil', '-'].includes(p.allergies.toLowerCase().trim());
                  return (
                    <div key={p.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-sm text-ink">{p.name}</div>
                          {!isHuman && p.color && (
                            <div className="text-[11px] text-ink/50 mt-0.5">Coat: {p.color}</div>
                          )}
                        </div>
                        <span className="text-xs font-semibold text-ink bg-canvas px-2.5 py-1 rounded-lg border border-line/60">
                          {p.weightKg ? `${p.weightKg} kg` : '—'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="bg-canvas/50 p-2 rounded-lg border border-line/50">
                          <span className="text-ink/40 text-[10px] block uppercase font-medium">
                            {isHuman ? 'Gender & Blood' : 'Species & Breed'}
                          </span>
                          <span className="font-medium text-ink/85 truncate block">
                            {isHuman
                              ? `${p.gender || '—'} · ${p.bloodGroup || '—'}`
                              : `${p.species}${p.breed ? ` · ${p.breed}` : ''}`}
                          </span>
                        </div>
                        <div className="bg-canvas/50 p-2 rounded-lg border border-line/50">
                          <span className="text-ink/40 text-[10px] block uppercase font-medium">
                            {isHuman ? 'Date of Birth' : 'DOB & Gender'}
                          </span>
                          <span className="font-medium text-ink/80 truncate block">
                            {isHuman ? (p.birthDate || '—') : `${p.birthDate || '—'} · ${p.gender}`}
                          </span>
                        </div>
                      </div>

                      {!isHuman && (p.microchipNumber || p.dietType || p.sterilized) && (
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="bg-canvas/50 p-2 rounded-lg border border-line/50">
                            <span className="text-ink/40 text-[10px] block uppercase font-medium">Microchip</span>
                            <span className="font-mono text-[11px] text-ink/80 truncate block">{p.microchipNumber || '—'}</span>
                          </div>
                          <div className="bg-canvas/50 p-2 rounded-lg border border-line/50">
                            <span className="text-ink/40 text-[10px] block uppercase font-medium">Diet / Care</span>
                            <span className="font-medium text-ink/80 truncate block">
                              {p.dietType || 'Standard'}{p.sterilized ? ' · Sterilized' : ''}
                            </span>
                          </div>
                        </div>
                      )}

                      <div className="space-y-1.5">
                        {hasAllergy ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-[11px] font-semibold text-rose-700">
                            <ShieldAlert className="w-3 h-3" /> Allergies: {p.allergies}
                          </span>
                        ) : (
                          <div className="text-xs text-ink/50">No allergies recorded</div>
                        )}
                        {(p.conditions || p.chronicDiseases) && (
                          <div className="text-[11px] text-amber-800 bg-amber-50/70 border border-amber-200 rounded px-2 py-1 w-fit">
                            {p.conditions || p.chronicDiseases}
                          </div>
                        )}
                        {p.notes && <div className="text-[11px] text-ink/60">{p.notes}</div>}
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1">
                        <Button size="sm" variant="ghost" onClick={() => openEditPetModal(p)}>
                          <Edit2 className="w-3.5 h-3.5" /> Edit
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => openBookModal(p.id)} disabled={!data.bookingConfig.enabled}>
                          <CalendarPlus className="w-3.5 h-3.5" /> Book
                        </Button>
                        {scopedDbForPdf && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => downloadPatientHistoryPdf({ pet: p, owner, db: scopedDbForPdf, hospital, settings })}
                          >
                            <FileDown className="w-3.5 h-3.5 text-plum" /> History PDF
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table (>= md) */}
              <div className="overflow-x-auto hidden md:block">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line bg-canvas/60 text-left text-[11px] font-semibold uppercase tracking-wide text-ink/55">
                      <th className="py-2.5 px-4">{isHuman ? 'Patient Name' : 'Pet Name'}</th>
                      <th className="py-2.5 px-3">{isHuman ? 'Gender & Blood' : 'Species / Breed / Gender'}</th>
                      <th className="py-2.5 px-3">DOB &amp; Weight</th>
                      {!isHuman && <th className="py-2.5 px-3">Microchip / Diet</th>}
                      <th className="py-2.5 px-3">Allergies &amp; Conditions</th>
                      <th className="py-2.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {pets.map((p) => {
                      const hasAllergy = p.allergies && !['none', 'none known', 'no', 'nil', '-'].includes(p.allergies.toLowerCase().trim());
                      return (
                        <tr key={p.id} className="hover:bg-canvas/50">
                          <td className="py-3 px-4 align-top">
                            <div className="font-bold text-ink">{p.name}</div>
                            {!isHuman && p.color && <div className="text-[11px] text-ink/50">Coat: {p.color}</div>}
                          </td>
                          <td className="py-3 px-3 align-top text-xs text-ink/75">
                            {isHuman ? (
                              <div>{p.gender || '—'} · {p.bloodGroup || '—'}</div>
                            ) : (
                              <>
                                <div className="font-medium text-ink">{p.species}{p.breed ? ` · ${p.breed}` : ''}</div>
                                <div className="text-ink/55">{p.gender}{p.sterilized ? ' · Sterilized' : ''}</div>
                              </>
                            )}
                          </td>
                          <td className="py-3 px-3 align-top text-xs whitespace-nowrap">
                            <div className="font-semibold text-ink">{p.weightKg ? `${p.weightKg} kg` : '—'}</div>
                            <div className="text-ink/55">{p.birthDate || 'DOB —'}</div>
                          </td>
                          {!isHuman && (
                            <td className="py-3 px-3 align-top text-xs">
                              <div className="font-mono text-[11px] text-ink/80">{p.microchipNumber || '—'}</div>
                              <div className="text-ink/55">{p.dietType || 'Standard'}</div>
                            </td>
                          )}
                          <td className="py-3 px-3 align-top space-y-1">
                            {hasAllergy ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-[11px] font-semibold text-rose-700">
                                <ShieldAlert className="w-3 h-3" /> {p.allergies}
                              </span>
                            ) : (
                              <span className="text-xs text-ink/45">No allergies</span>
                            )}
                            {(p.conditions || p.chronicDiseases) && (
                              <div className="text-[11px] text-amber-800 bg-amber-50/70 border border-amber-200 rounded px-2 py-0.5 w-fit">
                                {p.conditions || p.chronicDiseases}
                              </div>
                            )}
                            {p.notes && <div className="text-[11px] text-ink/55">{p.notes}</div>}
                          </td>
                          <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <Button size="sm" variant="ghost" onClick={() => openEditPetModal(p)}>
                                <Edit2 className="w-3.5 h-3.5" /> Edit
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => openBookModal(p.id)} disabled={!data.bookingConfig.enabled}>
                                <CalendarPlus className="w-3.5 h-3.5" /> Book
                              </Button>
                              {scopedDbForPdf && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => downloadPatientHistoryPdf({ pet: p, owner, db: scopedDbForPdf, hospital, settings })}
                                >
                                  <FileDown className="w-3.5 h-3.5 text-plum" /> History PDF
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* ── REPORTS & PRESCRIPTIONS SECTION ── */}
      {tab === 'reports' && (
        <div className="space-y-5">
          {/* Diagnostic & Laboratory Reports */}
          <Card className="overflow-hidden p-0">
            <div className="px-5 py-3 border-b border-line flex items-center justify-between">
              <h2 className="text-sm font-bold text-ink flex items-center gap-2">
                <FileText className="w-4 h-4 text-plum" />
                Diagnostic &amp; Laboratory Reports ({reports.length + labTests.length})
              </h2>
            </div>
            {reports.length === 0 && labTests.length === 0 ? (
              <div className="p-8">
                <EmptyState icon={FileText} title="No diagnostic or laboratory reports yet" />
              </div>
            ) : (
              <>
                {/* Mobile Cards (< md) */}
                <div className="md:hidden divide-y divide-line">
                  {reports.map((r) => {
                    const p = petById(r.petId);
                    const analytes = (r.analytes || []).filter((a) => a.result);
                    const reportDate = r.patientDetails?.date || r.createdAt?.slice(0, 10) || '';
                    return (
                      <div key={`rep-mob-${r.id}`} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-sm text-ink">
                              {r.title || r.otherTestType || `${r.reportType} Report`}
                            </div>
                            <div className="text-xs text-ink/55 mt-0.5">
                              {reportDate ? formatDate(reportDate, settings) : '—'}
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            <Badge status={r.reportType} />
                            <Badge status="Completed" />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="bg-canvas/50 p-2 rounded-lg border border-line/50">
                            <span className="text-ink/40 text-[10px] block uppercase font-medium">{isHuman ? 'Patient' : 'Pet'}</span>
                            <span className="font-medium text-ink/85 truncate block">{p?.name || 'Pet'}</span>
                          </div>
                          <div className="bg-canvas/50 p-2 rounded-lg border border-line/50">
                            <span className="text-ink/40 text-[10px] block uppercase font-medium">Summary</span>
                            <span className="font-medium text-ink/80 truncate block">
                              {analytes.length > 0 ? `${analytes.length} measured parameters` : 'Diagnostic PDF report'}
                            </span>
                          </div>
                        </div>
                        {r.interpretation && !analytes.length && (
                          <div className="text-xs text-ink/65 bg-canvas/60 px-2.5 py-2 rounded-lg border border-line/50">
                            {r.interpretation}
                          </div>
                        )}
                        <div className="flex justify-end pt-1">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={downloadingId === r.id}
                            onClick={() => handleDownloadDiagnosticReport(r)}
                          >
                            <Download className="w-3.5 h-3.5 text-plum" />
                            {downloadingId === r.id ? 'Preparing...' : 'Download PDF'}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                  {labTests.map((l) => {
                    const p = petById(l.petId);
                    return (
                      <div key={`lab-mob-${l.id}`} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-sm text-ink">{l.testName}</div>
                            <div className="text-[11px] font-mono text-ink/50 mt-0.5">
                              {l.testNumber}{l.dateOrdered ? ` · ${formatDate(l.dateOrdered, settings)}` : ''}
                            </div>
                          </div>
                          <Badge status={l.status} />
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="bg-canvas/50 p-2 rounded-lg border border-line/50">
                            <span className="text-ink/40 text-[10px] block uppercase font-medium">{isHuman ? 'Patient' : 'Pet'}</span>
                            <span className="font-medium text-ink/85 truncate block">{p?.name || 'Pet'}</span>
                          </div>
                          <div className="bg-canvas/50 p-2 rounded-lg border border-line/50">
                            <span className="text-ink/40 text-[10px] block uppercase font-medium">Category</span>
                            <span className="font-medium text-ink/80 truncate block">{l.testCategory}</span>
                          </div>
                        </div>
                        <div className="text-xs text-ink/65 bg-canvas/60 px-2.5 py-2 rounded-lg border border-line/50">
                          {(l.results || []).length > 0
                            ? `${l.results.length} parameter(s)`
                            : l.impression || l.interpretation || 'Lab test record'}
                        </div>
                        <div className="flex justify-end pt-1">
                          <Button size="sm" variant="outline" onClick={() => handleDownloadLabTest(l)}>
                            <Download className="w-3.5 h-3.5 text-plum" /> Download PDF
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table (>= md) */}
                <div className="overflow-x-auto hidden md:block">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-line bg-canvas/60 text-left text-[11px] font-semibold uppercase tracking-wide text-ink/55">
                        <th className="py-2.5 px-4">Date</th>
                        <th className="py-2.5 px-3">Report / Test</th>
                        <th className="py-2.5 px-3">{isHuman ? 'Patient' : 'Pet'}</th>
                        <th className="py-2.5 px-3">Type</th>
                        <th className="py-2.5 px-3">Summary / Parameters</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-4 text-right">Download</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {reports.map((r) => {
                        const p = petById(r.petId);
                        const analytes = (r.analytes || []).filter((a) => a.result);
                        const reportDate = r.patientDetails?.date || r.createdAt?.slice(0, 10) || '';
                        return (
                          <tr key={`rep-${r.id}`} className="hover:bg-canvas/50">
                            <td className="py-3 px-4 whitespace-nowrap font-medium text-ink">
                              {reportDate ? formatDate(reportDate, settings) : '—'}
                            </td>
                            <td className="py-3 px-3 font-semibold text-ink">
                              {r.title || r.otherTestType || `${r.reportType} Report`}
                            </td>
                            <td className="py-3 px-3 text-xs text-ink/75">{p?.name || 'Pet'}</td>
                            <td className="py-3 px-3"><Badge status={r.reportType} /></td>
                            <td className="py-3 px-3 text-xs text-ink/65 max-w-[260px]">
                              {analytes.length > 0
                                ? `${analytes.length} measured parameters`
                                : r.interpretation || 'Diagnostic PDF report'}
                            </td>
                            <td className="py-3 px-3"><Badge status="Completed" /></td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={downloadingId === r.id}
                                onClick={() => handleDownloadDiagnosticReport(r)}
                              >
                                <Download className="w-3.5 h-3.5 text-plum" />
                                {downloadingId === r.id ? 'Preparing...' : 'Download PDF'}
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                      {labTests.map((l) => {
                        const p = petById(l.petId);
                        return (
                          <tr key={`lab-${l.id}`} className="hover:bg-canvas/50">
                            <td className="py-3 px-4 whitespace-nowrap font-medium text-ink">
                              {l.dateOrdered ? formatDate(l.dateOrdered, settings) : '—'}
                            </td>
                            <td className="py-3 px-3">
                              <div className="font-semibold text-ink">{l.testName}</div>
                              <div className="text-[11px] font-mono text-ink/50">{l.testNumber}</div>
                            </td>
                            <td className="py-3 px-3 text-xs text-ink/75">{p?.name || 'Pet'}</td>
                            <td className="py-3 px-3 text-xs text-ink/70">{l.testCategory}</td>
                            <td className="py-3 px-3 text-xs text-ink/65 max-w-[260px]">
                              {(l.results || []).length > 0
                                ? `${l.results.length} parameter(s)`
                                : l.impression || l.interpretation || 'Lab test record'}
                            </td>
                            <td className="py-3 px-3"><Badge status={l.status} /></td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleDownloadLabTest(l)}
                              >
                                <Download className="w-3.5 h-3.5 text-plum" /> Download PDF
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </Card>

          {/* Prescriptions */}
          <Card className="overflow-hidden p-0">
            <div className="px-5 py-3 border-b border-line flex items-center justify-between">
              <h2 className="text-sm font-bold text-ink flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-plum" />
                Prescriptions ({prescriptions.length})
              </h2>
            </div>
            {prescriptions.length === 0 ? (
              <div className="p-8">
                <EmptyState icon={Stethoscope} title="No prescriptions yet" />
              </div>
            ) : (
              <>
                {/* Mobile Cards (< md) */}
                <div className="md:hidden divide-y divide-line">
                  {prescriptions.map((rx) => {
                    const p = petById(rx.petId);
                    return (
                      <div key={`rx-mob-${rx.id}`} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-sm font-mono text-plum">{rx.prescriptionNumber}</div>
                            <div className="text-xs text-ink/55 mt-0.5">{formatDate(rx.date, settings)}</div>
                          </div>
                          <Badge status={rx.status || 'Active'} />
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="bg-canvas/50 p-2 rounded-lg border border-line/50">
                            <span className="text-ink/40 text-[10px] block uppercase font-medium">{isHuman ? 'Patient' : 'Pet'}</span>
                            <span className="font-medium text-ink/85 truncate block">{p?.name || 'Pet'}</span>
                          </div>
                          <div className="bg-canvas/50 p-2 rounded-lg border border-line/50">
                            <span className="text-ink/40 text-[10px] block uppercase font-medium">Doctor</span>
                            <span className="font-medium text-ink/80 truncate block">{rx.vet || '—'}</span>
                          </div>
                        </div>
                        {rx.diagnosis && (
                          <div className="text-xs text-ink/80">
                            <span className="font-semibold text-ink">Diagnosis:</span> {rx.diagnosis}
                          </div>
                        )}
                        {(rx.items || []).length > 0 && (
                          <div className="space-y-1">
                            {rx.items.map((it, idx) => (
                              <div key={idx} className="flex items-center justify-between gap-2 text-xs bg-canvas/70 px-2.5 py-1.5 rounded-lg border border-line/40">
                                <span className="font-medium text-ink truncate">{it.medicineName}</span>
                                <span className="text-ink/60 shrink-0">{it.dosage}</span>
                              </div>
                            ))}
                          </div>
                        )}
                        <div className="flex justify-end pt-1">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              const doc = buildPrescriptionPdf({ prescription: rx, pet: p, owner, hospital, settings });
                              doc.save(`${rx.prescriptionNumber || 'prescription'}.pdf`);
                            }}
                          >
                            <Download className="w-3.5 h-3.5 text-plum" /> Download PDF
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table (>= md) */}
                <div className="overflow-x-auto hidden md:block">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-line bg-canvas/60 text-left text-[11px] font-semibold uppercase tracking-wide text-ink/55">
                        <th className="py-2.5 px-4">Rx # &amp; Date</th>
                        <th className="py-2.5 px-3">{isHuman ? 'Patient' : 'Pet'}</th>
                        <th className="py-2.5 px-3">Doctor</th>
                        <th className="py-2.5 px-3">Diagnosis</th>
                        <th className="py-2.5 px-3">Medicines</th>
                        <th className="py-2.5 px-4 text-right">Download</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {prescriptions.map((rx) => {
                        const p = petById(rx.petId);
                        return (
                          <tr key={rx.id} className="hover:bg-canvas/50">
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="font-bold text-ink font-mono text-xs">{rx.prescriptionNumber}</div>
                              <div className="text-xs text-ink/55">{formatDate(rx.date, settings)}</div>
                            </td>
                            <td className="py-3 px-3 font-medium text-ink">{p?.name || 'Pet'}</td>
                            <td className="py-3 px-3 text-xs text-ink/75">{rx.vet || '—'}</td>
                            <td className="py-3 px-3 text-xs text-ink/70 max-w-[200px]">{rx.diagnosis || '—'}</td>
                            <td className="py-3 px-3 text-xs text-ink/75">
                              {(rx.items || []).length > 0
                                ? rx.items.map((it) => `${it.medicineName} (${it.dosage})`).join(', ')
                                : '—'}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  const doc = buildPrescriptionPdf({ prescription: rx, pet: p, owner, hospital, settings });
                                  doc.save(`${rx.prescriptionNumber || 'prescription'}.pdf`);
                                }}
                              >
                                <Download className="w-3.5 h-3.5 text-plum" /> Download PDF
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </Card>

          {/* X-Ray & Radiology Scans */}
          <Card className="overflow-hidden p-0">
            <div className="px-5 py-3 border-b border-line flex items-center justify-between">
              <h2 className="text-sm font-bold text-ink flex items-center gap-2">
                <ScanLine className="w-4 h-4 text-plum" />
                X-Ray &amp; Radiology Studies ({xrays.length})
              </h2>
            </div>
            {xrays.length === 0 ? (
              <div className="p-8">
                <EmptyState icon={ScanLine} title="No X-ray studies on file yet" />
              </div>
            ) : (
              <div className="divide-y divide-line">
                {xrays.map((xr) => {
                  const p = petById(xr.petId);
                  return (
                    <div key={`portal-xray-${xr.id}`} className="p-4 sm:p-5 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-bold text-plum bg-lilac px-2 py-0.5 rounded-lg">
                              {xr.studyNumber}
                            </span>
                            <span className="text-sm font-semibold text-ink">
                              {xr.bodyRegion} ({xr.projection})
                            </span>
                            <Badge status={xr.status} />
                          </div>
                          <div className="text-xs text-ink/55 mt-0.5">
                            {p?.name || 'Patient'} · {xr.studyType} · {xr.studyDate ? formatDate(xr.studyDate, settings) : '—'}
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={downloadingId === xr.id}
                          onClick={() => handleDownloadXrayReport(xr)}
                        >
                          <Download className="w-3.5 h-3.5 text-plum" />
                          {downloadingId === xr.id ? 'Preparing...' : 'Download X-Ray PDF'}
                        </Button>
                      </div>
                      {(xr.images || []).length > 0 && (
                        <ImagingGalleryGrid items={xr.images} />
                      )}
                      {xr.impression && (
                        <div className="p-3 rounded-xl bg-lilac/30 border border-plum/15 text-xs text-ink/85">
                          <span className="font-semibold text-plum">Impression:</span> {xr.impression}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* ── CERTIFICATES SECTION ── */}
      {tab === 'certificates' && (
        <Card className="overflow-hidden p-0">
          <div className="px-5 py-3 border-b border-line flex items-center justify-between">
            <h2 className="text-sm font-bold text-ink flex items-center gap-2">
              <Award className="w-4 h-4 text-plum" /> Issued Certificates ({certificates.length})
            </h2>
          </div>
          {certificates.length === 0 ? (
            <div className="p-8">
              <EmptyState icon={Award} title="No certificates issued yet" />
            </div>
          ) : (
            <>
              {/* Mobile Cards (< md) */}
              <div className="md:hidden divide-y divide-line">
                {certificates.map((c) => {
                  const p = petById(c.petId);
                  return (
                    <div key={`cert-mob-${c.id}`} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono text-xs font-bold text-plum">{c.certificateNo}</div>
                          <div className="font-semibold text-sm text-ink mt-0.5">{c.certificateType}</div>
                        </div>
                        <Badge status="Completed" />
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="bg-canvas/50 p-2 rounded-lg border border-line/50">
                          <span className="text-ink/40 text-[10px] block uppercase font-medium">{isHuman ? 'Patient' : 'Pet'}</span>
                          <span className="font-medium text-ink/85 truncate block">{p?.name || c.petName || 'Pet'}</span>
                        </div>
                        <div className="bg-canvas/50 p-2 rounded-lg border border-line/50">
                          <span className="text-ink/40 text-[10px] block uppercase font-medium">Issued Date</span>
                          <span className="font-medium text-ink/80 truncate block">{formatDate(c.certificateDate, settings)}</span>
                        </div>
                      </div>
                      <div className="text-xs text-ink/65 bg-canvas/60 px-2.5 py-2 rounded-lg border border-line/50">
                        {c.chipNumber ? `Chip: ${c.chipNumber}` : c.customDetails || 'Issued'}
                      </div>
                      <div className="flex justify-end pt-1">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={downloadingId === c.id}
                          onClick={() => handleDownloadCertificate(c)}
                        >
                          <Download className="w-3.5 h-3.5 text-plum" />
                          {downloadingId === c.id ? 'Preparing...' : 'Download PDF'}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table (>= md) */}
              <div className="overflow-x-auto hidden md:block">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line bg-canvas/60 text-left text-[11px] font-semibold uppercase tracking-wide text-ink/55">
                      <th className="py-2.5 px-4">Certificate #</th>
                      <th className="py-2.5 px-3">Certificate Type</th>
                      <th className="py-2.5 px-3">{isHuman ? 'Patient' : 'Pet'}</th>
                      <th className="py-2.5 px-3">Issued Date</th>
                      <th className="py-2.5 px-3">Chip / Details</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-4 text-right">Download</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {certificates.map((c) => {
                      const p = petById(c.petId);
                      return (
                        <tr key={c.id} className="hover:bg-canvas/50">
                          <td className="py-3 px-4 font-mono text-xs font-bold text-plum whitespace-nowrap">
                            {c.certificateNo}
                          </td>
                          <td className="py-3 px-3 font-semibold text-ink">{c.certificateType}</td>
                          <td className="py-3 px-3 text-xs text-ink/75">{p?.name || c.petName || 'Pet'}</td>
                          <td className="py-3 px-3 text-xs whitespace-nowrap text-ink/70">
                            {formatDate(c.certificateDate, settings)}
                          </td>
                          <td className="py-3 px-3 text-xs text-ink/65 max-w-[220px]">
                            {c.chipNumber ? `Chip: ${c.chipNumber}` : c.customDetails || 'Issued'}
                          </td>
                          <td className="py-3 px-3"><Badge status="Completed" /></td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={downloadingId === c.id}
                              onClick={() => handleDownloadCertificate(c)}
                            >
                              <Download className="w-3.5 h-3.5 text-plum" />
                              {downloadingId === c.id ? 'Preparing...' : 'Download PDF'}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Card>
      )}

      {/* Book Appointment Modal */}
      <Modal open={bookOpen} onClose={() => setBookOpen(false)} title="Book Online Appointment" wide>
        <form onSubmit={handleConfirmBooking} className="space-y-4">
          {bookErr && (
            <div className="flex items-center gap-2 text-xs font-medium text-coral bg-coral/10 border border-coral/25 rounded-xl px-3 py-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{bookErr}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={isHuman ? 'Patient' : 'Select Pet'} required>
              <Select value={bookPetId} onChange={(e) => setBookPetId(e.target.value)}>
                {pets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}{!isHuman && p.species ? ` (${p.species})` : ''}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Service / Visit Type" required>
              <Select value={bookService} onChange={(e) => setBookService(e.target.value)}>
                {serviceOptions.map((s) => <option key={s}>{s}</option>)}
              </Select>
            </Field>
            <Field label={isHuman ? 'Preferred Doctor' : 'Preferred Veterinarian'}>
              <Select value={bookVet} onChange={(e) => setBookVet(e.target.value)}>
                <option value="">Any Available Doctor</option>
                {data.doctors
                  .filter((d) => !['Admin', 'Clinic Owner', 'Super Admin', 'Staff'].includes(d.role))
                  .map((d) => (
                    <option key={d.id} value={d.name}>{d.name} ({d.role})</option>
                  ))}
              </Select>
            </Field>
            <Field label="Appointment Date" required hint="Current & future dates only">
              <DateInput
                value={bookDate}
                min={today}
                onChange={(e) => {
                  const next = e.target.value;
                  if (next && next < today) {
                    setBookErr('Past dates cannot be selected.');
                    return;
                  }
                  setBookDate(next);
                }}
              />
            </Field>
          </div>

          {/* Available Booking Slots */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-ink flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-plum" /> Available Clinic Slots ({bookDate})
              </span>
              <span className="text-[11px] text-ink/50">Only open clinic slots can be booked</span>
            </div>

            {slotsLoading ? (
              <div className="p-4 rounded-xl border border-line text-xs text-ink/55 text-center">
                Checking slot availability...
              </div>
            ) : slots.length === 0 ? (
              <div className="p-4 rounded-xl border border-line text-xs text-ink/55 text-center">
                No booking slot times configured for this clinic.
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                {slots.map((slot) => {
                  const selected = bookTime === slot.time;
                  const disabled = slot.status !== 'available';
                  return (
                    <button
                      key={slot.time}
                      type="button"
                      disabled={disabled}
                      onClick={() => setBookTime(slot.time)}
                      className={`py-2 px-2.5 rounded-xl border text-xs font-semibold transition-all text-center ${
                        selected
                          ? 'bg-plum text-white border-plum shadow-sm'
                          : slot.status === 'booked'
                            ? 'bg-canvas border-line text-ink/35 line-through cursor-not-allowed'
                            : slot.status === 'past'
                              ? 'bg-canvas/50 border-line text-ink/30 cursor-not-allowed'
                              : 'bg-surface border-line text-ink hover:border-plum/50 hover:bg-lilac/40'
                      }`}
                    >
                      <div>{slot.time}</div>
                      <div className="text-[9px] font-medium opacity-75">
                        {slot.status === 'booked' ? 'Booked' : slot.status === 'past' ? 'Passed' : 'Open'}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <Field label="Reason for Visit / Symptoms">
            <Textarea
              rows={2}
              value={bookReason}
              onChange={(e) => setBookReason(e.target.value)}
              placeholder="Briefly describe symptoms, checkup reason, or special instructions..."
            />
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setBookOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={bookingBusy || !bookTime}>
              {bookingBusy ? 'Booking...' : 'Confirm Booking'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Pet Modal */}
      <Modal
        open={petModalOpen}
        onClose={() => setPetModalOpen(false)}
        title={petForm.id ? `Edit ${petForm.name}` : 'Add New Pet'}
        wide
      >
        <form onSubmit={handleSavePet} className="space-y-4">
          {petErr && (
            <div className="text-xs text-coral bg-coral/10 border border-coral/25 rounded-xl px-3 py-2">{petErr}</div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <Field label={isHuman ? 'Full Name' : 'Pet Name'} required>
              <Input value={petForm.name} onChange={(e) => setPetForm((f) => ({ ...f, name: e.target.value }))} />
            </Field>
            {!isHuman && (
              <>
                <Field label="Species" required>
                  <Select value={petForm.species} onChange={(e) => setPetForm((f) => ({ ...f, species: e.target.value }))}>
                    {speciesOptions.map((s) => <option key={s}>{s}</option>)}
                  </Select>
                </Field>
                <Field label="Breed">
                  <Input value={petForm.breed} onChange={(e) => setPetForm((f) => ({ ...f, breed: e.target.value }))} />
                </Field>
              </>
            )}
            <Field label="Gender">
              <Select value={petForm.gender} onChange={(e) => setPetForm((f) => ({ ...f, gender: e.target.value as Pet['gender'] }))}>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
                <option value="Unknown">Unknown</option>
              </Select>
            </Field>
            {!isHuman && (
              <Field label="Color / Coat">
                <Input value={petForm.color} onChange={(e) => setPetForm((f) => ({ ...f, color: e.target.value }))} />
              </Field>
            )}
            <Field label="Date of Birth">
              <DateInput value={petForm.birthDate} onChange={(e) => setPetForm((f) => ({ ...f, birthDate: e.target.value }))} allowPast />
            </Field>
            <Field label="Weight (kg)">
              <NumberInput step={0.1} min={0} value={petForm.weightKg} onChange={(e) => setPetForm((f) => ({ ...f, weightKg: e.target.value }))} />
            </Field>
            {!isHuman && (
              <>
                <Field label="Diet Type">
                  <Select value={petForm.dietType} onChange={(e) => setPetForm((f) => ({ ...f, dietType: e.target.value }))}>
                    {dietOptions.map((d) => <option key={d}>{d}</option>)}
                  </Select>
                </Field>
                <Field label="Microchip Number">
                  <Input value={petForm.microchipNumber} onChange={(e) => setPetForm((f) => ({ ...f, microchipNumber: e.target.value }))} />
                </Field>
              </>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Known Allergies">
              <Input
                value={petForm.allergies}
                onChange={(e) => setPetForm((f) => ({ ...f, allergies: e.target.value }))}
                placeholder="e.g. Chicken, Sulfa drugs"
              />
            </Field>
            <Field label="Medical Conditions">
              <Input
                value={petForm.conditions}
                onChange={(e) => setPetForm((f) => ({ ...f, conditions: e.target.value }))}
                placeholder="e.g. Dermatitis, Thyroid"
              />
            </Field>
          </div>
          <Field label="Clinical / Care Notes">
            <Textarea rows={2} value={petForm.notes} onChange={(e) => setPetForm((f) => ({ ...f, notes: e.target.value }))} />
          </Field>
          {!isHuman && (
            <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={petForm.sterilized}
                onChange={(e) => setPetForm((f) => ({ ...f, sterilized: e.target.checked }))}
                className="w-4 h-4 rounded accent-plum"
              />
              Spayed / Neutered (Sterilized)
            </label>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setPetModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={petSaving}>{petSaving ? 'Saving...' : petForm.id ? 'Save Changes' : 'Add Pet'}</Button>
          </div>
        </form>
      </Modal>

      {/* Change Password Modal */}
      <Modal open={pwOpen} onClose={() => { setPwOpen(false); setPwErr(''); setPwSuccess(''); }} title="Change Password">
        <div className="space-y-4">
          {pwErr && <div className="text-xs text-coral bg-coral/10 border border-coral/25 rounded-xl px-3 py-2">{pwErr}</div>}
          {pwSuccess && <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">{pwSuccess}</div>}
          <Field label="Current Password">
            <Input type="password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} />
          </Field>
          <Field label="New Password" hint="Minimum 6 characters">
            <Input type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setPwOpen(false)}>Cancel</Button>
            <Button onClick={handlePasswordChange}>Update Password</Button>
          </div>
        </div>
      </Modal>
    </PortalShell>
  );
}
