'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { APPLE_SPRINGS } from '../lib/apple-motion';
import SuperAdminWhatsAppTemplates from '../components/superadmin-wa-templates';
import {
  Building2,
  MessageSquare,
  FileText,
  Award,
  Check,
  LogOut,
  Plus,
  Edit3,
  Trash2,
  BarChart3,
  Download,
  Users,
  IndianRupee,
  CalendarDays,
  Stethoscope,
  PawPrint,
  KeyRound,
  Palette,
  LayoutGrid,
  GitBranch,
  Eye,
  EyeOff,
  Power,
  X,
  Upload,
  Search,
  Image as ImageIcon,
  ClipboardList,
  MapPin,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useRequireAuth, authFetch, logout } from '../lib/auth';
import { ALL_PAGE_TOGGLES, type Module } from '../lib/platform';
import { DEFAULT_ALLOWED_PAGES, type AllowedPagesMap, type ClinicType } from '../lib/hospital';
import { confirmModal } from '../components/confirm-dialog';
import { CrelosiaIcon } from '../components/crelosia-logo';
import { applySettingsToDocument, defaultSettings } from '../lib/settings';

type BranchDraft = {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  status: 'Active' | 'Inactive';
};

type WhatsappConfigDraft = {
  accessToken: string;
  phoneNumberId: string;
  businessAccountId: string;
  appSecret: string;
  verifyToken: string;
  defaultCountryCode: string;
  reminderTemplateName: string;
  vaccineTemplateName: string;
  groomingTemplateName: string;
  prescriptionTemplateName: string;
  reportTemplateName: string;
  certificateTemplateName: string;
  templateLanguage: string;
};

type HospitalAdminRecord = {
  id: string;
  slug?: string;
  name: string;
  clinicType: ClinicType;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  attendanceRadiusMeters?: number;
  phone: string;
  email: string;
  logoDataUrl: string;
  theme: 'light' | 'dark' | 'plum' | 'coral';
  primaryColor: string;
  status: 'Active' | 'Suspended';
  isDefault: boolean;
  branchEnabled: boolean;
  branchLimit: number;
  branches: BranchDraft[];
  features: {
    whatsapp: boolean;
    certificates: boolean;
    reports: boolean;
    patientSignup?: boolean;
    visitFiles?: boolean;
    xrayImaging?: boolean;
  };
  bookingConfig?: {
    enabled: boolean;
    slotTimes: string[];
  };
  allowedPages: AllowedPagesMap;
  whatsappConfig: WhatsappConfigDraft;
  whatsappConfigured?: boolean;
  adminName: string;
  doctorQualification?: string;
  accessStartDate?: string;
  accessDurationYears?: number;
  accessEndDate?: string;
  sellingPrice?: number;
  adminEmail: string;
  createdAt?: string;
};

type HospitalAnalyticsRow = {
  id: string;
  name: string;
  clinicType: ClinicType;
  status: 'Active' | 'Suspended';
  isDefault: boolean;
  adminEmail: string;
  branchEnabled: boolean;
  branchLimit: number;
  branchCount: number;
  whatsappConfigured: boolean;
  staffCount: number;
  patientsCount: number;
  ownersCount: number;
  appointmentsCount: number;
  completedAppointments: number;
  prescriptionsCount: number;
  invoicesCount: number;
  totalRevenue: number;
  collectedRevenue: number;
  reportsCount: number;
  certificatesCount: number;
  whatsappSent: number;
  whatsappFailed: number;
  sellingPrice?: number;
};

type PlatformSummary = {
  totalHospitals: number;
  activeHospitals: number;
  suspendedHospitals: number;
  vetHospitals: number;
  humanHospitals: number;
  totalStaff: number;
  totalPatients: number;
  totalAppointments: number;
  totalPrescriptions: number;
  totalRevenue: number;
  collectedRevenue: number;
  totalReports: number;
  totalCertificates: number;
  totalWhatsappSent: number;
};

const DEFAULT_WA_CONFIG: WhatsappConfigDraft = {
  accessToken: '',
  phoneNumberId: '',
  businessAccountId: '',
  appSecret: '',
  verifyToken: 'crelosia-whatsapp-verify',
  defaultCountryCode: '91',
  reminderTemplateName: 'appointment_reminder_24h',
  vaccineTemplateName: 'vaccine_due_reminder',
  groomingTemplateName: 'grooming_pickup_ready',
  prescriptionTemplateName: 'crelosia_prescription',
  reportTemplateName: 'pet_report',
  certificateTemplateName: 'pet_certificate',
  templateLanguage: 'en',
};

function slugifyClinic(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function computeEndDatePreview(startDate: string, durationYears: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !Number.isFinite(durationYears) || durationYears <= 0) {
    return '';
  }
  const [y, m, d] = startDate.split('-').map(Number);
  const wholeYears = Math.floor(durationYears);
  const extraDays = Math.round((durationYears - wholeYears) * 365);
  const end = new Date(Date.UTC(y + wholeYears, m - 1, d + extraDays));
  if (extraDays === 0 && m === 2 && d === 29 && end.getUTCMonth() !== 1) {
    end.setUTCMonth(1, 28);
  }
  return end.toISOString().slice(0, 10);
}

type ModalTab = 'profile' | 'branches' | 'pages' | 'whatsapp' | 'credentials';

type HospitalForm = {
  id?: string;
  isDefault?: boolean;
  slug: string;
  name: string;
  clinicType: ClinicType;
  address: string;
  latitude: string;
  longitude: string;
  attendanceRadiusMeters: string;
  phone: string;
  email: string;
  logoDataUrl: string;
  theme: 'light' | 'dark' | 'plum' | 'coral';
  primaryColor: string;
  status: 'Active' | 'Suspended';
  branchEnabled: boolean;
  branchLimit: number;
  branches: BranchDraft[];
  features: {
    whatsapp: boolean;
    certificates: boolean;
    reports: boolean;
    patientSignup: boolean;
    visitFiles: boolean;
    xrayImaging: boolean;
  };
  allowedPages: AllowedPagesMap;
  whatsappConfig: WhatsappConfigDraft;
  adminName: string;
  doctorQualification: string;
  accessStartDate: string;
  accessDurationYears: number;
  sellingPrice: string;
  adminEmail: string;
  password: string;
};

function makeEmptyForm(): HospitalForm {
  const todayStr = new Date().toISOString().slice(0, 10);
  return {
    name: '',
    slug: '',
    clinicType: 'veterinary',
    address: '',
    latitude: '',
    longitude: '',
    attendanceRadiusMeters: '300',
    phone: '',
    email: '',
    logoDataUrl: '',
    theme: 'light',
    primaryColor: '#4C1D95',
    status: 'Active',
    branchEnabled: true,
    branchLimit: 2,
    branches: [
      { id: 'branch-1', name: 'Main Branch', phone: '', email: '', address: '', status: 'Active' },
    ],
    features: { whatsapp: true, certificates: true, reports: true, patientSignup: true, visitFiles: true, xrayImaging: true },
    allowedPages: { ...DEFAULT_ALLOWED_PAGES },
    whatsappConfig: { ...DEFAULT_WA_CONFIG },
    adminName: '',
    doctorQualification: '',
    accessStartDate: todayStr,
    accessDurationYears: 1,
    sellingPrice: '',
    adminEmail: '',
    password: '',
  };
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-[26px] w-[44px] shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 active:scale-95 ${
        checked ? 'bg-appleGreen' : 'bg-ink/[0.16]'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-[22px] w-[22px] transform rounded-full bg-white shadow-sm transition duration-200 ease-out-soft ${
          checked ? 'translate-x-[18px]' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

const CHART_COLORS = ['#4C1D95', '#7C3AED', '#34C759', '#FF9500', '#FF3B30', '#30B0C7'];

export default function SuperAdminPage() {
  const router = useRouter();
  const user = useRequireAuth();

  const [mainTab, setMainTab] = useState<'analytics' | 'hospitals' | 'wa-templates'>('analytics');
  const [hospitals, setHospitals] = useState<HospitalAdminRecord[]>([]);
  const [analyticsRows, setAnalyticsRows] = useState<HospitalAnalyticsRow[]>([]);
  const [summary, setSummary] = useState<PlatformSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | ClinicType>('all');
  const [toast, setToast] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<ModalTab>('profile');
  const [form, setForm] = useState<HospitalForm>(makeEmptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [showWaSecret, setShowWaSecret] = useState(false);

  const isRoot = Boolean(
    user && (user.isRootSuperAdmin || user.email?.toLowerCase() === 'superadmin@gmail.com'),
  );

  useEffect(() => {
    applySettingsToDocument(defaultSettings);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [hList, analytics] = await Promise.all([
        authFetch('/superadmin/hospitals') as Promise<HospitalAdminRecord[]>,
        authFetch('/superadmin/analytics') as Promise<{ summary: PlatformSummary; hospitals: HospitalAnalyticsRow[] }>,
      ]);
      setHospitals(hList || []);
      setSummary(analytics?.summary || null);
      setAnalyticsRows(analytics?.hospitals || []);
    } catch (err) {
      setToast((err as Error).message || 'Failed to load Super Admin data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user && !isRoot) {
      router.replace('/');
      return;
    }
    if (user && isRoot) {
      loadData();
    }
  }, [user, isRoot, router, loadData]);

  const filteredHospitals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return hospitals.filter((h) => {
      if (typeFilter !== 'all' && h.clinicType !== typeFilter) return false;
      if (!q) return true;
      return (
        h.name.toLowerCase().includes(q) ||
        h.adminEmail.toLowerCase().includes(q) ||
        h.address.toLowerCase().includes(q)
      );
    });
  }, [hospitals, search, typeFilter]);

  const filteredAnalytics = useMemo(() => {
    const q = search.trim().toLowerCase();
    return analyticsRows.filter((h) => {
      if (typeFilter !== 'all' && h.clinicType !== typeFilter) return false;
      if (!q) return true;
      return h.name.toLowerCase().includes(q) || h.adminEmail.toLowerCase().includes(q);
    });
  }, [analyticsRows, search, typeFilter]);

  const openCreateModal = () => {
    setForm(makeEmptyForm());
    setModalTab('profile');
    setFormError('');
    setShowWaSecret(false);
    setModalOpen(true);
  };

  const openEditModal = (h: HospitalAdminRecord) => {
    setForm({
      id: h.id,
      isDefault: h.isDefault,
      name: h.name,
      slug: h.slug || slugifyClinic(h.name),
      clinicType: h.clinicType || 'veterinary',
      address: h.address || '',
      latitude: typeof h.latitude === 'number' && Number.isFinite(h.latitude) ? String(h.latitude) : '',
      longitude: typeof h.longitude === 'number' && Number.isFinite(h.longitude) ? String(h.longitude) : '',
      attendanceRadiusMeters: String(h.attendanceRadiusMeters || 300),
      phone: h.phone || '',
      email: h.email || '',
      logoDataUrl: h.logoDataUrl || '',
      theme: h.theme || 'light',
      primaryColor: h.primaryColor || '#4C1D95',
      status: h.status || 'Active',
      branchEnabled: h.branchEnabled !== false,
      branchLimit: h.branchLimit || 1,
      branches: (h.branches || []).length > 0 ? h.branches.map((b) => ({ ...b })) : [{ id: 'branch-1', name: `${h.name} Main`, phone: h.phone || '', email: h.email || '', address: h.address || '', status: 'Active' }],
      features: {
        whatsapp: h.features?.whatsapp !== false,
        certificates: h.features?.certificates !== false,
        reports: h.features?.reports !== false,
        patientSignup: h.features?.patientSignup !== false,
        visitFiles: h.features?.visitFiles !== false,
        xrayImaging: h.features?.xrayImaging !== false,
      },
      allowedPages: { ...DEFAULT_ALLOWED_PAGES, ...(h.allowedPages || {}) },
      whatsappConfig: {
        accessToken: h.whatsappConfig?.accessToken || '',
        phoneNumberId: h.whatsappConfig?.phoneNumberId || '',
        businessAccountId: h.whatsappConfig?.businessAccountId || '',
        appSecret: h.whatsappConfig?.appSecret || '',
        verifyToken:
          !h.whatsappConfig?.verifyToken || h.whatsappConfig.verifyToken === 'petcare-whatsapp-verify'
            ? DEFAULT_WA_CONFIG.verifyToken
            : h.whatsappConfig.verifyToken,
        defaultCountryCode: h.whatsappConfig?.defaultCountryCode || DEFAULT_WA_CONFIG.defaultCountryCode,
        reminderTemplateName: h.whatsappConfig?.reminderTemplateName || DEFAULT_WA_CONFIG.reminderTemplateName,
        vaccineTemplateName: h.whatsappConfig?.vaccineTemplateName || DEFAULT_WA_CONFIG.vaccineTemplateName,
        groomingTemplateName: h.whatsappConfig?.groomingTemplateName || DEFAULT_WA_CONFIG.groomingTemplateName,
        prescriptionTemplateName: h.whatsappConfig?.prescriptionTemplateName || DEFAULT_WA_CONFIG.prescriptionTemplateName,
        reportTemplateName: h.whatsappConfig?.reportTemplateName || DEFAULT_WA_CONFIG.reportTemplateName,
        certificateTemplateName: h.whatsappConfig?.certificateTemplateName || DEFAULT_WA_CONFIG.certificateTemplateName,
        templateLanguage: h.whatsappConfig?.templateLanguage || DEFAULT_WA_CONFIG.templateLanguage,
      },
      adminName: h.adminName || '',
      doctorQualification: h.doctorQualification || '',
      accessStartDate: h.accessStartDate || new Date().toISOString().slice(0, 10),
      accessDurationYears: Number(h.accessDurationYears) > 0 ? Number(h.accessDurationYears) : 1,
      sellingPrice: h.sellingPrice ? String(h.sellingPrice) : '',
      adminEmail: h.adminEmail || '',
      password: '',
    });
    setModalTab('profile');
    setFormError('');
    setShowWaSecret(false);
    setModalOpen(true);
  };

  const applyPresetPages = (target: ClinicType) => {
    setForm((prev) => ({
      ...prev,
      clinicType: target,
      allowedPages: {
        ...DEFAULT_ALLOWED_PAGES,
        grooming: target === 'veterinary',
        boarding: target === 'veterinary',
        whatsapp: prev.features.whatsapp,
        certificates: prev.features.certificates,
        reports: prev.features.reports,
      },
    }));
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setFormError('Logo image must be under 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({ ...prev, logoDataUrl: String(reader.result || '') }));
    };
    reader.readAsDataURL(file);
  };

  const handleBranchLimitChange = (val: number) => {
    const limit = Math.max(1, Number.isFinite(val) ? Math.floor(val) : 1);
    setForm((prev) => ({
      ...prev,
      branchLimit: limit,
      branches: prev.branches.slice(0, limit),
    }));
  };

  const addBranchRow = () => {
    if (form.branches.length >= form.branchLimit) {
      setFormError(`Maximum branch limit (${form.branchLimit}) reached. Increase Branch Limit first.`);
      return;
    }
    setFormError('');
    setForm((prev) => ({
      ...prev,
      branches: [
        ...prev.branches,
        {
          id: `branch-${Date.now().toString(36)}`,
          name: `Branch ${prev.branches.length + 1}`,
          phone: prev.phone,
          email: prev.email,
          address: prev.address,
          status: 'Active',
        },
      ],
    }));
  };

  const handleSaveHospital = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim()) {
      setModalTab('profile');
      setFormError('Hospital name is required.');
      return;
    }
    if (!form.id && (!form.adminEmail.trim() || form.password.length < 6)) {
      setModalTab('credentials');
      setFormError('Admin email and password (minimum 6 characters) are required for a new client.');
      return;
    }
    if (form.id && form.password && form.password.length < 6) {
      setModalTab('credentials');
      setFormError('New password must be at least 6 characters.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        slug: slugifyClinic(form.slug || form.name),
        clinicType: form.clinicType,
        address: form.address.trim(),
        latitude: form.latitude.trim() === '' ? null : Number(form.latitude),
        longitude: form.longitude.trim() === '' ? null : Number(form.longitude),
        attendanceRadiusMeters: Math.max(10, Number(form.attendanceRadiusMeters) || 300),
        phone: form.phone.trim(),
        email: form.email.trim(),
        logoDataUrl: form.logoDataUrl,
        theme: form.theme || 'light',
        primaryColor: form.primaryColor || '#4C1D95',
        status: form.status,
        branchEnabled: form.branchEnabled,
        branchLimit: form.branchEnabled ? Math.max(1, form.branchLimit) : 1,
        branches: form.branches,
        features: form.features,
        allowedPages: {
          ...form.allowedPages,
          whatsapp: form.features.whatsapp,
          certificates: form.features.certificates,
          reports: form.features.reports,
        },
        whatsappConfig: form.whatsappConfig,
        adminName: form.adminName.trim() || `${form.name.trim()} Admin`,
        doctorQualification: form.doctorQualification.trim(),
        accessStartDate: form.accessStartDate.trim(),
        accessDurationYears: Math.max(0.25, Number(form.accessDurationYears) || 1),
        sellingPrice: Math.max(0, Number(form.sellingPrice) || 0),
        adminEmail: form.adminEmail.trim(),
        ...(form.password ? { password: form.password } : {}),
      };

      if (form.id) {
        await authFetch(`/superadmin/hospitals/${form.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setToast(`Updated ${form.name} successfully.`);
      } else {
        await authFetch('/superadmin/hospitals', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setToast(`Created client hospital ${form.name}.`);
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError((err as Error).message || 'Could not save client hospital.');
    } finally {
      setSaving(false);
    }
  };

  const toggleHospitalStatus = async (h: HospitalAdminRecord) => {
    const nextStatus = h.status === 'Active' ? 'Suspended' : 'Active';
    try {
      await authFetch(`/superadmin/hospitals/${h.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus }),
      });
      setToast(`${h.name} is now ${nextStatus}.`);
      await loadData();
    } catch (err) {
      setToast((err as Error).message);
    }
  };

  const deleteHospital = async (h: HospitalAdminRecord) => {
    const ok = await confirmModal({
      title: `Delete ${h.name}?`,
      message: 'This will permanently delete the hospital, its staff accounts, and ALL tenant records (patients, appointments, invoices, reports).',
      confirmText: 'Delete Permanently',
      cancelText: 'Cancel',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await authFetch(`/superadmin/hospitals/${h.id}`, { method: 'DELETE' });
      setToast(`Deleted ${h.name}.`);
      await loadData();
    } catch (err) {
      setToast((err as Error).message);
    }
  };

  const downloadCsvReport = () => {
    const headers = [
      'Hospital Name',
      'Type',
      'Status',
      'Admin Email',
      'Branches Used',
      'Branch Limit',
      'WhatsApp Connected',
      'Staff',
      'Patients',
      'Appointments',
      'Prescriptions',
      'Reports',
      'Certificates',
      'WhatsApp Sent',
      'Total Revenue (INR)',
      'Collected Revenue (INR)',
    ];
    const rows = filteredAnalytics.map((r) => [
      `"${(r.name || '').replace(/"/g, '""')}"`,
      r.clinicType,
      r.status,
      r.adminEmail,
      r.branchCount,
      r.branchLimit,
      r.whatsappConfigured ? 'Yes' : 'No',
      r.staffCount,
      r.patientsCount,
      r.appointmentsCount,
      r.prescriptionsCount,
      r.reportsCount,
      r.certificatesCount,
      r.whatsappSent,
      r.totalRevenue,
      r.collectedRevenue,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `platform-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setToast('Exported platform analytics CSV report.');
  };

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  if (!user || !isRoot) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas">
        <div className="text-sm text-ink/50">Verifying platform administrator access...</div>
      </div>
    );
  }

  const revenueChartData = filteredAnalytics.slice(0, 8).map((r) => ({
    name: r.name.length > 16 ? `${r.name.slice(0, 14)}…` : r.name,
    Revenue: r.totalRevenue,
    Collected: r.collectedRevenue,
  }));

  const typePieData = summary
    ? [
        { name: 'Veterinary Clinics', value: summary.vetHospitals },
        { name: 'Human Clinics', value: summary.humanHospitals },
      ].filter((d) => d.value > 0)
    : [];

  return (
    <div className="min-h-screen bg-canvas">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 apple-glass border-b border-ink/[0.06] px-4 md:px-8 py-3.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <CrelosiaIcon className="w-10 h-10 shrink-0 shadow-apple-sm" />
            <div>
              <h1 className="apple-heading text-[16px] font-semibold text-ink">Crelosia Super Admin Console</h1>
              <p className="text-[11.5px] text-ink/50">
                Multi-Tenant Client Management • Dynamic Meta WhatsApp • Platform Analytics
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 max-w-full">
            <div className="inline-flex max-w-full overflow-x-auto no-scrollbar rounded-[12px] bg-ink/[0.055] p-1 border border-ink/[0.05]">
              <button
                onClick={() => setMainTab('analytics')}
                className={`relative shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] text-xs font-semibold transition-colors active:scale-[0.98] ${
                  mainTab === 'analytics' ? 'text-ink' : 'text-ink/60 hover:text-ink'
                }`}
              >
                {mainTab === 'analytics' && (
                  <motion.span
                    layoutId="sa-main-tab"
                    transition={APPLE_SPRINGS.snappy}
                    className="absolute inset-0 rounded-[9px] bg-surface shadow-apple-sm border border-ink/[0.04]"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  <BarChart3 className={`w-3.5 h-3.5 ${mainTab === 'analytics' ? 'text-plum' : ''}`} />
                  Analytics &amp; Reports
                </span>
              </button>
              <button
                onClick={() => setMainTab('hospitals')}
                className={`relative shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] text-xs font-semibold transition-colors active:scale-[0.98] ${
                  mainTab === 'hospitals' ? 'text-ink' : 'text-ink/60 hover:text-ink'
                }`}
              >
                {mainTab === 'hospitals' && (
                  <motion.span
                    layoutId="sa-main-tab"
                    transition={APPLE_SPRINGS.snappy}
                    className="absolute inset-0 rounded-[9px] bg-surface shadow-apple-sm border border-ink/[0.04]"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  <Building2 className={`w-3.5 h-3.5 ${mainTab === 'hospitals' ? 'text-plum' : ''}`} />
                  Clients ({hospitals.length})
                </span>
              </button>
              <button
                onClick={() => setMainTab('wa-templates')}
                className={`relative shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] text-xs font-semibold transition-colors active:scale-[0.98] ${
                  mainTab === 'wa-templates' ? 'text-ink' : 'text-ink/60 hover:text-ink'
                }`}
              >
                {mainTab === 'wa-templates' && (
                  <motion.span
                    layoutId="sa-main-tab"
                    transition={APPLE_SPRINGS.snappy}
                    className="absolute inset-0 rounded-[9px] bg-surface shadow-apple-sm border border-ink/[0.04]"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  <MessageSquare className={`w-3.5 h-3.5 ${mainTab === 'wa-templates' ? 'text-plum' : ''}`} />
                  WhatsApp Templates
                </span>
              </button>
            </div>

            <button
              onClick={openCreateModal}
              className="hv-lift inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[11px] bg-plum text-white text-xs font-semibold hover:bg-grape shadow-apple-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Client
            </button>

            <button
              onClick={handleLogout}
              className="hv-lift flex items-center gap-1.5 px-3 py-2 rounded-[11px] border border-ink/[0.1] bg-surface hover:bg-ink/[0.04] text-ink/75 hover:text-ink text-xs font-medium shadow-apple-sm"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 md:p-8 space-y-6">
        {/* Search & Filter Row */}
        {mainTab !== 'wa-templates' && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="w-4 h-4 text-ink/40 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search hospital name, admin email, address..."
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-line bg-white text-sm text-ink focus:outline-none focus:ring-2 focus:ring-plum/20"
            />
          </div>

          <div className="flex items-center gap-2">
            {(['all', 'veterinary', 'human'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTypeFilter(t)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  typeFilter === t
                    ? 'bg-plum text-white border-plum'
                    : 'bg-white text-ink/70 border-line hover:bg-lilac/40'
                }`}
              >
                {t === 'all' ? 'All Clinics' : t === 'veterinary' ? 'Veterinary' : 'Human Medical'}
              </button>
            ))}

            {mainTab === 'analytics' && (
              <button
                onClick={downloadCsvReport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line bg-white hover:bg-lilac/40 text-xs font-semibold text-plum"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV Report
              </button>
            )}
          </div>
        </div>
        )}

        {loading ? (
          <div className="py-16 text-center text-sm text-ink/50">Loading platform metrics & client hospitals...</div>
        ) : mainTab === 'analytics' ? (
          <>
            {/* KPI Summary Cards */}
            {summary && (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                <div className="bg-white rounded-2xl border border-line p-4 shadow-soft">
                  <div className="flex items-center gap-2 text-xs text-ink/50 font-medium">
                    <Building2 className="w-4 h-4 text-plum" />
                    Client Hospitals
                  </div>
                  <div className="text-2xl font-bold text-ink mt-1">{summary.totalHospitals}</div>
                  <div className="text-[11px] text-ink/55 mt-0.5">
                    {summary.vetHospitals} Vet • {summary.humanHospitals} Human
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-line p-4 shadow-soft">
                  <div className="flex items-center gap-2 text-xs text-ink/50 font-medium">
                    <IndianRupee className="w-4 h-4 text-emerald-600" />
                    Platform Revenue
                  </div>
                  <div className="text-2xl font-bold text-ink mt-1">
                    ₹{summary.totalRevenue.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[11px] text-emerald-700 mt-0.5">
                    ₹{summary.collectedRevenue.toLocaleString('en-IN')} collected
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-line p-4 shadow-soft">
                  <div className="flex items-center gap-2 text-xs text-ink/50 font-medium">
                    <Users className="w-4 h-4 text-sky-600" />
                    Total Patients
                  </div>
                  <div className="text-2xl font-bold text-ink mt-1">{summary.totalPatients}</div>
                  <div className="text-[11px] text-ink/55 mt-0.5">{summary.totalStaff} staff members</div>
                </div>

                <div className="bg-white rounded-2xl border border-line p-4 shadow-soft">
                  <div className="flex items-center gap-2 text-xs text-ink/50 font-medium">
                    <CalendarDays className="w-4 h-4 text-amber-600" />
                    Appointments & Rx
                  </div>
                  <div className="text-2xl font-bold text-ink mt-1">{summary.totalAppointments}</div>
                  <div className="text-[11px] text-ink/55 mt-0.5">{summary.totalPrescriptions} prescriptions</div>
                </div>

                <div className="bg-white rounded-2xl border border-line p-4 shadow-soft">
                  <div className="flex items-center gap-2 text-xs text-ink/50 font-medium">
                    <FileText className="w-4 h-4 text-indigo-600" />
                    Reports & Certs
                  </div>
                  <div className="text-2xl font-bold text-ink mt-1">
                    {summary.totalReports + summary.totalCertificates}
                  </div>
                  <div className="text-[11px] text-ink/55 mt-0.5">
                    {summary.totalReports} reports • {summary.totalCertificates} certs
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-line p-4 shadow-soft">
                  <div className="flex items-center gap-2 text-xs text-ink/50 font-medium">
                    <MessageSquare className="w-4 h-4 text-emerald-600" />
                    WhatsApp Sent
                  </div>
                  <div className="text-2xl font-bold text-ink mt-1">{summary.totalWhatsappSent}</div>
                  <div className="text-[11px] text-ink/55 mt-0.5">
                    {summary.activeHospitals} active hospitals
                  </div>
                </div>
              </div>
            )}

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 bg-white rounded-2xl border border-line p-5 shadow-soft">
                <h2 className="text-sm font-semibold text-ink mb-4">Revenue Comparison by Client Hospital (INR)</h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={revenueChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="Revenue" fill="#4C1D95" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="Collected" fill="#10B981" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-line p-5 shadow-soft">
                <h2 className="text-sm font-semibold text-ink mb-4">Hospital Specialization Mix</h2>
                <div className="h-64 flex flex-col items-center justify-center">
                  {typePieData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={typePieData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={50}
                          outerRadius={80}
                          paddingAngle={4}
                        >
                          {typePieData.map((_, idx) => (
                            <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="text-xs text-ink/40">No hospital data</div>
                  )}
                </div>
              </div>
            </div>

            {/* Per-Hospital Analytics Table */}
            <div className="bg-white rounded-2xl border border-line shadow-soft overflow-hidden">
              <div className="px-5 py-4 border-b border-line flex items-center justify-between">
                <h2 className="text-sm font-semibold text-ink">Client Hospital Performance Breakdown</h2>
                <span className="text-xs text-ink/50">{filteredAnalytics.length} client(s)</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-canvas text-ink/60 border-b border-line">
                      <th className="py-3 px-4 font-semibold">Hospital</th>
                      <th className="py-3 px-3 font-semibold">Type</th>
                      <th className="py-3 px-3 font-semibold">Branches</th>
                      <th className="py-3 px-3 font-semibold text-right">Patients</th>
                      <th className="py-3 px-3 font-semibold text-right">Appts</th>
                      <th className="py-3 px-3 font-semibold text-right">Rx</th>
                      <th className="py-3 px-3 font-semibold text-right">Reports / Certs</th>
                      <th className="py-3 px-3 font-semibold text-right">WA Sent</th>
                      <th className="py-3 px-3 font-semibold text-right">Clinic Revenue (₹)</th>
                      <th className="py-3 px-3 font-semibold text-right">Sold Price (₹)</th>
                      <th className="py-3 px-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filteredAnalytics.map((r) => (
                      <tr key={r.id} className="hover:bg-lilac/20">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-ink">{r.name}</div>
                          <div className="text-[11px] text-ink/50">{r.adminEmail}</div>
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${
                              r.clinicType === 'human'
                                ? 'bg-sky-100 text-sky-700'
                                : 'bg-lilac text-plum'
                            }`}
                          >
                            {r.clinicType === 'human' ? (
                              <>
                                <Stethoscope className="w-3 h-3" /> Human
                              </>
                            ) : (
                              <>
                                <PawPrint className="w-3 h-3" /> Veterinary
                              </>
                            )}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          {r.branchEnabled ? `${r.branchCount} / ${r.branchLimit}` : 'Single'}
                        </td>
                        <td className="py-3 px-3 text-right font-medium">{r.patientsCount}</td>
                        <td className="py-3 px-3 text-right">{r.appointmentsCount}</td>
                        <td className="py-3 px-3 text-right">{r.prescriptionsCount}</td>
                        <td className="py-3 px-3 text-right">
                          {r.reportsCount} / {r.certificatesCount}
                        </td>
                        <td className="py-3 px-3 text-right">{r.whatsappSent}</td>
                        <td className="py-3 px-3 text-right font-semibold text-ink">
                          ₹{r.totalRevenue.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-plum">
                          ₹{(r.sellingPrice || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              r.status === 'Active'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {r.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : mainTab === 'hospitals' ? (
          /* Client Hospitals Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredHospitals.map((h) => {
              const enabledPageCount = Object.values(h.allowedPages || {}).filter(Boolean).length;
              return (
                <div
                  key={h.id}
                  className="bg-white rounded-2xl border border-line shadow-soft p-5 flex flex-col justify-between gap-4 hover:border-plum/30 transition-all"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {h.logoDataUrl ? (
                          <img
                            src={h.logoDataUrl}
                            alt={h.name}
                            className="w-11 h-11 rounded-xl object-contain border border-line bg-white shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-xl bg-lilac text-plum flex items-center justify-center shrink-0">
                            {h.clinicType === 'human' ? (
                              <Stethoscope className="w-5 h-5" />
                            ) : (
                              <PawPrint className="w-5 h-5" />
                            )}
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3 className="font-semibold text-ink text-sm truncate">{h.name}</h3>
                          <p className="text-[11px] text-ink/50 truncate">{h.adminEmail || h.email}</p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          h.status === 'Active'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {h.status}
                      </span>
                    </div>

                    <p className="text-xs text-ink/60 line-clamp-2 min-h-[32px]">
                      {h.address || 'No clinic address set'}
                    </p>

                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      <span
                        className={`px-2 py-0.5 rounded-md font-medium ${
                          h.clinicType === 'human'
                            ? 'bg-sky-50 text-sky-700 border border-sky-200'
                            : 'bg-lilac text-plum border border-plum/15'
                        }`}
                      >
                        {h.clinicType === 'human' ? 'Human Medical' : 'Veterinary'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-canvas border border-line text-ink/70">
                        {h.branchEnabled
                          ? `${h.branches?.length || 0} / ${h.branchLimit} branches`
                          : 'Single Branch'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-canvas border border-line text-ink/70">
                        {enabledPageCount} pages enabled
                      </span>
                      {h.accessEndDate && (
                        <span
                          className={`px-2 py-0.5 rounded-md border ${
                            new Date().toISOString().slice(0, 10) > h.accessEndDate
                              ? 'bg-rose-50 text-rose-700 border-rose-200 font-semibold'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                        >
                          {new Date().toISOString().slice(0, 10) > h.accessEndDate
                            ? `Expired: ${h.accessEndDate}`
                            : `Valid until: ${h.accessEndDate} (${h.accessDurationYears || 1}y)`}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-md bg-lilac text-plum border border-plum/15 font-semibold">
                        Sold: ₹{(h.sellingPrice || 0).toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1 text-[10px] font-semibold">
                      <span
                        className={`px-2 py-0.5 rounded-full ${
                          h.features?.whatsapp
                            ? h.whatsappConfigured
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-amber-100 text-amber-800'
                            : 'bg-ink/10 text-ink/45'
                        }`}
                      >
                        {h.features?.whatsapp
                          ? h.whatsappConfigured
                            ? 'WhatsApp: Connected'
                            : 'WhatsApp: Needs Meta Keys'
                          : 'WhatsApp: Off'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full ${
                          h.features?.reports ? 'bg-indigo-100 text-indigo-700' : 'bg-ink/10 text-ink/45'
                        }`}
                      >
                        Reports: {h.features?.reports ? 'On' : 'Off'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full ${
                          h.features?.certificates ? 'bg-purple-100 text-purple-700' : 'bg-ink/10 text-ink/45'
                        }`}
                      >
                        Certs: {h.features?.certificates ? 'On' : 'Off'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full ${
                          h.features?.patientSignup !== false ? 'bg-sky-100 text-sky-700' : 'bg-ink/10 text-ink/45'
                        }`}
                      >
                        Patient Signup: {h.features?.patientSignup !== false ? 'On' : 'Off'}
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-line flex items-center justify-between gap-2">
                    <button
                      onClick={() => openEditModal(h)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-lilac/60 hover:bg-lilac text-plum text-xs font-semibold"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Configure Client
                    </button>

                    <button
                      onClick={() => toggleHospitalStatus(h)}
                      title={h.status === 'Active' ? 'Suspend Hospital' : 'Activate Hospital'}
                      className="p-2 rounded-lg border border-line hover:bg-amber-50 text-ink/60 hover:text-amber-700"
                    >
                      <Power className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => deleteHospital(h)}
                      title="Delete Hospital"
                      className="p-2 rounded-lg border border-line hover:bg-rose-50 text-ink/60 hover:text-rose-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <SuperAdminWhatsAppTemplates hospitals={hospitals} onToast={setToast} />
        )}
      </main>

      {/* Create / Edit Client Hospital Modal */}
      <AnimatePresence>
      {modalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/35 backdrop-blur-[6px]"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={APPLE_SPRINGS.ui}
            className="bg-surface rounded-[24px] border border-ink/[0.08] shadow-apple-sheet w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden"
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-ink/[0.06] flex items-center justify-between bg-surface/85 backdrop-blur-xl">
              <div>
                <h2 className="apple-heading text-[16px] font-semibold text-ink">
                  {form.id ? `Configure Client: ${form.name}` : 'Add New Client Hospital'}
                </h2>
                <p className="text-xs text-ink/50">
                  Manage branding, clinic type, branch limits, page toggles, Meta WhatsApp API & admin login
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="hv-icon w-8 h-8 rounded-full bg-ink/[0.05] hover:bg-ink/[0.1] text-ink/60 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Section Tabs */}
            <div className="px-6 py-2.5 border-b border-line bg-canvas/50 flex flex-nowrap overflow-x-auto no-scrollbar gap-1.5">
              {(
                [
                  { id: 'profile', label: '1. Profile & Branding', icon: Palette },
                  { id: 'branches', label: '2. Branches & Limit', icon: GitBranch },
                  { id: 'pages', label: '3. Features & Page Access', icon: LayoutGrid },
                  { id: 'whatsapp', label: '4. Meta WhatsApp API', icon: MessageSquare },
                  { id: 'credentials', label: '5. Admin Account', icon: KeyRound },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setModalTab(tab.id)}
                    className={`inline-flex items-center shrink-0 whitespace-nowrap gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      modalTab === tab.id
                        ? 'bg-plum text-white shadow-sm'
                        : 'bg-white text-ink/70 border border-line hover:bg-lilac/40'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Form Body */}
            <form onSubmit={handleSaveHospital} className="flex-1 overflow-y-auto p-6 space-y-5">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                  {formError}
                </div>
              )}

              {modalTab === 'profile' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        Hospital / Clinic Name *
                      </label>
                      <input
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        placeholder="e.g. Apex Care Multispeciality Clinic"
                        className="w-full h-10 px-3 rounded-xl border border-line text-sm"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        Target Clinic Specialty *
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {(['veterinary', 'human'] as const).map((ct) => (
                          <button
                            key={ct}
                            type="button"
                            onClick={() => applyPresetPages(ct)}
                            className={`h-10 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                              form.clinicType === ct
                                ? 'bg-lilac border-plum text-plum'
                                : 'bg-white border-line text-ink/60 hover:bg-canvas'
                            }`}
                          >
                            {ct === 'veterinary' ? (
                              <>
                                <PawPrint className="w-4 h-4" /> Veterinary Doctor
                              </>
                            ) : (
                              <>
                                <Stethoscope className="w-4 h-4" /> Human Doctor
                              </>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">Phone</label>
                      <input
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        placeholder="+91 98765 43210"
                        className="w-full h-10 px-3 rounded-xl border border-line text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">Hospital Email</label>
                      <input
                        type="email"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        placeholder="info@hospital.com"
                        className="w-full h-10 px-3 rounded-xl border border-line text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1">Hospital Address</label>
                    <textarea
                      rows={2}
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      placeholder="Full clinic street address, city, state"
                      className="w-full p-3 rounded-xl border border-line text-sm"
                    />
                  </div>

                  {/* Attendance Geo-Fence Coordinates */}
                  <div className="rounded-xl border border-line bg-canvas/50 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-ink flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-plum" />
                          Staff Attendance Geo-Fence Location
                        </div>
                        <p className="text-[11px] text-ink/55 mt-0.5">
                          Used when staff punch In / Out. When set, staff must be inside the radius to punch attendance.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (typeof navigator === 'undefined' || !navigator.geolocation) {
                            setFormError('GPS location detection is not supported in this browser.');
                            return;
                          }
                          navigator.geolocation.getCurrentPosition(
                            (pos) => {
                              setForm((prev) => ({
                                ...prev,
                                latitude: pos.coords.latitude.toFixed(6),
                                longitude: pos.coords.longitude.toFixed(6),
                              }));
                            },
                            () => setFormError('Could not read GPS location. Allow browser location permission or enter coordinates manually.'),
                            { enableHighAccuracy: true, timeout: 10000 },
                          );
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-lilac text-plum text-xs font-semibold hover:bg-plum hover:text-white transition-colors"
                      >
                        <MapPin className="w-3.5 h-3.5" /> Use Current GPS
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-ink/70 mb-1">Latitude</label>
                        <input
                          type="number"
                          step="any"
                          value={form.latitude}
                          onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                          placeholder="e.g. 21.205200"
                          className="w-full h-9 px-3 rounded-lg border border-line text-xs bg-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-ink/70 mb-1">Longitude</label>
                        <input
                          type="number"
                          step="any"
                          value={form.longitude}
                          onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                          placeholder="e.g. 72.837400"
                          className="w-full h-9 px-3 rounded-lg border border-line text-xs bg-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-ink/70 mb-1">Allowed Radius (m)</label>
                        <input
                          type="number"
                          min={10}
                          value={form.attendanceRadiusMeters}
                          onChange={(e) => setForm({ ...form, attendanceRadiusMeters: e.target.value })}
                          placeholder="300"
                          className="w-full h-9 px-3 rounded-lg border border-line text-xs bg-white font-mono"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Subscription & Access Period */}
                  <div className="rounded-xl border border-line bg-canvas/50 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-ink flex items-center gap-1.5">
                          <CalendarDays className="w-3.5 h-3.5 text-plum" />
                          Clinic Software Access Period
                        </div>
                        <p className="text-[11px] text-ink/55 mt-0.5">
                          Set the start date and how many years this hospital gets software access.
                        </p>
                      </div>
                      {computeEndDatePreview(form.accessStartDate, form.accessDurationYears) && (
                        <span className="px-2.5 py-1 rounded-full bg-lilac text-plum text-[11px] font-semibold">
                          Expires: {computeEndDatePreview(form.accessStartDate, form.accessDurationYears)}
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-ink/70 mb-1">Start Date</label>
                        <input
                          type="date"
                          value={form.accessStartDate}
                          onChange={(e) => setForm({ ...form, accessStartDate: e.target.value })}
                          className="w-full h-9 px-3 rounded-lg border border-line text-xs bg-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-ink/70 mb-1">Access Duration (Years)</label>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={1}
                            max={50}
                            step={1}
                            value={form.accessDurationYears}
                            onChange={(e) => setForm({ ...form, accessDurationYears: Math.max(1, Number(e.target.value) || 1) })}
                            className="w-20 h-9 px-2.5 rounded-lg border border-line text-xs bg-white font-mono"
                          />
                          <div className="flex items-center gap-1 flex-wrap">
                            {[1, 2, 3, 5].map((yr) => (
                              <button
                                key={yr}
                                type="button"
                                onClick={() => setForm({ ...form, accessDurationYears: yr })}
                                className={`px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                                  form.accessDurationYears === yr
                                    ? 'bg-plum text-white border-plum'
                                    : 'bg-white text-ink/70 border-line hover:bg-lilac/40'
                                }`}
                              >
                                {yr}y
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-ink/70 mb-1">Selling Amount (₹)</label>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={form.sellingPrice}
                          onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
                          placeholder="e.g. 15000"
                          className="w-full h-9 px-3 rounded-lg border border-line text-xs bg-white font-mono"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-line">
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        Hospital Logo (Optional)
                      </label>
                      <div className="flex items-center gap-3">
                        {form.logoDataUrl ? (
                          <img
                            src={form.logoDataUrl}
                            alt="Logo preview"
                            className="w-12 h-12 rounded-xl object-contain border border-line bg-white"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl border border-dashed border-line bg-canvas flex items-center justify-center text-[10px] text-ink/40">
                            Default
                          </div>
                        )}
                        <div className="flex flex-col gap-1">
                          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line bg-white hover:bg-lilac/40 text-xs font-medium cursor-pointer">
                            <Upload className="w-3.5 h-3.5 text-plum" />
                            Upload Logo
                            <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                          </label>
                          {form.logoDataUrl && (
                            <button
                              type="button"
                              onClick={() => setForm({ ...form, logoDataUrl: '' })}
                              className="text-[11px] text-rose-600 text-left hover:underline"
                            >
                              Reset to default logo
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        Theme Preset (Defaults to Light)
                      </label>
                      <select
                        value={form.theme}
                        onChange={(e) => setForm({ ...form, theme: e.target.value as HospitalForm['theme'] })}
                        className="w-full h-10 px-3 rounded-xl border border-line text-sm bg-white"
                      >
                        <option value="light">Light (Default)</option>
                        <option value="plum">Royal Plum</option>
                        <option value="coral">Warm Coral</option>
                        <option value="dark">Dark Mode</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        Accent Color (Default #4C1D95)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={form.primaryColor || '#4C1D95'}
                          onChange={(e) => setForm({ ...form, primaryColor: e.target.value })}
                          className="h-10 w-12 rounded-lg border border-line cursor-pointer"
                        />
                        <input
                          value={form.primaryColor}
                          onChange={(e) => setForm({ ...form, primaryColor: e.target.value })}
                          className="flex-1 h-10 px-3 rounded-xl border border-line text-sm font-mono"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {modalTab === 'branches' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-canvas border border-line">
                    <div>
                      <div className="text-sm font-semibold text-ink">Multi-Branch Option</div>
                      <p className="text-xs text-ink/55">
                        Allow this client hospital to operate multiple clinic branches and switch views
                      </p>
                    </div>
                    <Toggle
                      checked={form.branchEnabled}
                      onChange={(val) =>
                        setForm((prev) => ({
                          ...prev,
                          branchEnabled: val,
                          branchLimit: val ? Math.max(1, prev.branchLimit) : 1,
                          branches: val ? prev.branches : prev.branches.slice(0, 1),
                        }))
                      }
                      label="Enable multi-branch"
                    />
                  </div>

                  {form.branchEnabled && (
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        Maximum Branch Limit Allowed
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={form.branchLimit}
                        onChange={(e) => handleBranchLimitChange(Number(e.target.value))}
                        className="w-40 h-10 px-3 rounded-xl border border-line text-sm"
                      />
                      <p className="text-[11px] text-ink/50 mt-1">
                        The hospital admin cannot create more than {form.branchLimit} branch(es) from their panel.
                      </p>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold text-ink uppercase tracking-wider">
                        Configured Branches ({form.branches.length} / {form.branchEnabled ? form.branchLimit : 1})
                      </h3>
                      {form.branchEnabled && form.branches.length < form.branchLimit && (
                        <button
                          type="button"
                          onClick={addBranchRow}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-lilac text-plum text-xs font-semibold"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Branch
                        </button>
                      )}
                    </div>

                    {form.branches.map((br, idx) => (
                      <div key={br.id} className="grid grid-cols-1 md:grid-cols-12 gap-2 p-3 rounded-xl border border-line bg-canvas/40">
                        <div className="md:col-span-4">
                          <input
                            value={br.name}
                            onChange={(e) => {
                              const next = [...form.branches];
                              next[idx] = { ...next[idx], name: e.target.value };
                              setForm({ ...form, branches: next });
                            }}
                            placeholder="Branch Name"
                            className="w-full h-9 px-2.5 rounded-lg border border-line text-xs bg-white"
                          />
                        </div>
                        <div className="md:col-span-3">
                          <input
                            value={br.phone}
                            onChange={(e) => {
                              const next = [...form.branches];
                              next[idx] = { ...next[idx], phone: e.target.value };
                              setForm({ ...form, branches: next });
                            }}
                            placeholder="Phone"
                            className="w-full h-9 px-2.5 rounded-lg border border-line text-xs bg-white"
                          />
                        </div>
                        <div className="md:col-span-4">
                          <input
                            value={br.address}
                            onChange={(e) => {
                              const next = [...form.branches];
                              next[idx] = { ...next[idx], address: e.target.value };
                              setForm({ ...form, branches: next });
                            }}
                            placeholder="Address"
                            className="w-full h-9 px-2.5 rounded-lg border border-line text-xs bg-white"
                          />
                        </div>
                        <div className="md:col-span-1 flex items-center justify-end">
                          {form.branches.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  branches: prev.branches.filter((_, i) => i !== idx),
                                }))
                              }
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {modalTab === 'pages' && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-xs font-semibold text-ink uppercase tracking-wider mb-2.5">
                      Core Module Feature Toggles
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {[
                        {
                          key: 'whatsapp' as const,
                          label: 'WhatsApp Messaging',
                          desc: 'Reminders, reports & cert sharing',
                          icon: MessageSquare,
                          hasPage: true,
                        },
                        {
                          key: 'reports' as const,
                          label: 'Diagnostic Reports & OCR',
                          desc: 'Lab panels & report PDF builder',
                          icon: FileText,
                          hasPage: true,
                        },
                        {
                          key: 'certificates' as const,
                          label: 'Certificates',
                          desc: 'Medical, fitness & vaccination certs',
                          icon: Award,
                          hasPage: true,
                        },
                        {
                          key: 'patientSignup' as const,
                          label: 'Patient Online Signup & Portal',
                          desc: 'Self-signup URL, pets & online booking',
                          icon: Users,
                          hasPage: false,
                        },
                        {
                          key: 'visitFiles' as const,
                          label: 'Patient Visit Files & Case Timeline',
                          desc: 'Unified visit records, complaints, vitals & quick Rx',
                          icon: ClipboardList,
                          hasPage: false,
                        },
                        {
                          key: 'xrayImaging' as const,
                          label: 'X-Ray & Radiology Upload / Viewer',
                          desc: 'Dedicated X-Ray page, DICOM/scan uploads, annotations & viewer',
                          icon: ImageIcon,
                          hasPage: 'radiology' as const,
                        },
                      ].map((item) => {
                        const Icon = item.icon;
                        const checked = form.features[item.key];
                        return (
                          <div
                            key={item.key}
                            className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-line bg-canvas/40"
                          >
                            <div className="flex items-center gap-2.5">
                              <Icon className="w-4 h-4 text-plum shrink-0" />
                              <div>
                                <div className="text-xs font-semibold text-ink">{item.label}</div>
                                <div className="text-[11px] text-ink/50">{item.desc}</div>
                              </div>
                            </div>
                            <Toggle
                              checked={checked}
                              onChange={(val) =>
                                setForm((prev) => ({
                                  ...prev,
                                  features: { ...prev.features, [item.key]: val },
                                  ...(item.hasPage
                                    ? {
                                        allowedPages: {
                                          ...prev.allowedPages,
                                          [typeof item.hasPage === 'string' ? item.hasPage : item.key]: val,
                                        },
                                      }
                                    : {}),
                                }))
                              }
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <div>
                        <h3 className="text-xs font-semibold text-ink uppercase tracking-wider">
                          Page-by-Page Access Control
                        </h3>
                        <p className="text-[11px] text-ink/50">
                          Hide unneeded modules (for instance, turn off Grooming & Boarding for Human doctors)
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => applyPresetPages('human')}
                          className="px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 text-sky-700 text-[11px] font-semibold"
                        >
                          Human Doctor Preset
                        </button>
                        <button
                          type="button"
                          onClick={() => applyPresetPages('veterinary')}
                          className="px-2.5 py-1 rounded-lg bg-lilac border border-plum/20 text-plum text-[11px] font-semibold"
                        >
                          Veterinary Preset
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {ALL_PAGE_TOGGLES.map((page) => {
                        const checked = form.allowedPages[page.key as Module] !== false;
                        return (
                          <div
                            key={page.key}
                            className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border transition-colors ${
                              checked
                                ? 'bg-white border-plum/25 text-ink'
                                : 'bg-canvas/60 border-line text-ink/45'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">{page.label}</div>
                              <div className="text-[10px] text-ink/45">
                                {page.category}
                                {page.vetOnly ? ' • Vet Only' : ''}
                              </div>
                            </div>
                            <Toggle
                              checked={checked}
                              label={page.label}
                              onChange={(val) => {
                                setForm((prev) => ({
                                  ...prev,
                                  allowedPages: { ...prev.allowedPages, [page.key]: val },
                                  ...(page.key === 'reports' || page.key === 'certificates'
                                    ? { features: { ...prev.features, [page.key]: val } }
                                    : {}),
                                }));
                              }}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {modalTab === 'whatsapp' && (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                    Each hospital uses its own dedicated Meta WhatsApp Cloud API credentials stored in the database.
                    Appointment reminders, PDF reports, and certificates will be sent using this hospital&apos;s Meta account.
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-semibold text-ink">Meta Permanent Access Token</label>
                        <button
                          type="button"
                          onClick={() => setShowWaSecret((v) => !v)}
                          className="inline-flex items-center gap-1 text-[11px] text-plum font-medium"
                        >
                          {showWaSecret ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                          {showWaSecret ? 'Hide Secrets' : 'Reveal Secrets'}
                        </button>
                      </div>
                      <input
                        type={showWaSecret ? 'text' : 'password'}
                        value={form.whatsappConfig.accessToken}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            whatsappConfig: { ...form.whatsappConfig, accessToken: e.target.value },
                          })
                        }
                        placeholder="EAAG..."
                        className="w-full h-10 px-3 rounded-xl border border-line text-xs font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">Phone Number ID</label>
                      <input
                        value={form.whatsappConfig.phoneNumberId}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            whatsappConfig: { ...form.whatsappConfig, phoneNumberId: e.target.value },
                          })
                        }
                        placeholder="e.g. 582394123456789"
                        className="w-full h-10 px-3 rounded-xl border border-line text-xs font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        WhatsApp Business Account ID (WABA ID)
                      </label>
                      <input
                        value={form.whatsappConfig.businessAccountId}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            whatsappConfig: { ...form.whatsappConfig, businessAccountId: e.target.value },
                          })
                        }
                        placeholder="e.g. 123456789012345"
                        className="w-full h-10 px-3 rounded-xl border border-line text-xs font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">Meta App Secret</label>
                      <input
                        type={showWaSecret ? 'text' : 'password'}
                        value={form.whatsappConfig.appSecret}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            whatsappConfig: { ...form.whatsappConfig, appSecret: e.target.value },
                          })
                        }
                        placeholder="32-char Meta App Secret"
                        className="w-full h-10 px-3 rounded-xl border border-line text-xs font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">Webhook Verify Token</label>
                      <input
                        value={form.whatsappConfig.verifyToken}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            whatsappConfig: { ...form.whatsappConfig, verifyToken: e.target.value },
                          })
                        }
                        placeholder="crelosia-whatsapp-verify"
                        className="w-full h-10 px-3 rounded-xl border border-line text-xs font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">Default Country Code</label>
                      <input
                        value={form.whatsappConfig.defaultCountryCode}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            whatsappConfig: { ...form.whatsappConfig, defaultCountryCode: e.target.value },
                          })
                        }
                        placeholder="91"
                        className="w-full h-10 px-3 rounded-xl border border-line text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">Template Language</label>
                      <input
                        value={form.whatsappConfig.templateLanguage}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            whatsappConfig: { ...form.whatsappConfig, templateLanguage: e.target.value },
                          })
                        }
                        placeholder="en"
                        className="w-full h-10 px-3 rounded-xl border border-line text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">Appointment Reminder Template</label>
                      <input
                        value={form.whatsappConfig.reminderTemplateName}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            whatsappConfig: { ...form.whatsappConfig, reminderTemplateName: e.target.value },
                          })
                        }
                        placeholder="appointment_reminder_24h"
                        className="w-full h-10 px-3 rounded-xl border border-line text-xs font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">Vaccination Due Template</label>
                      <input
                        value={form.whatsappConfig.vaccineTemplateName}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            whatsappConfig: { ...form.whatsappConfig, vaccineTemplateName: e.target.value },
                          })
                        }
                        placeholder="vaccine_due_reminder"
                        className="w-full h-10 px-3 rounded-xl border border-line text-xs font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">Grooming Pickup Template</label>
                      <input
                        value={form.whatsappConfig.groomingTemplateName}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            whatsappConfig: { ...form.whatsappConfig, groomingTemplateName: e.target.value },
                          })
                        }
                        placeholder="grooming_pickup_ready"
                        className="w-full h-10 px-3 rounded-xl border border-line text-xs font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">OPD &amp; Rx PDF Template</label>
                      <input
                        value={form.whatsappConfig.prescriptionTemplateName}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            whatsappConfig: { ...form.whatsappConfig, prescriptionTemplateName: e.target.value },
                          })
                        }
                        placeholder="crelosia_prescription"
                        className="w-full h-10 px-3 rounded-xl border border-line text-xs font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">Report Template Name</label>
                      <input
                        value={form.whatsappConfig.reportTemplateName}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            whatsappConfig: { ...form.whatsappConfig, reportTemplateName: e.target.value },
                          })
                        }
                        placeholder="pet_report"
                        className="w-full h-10 px-3 rounded-xl border border-line text-xs font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">Certificate Template Name</label>
                      <input
                        value={form.whatsappConfig.certificateTemplateName}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            whatsappConfig: { ...form.whatsappConfig, certificateTemplateName: e.target.value },
                          })
                        }
                        placeholder="pet_certificate"
                        className="w-full h-10 px-3 rounded-xl border border-line text-xs font-mono"
                      />
                    </div>
                  </div>
                </div>
              )}

              {modalTab === 'credentials' && (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-lilac/40 border border-plum/15 text-xs text-ink/70">
                    These credentials create the primary <strong>Admin</strong> administrator login for this
                    hospital. Their login is isolated to this client&apos;s data only.
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">Primary Admin / Doctor Name</label>
                      <input
                        value={form.adminName}
                        onChange={(e) => setForm({ ...form, adminName: e.target.value })}
                        placeholder="e.g. Dr. Rajesh Mehta"
                        className="w-full h-10 px-3 rounded-xl border border-line text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        Doctor Qualification (Printed on Reports &amp; Certificates)
                      </label>
                      <input
                        value={form.doctorQualification}
                        onChange={(e) => setForm({ ...form, doctorQualification: e.target.value })}
                        placeholder="e.g. M.V.Sc (Surgery & Radiology) / M.B.B.S., M.D."
                        className="w-full h-10 px-3 rounded-xl border border-line text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">Admin Login Email *</label>
                      <input
                        type="email"
                        value={form.adminEmail}
                        onChange={(e) => setForm({ ...form, adminEmail: e.target.value })}
                        placeholder="admin@hospital.com"
                        className="w-full h-10 px-3 rounded-xl border border-line text-sm"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        {form.id ? 'Reset Admin Password (leave blank to keep unchanged)' : 'Create Password *'}
                      </label>
                      <input
                        type="password"
                        value={form.password}
                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                        placeholder={form.id ? 'Enter new password to reset...' : 'Minimum 6 characters'}
                        className="w-full h-10 px-3 rounded-xl border border-line text-sm"
                        required={!form.id}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Footer Actions */}
              <div className="pt-4 border-t border-line flex items-center justify-between gap-3">
                <div className="text-[11px] text-ink/50 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Isolated single-DB multi-tenant client record
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-line text-xs font-semibold text-ink/70 hover:bg-canvas"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-xl bg-plum text-white text-xs font-semibold hover:bg-plum/90 disabled:opacity-50"
                  >
                    {saving ? 'Saving...' : form.id ? 'Save Client Changes' : 'Create Client Hospital'}
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      <AnimatePresence>
      {toast && (
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.96 }}
          transition={APPLE_SPRINGS.snappy}
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 rounded-full bg-ink/90 backdrop-blur-xl text-white text-xs font-medium shadow-apple-sheet"
        >
          <span>{toast}</span>
          <button type="button" onClick={() => setToast('')} className="text-white/70 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
}
