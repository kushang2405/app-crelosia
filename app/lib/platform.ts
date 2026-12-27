/**
 * Platform configuration: clinics, branches, roles, permissions, and navigation.
 */

import {
  LayoutDashboard,
  PawPrint,
  CalendarDays,
  Pill,
  Scissors,
  Hotel,
  Receipt,
  Users,
  Clock,
  Settings,
  Stethoscope as SurgeryIcon,
  FlaskConical as LabIcon,
  BarChart3 as AnalyticsIcon,
  ClipboardList as ReportsIcon,
  Award as CertificateIcon,
  CalendarCheck,
  Syringe,
  Activity,
  Building2,
  FileText,
  UserRound,
  ScanLine,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { HospitalProfile } from './hospital';
import type { FeatureToggles } from './features';

/* ─────────────────────────────────────────────────────────
   Clinics & Branches (Defaults for unauthenticated fallback)
   ───────────────────────────────────────────────────────── */

export type Clinic = {
  id: string;
  name: string;
  legalName: string;
  phone: string;
  email: string;
  address: string;
};

export type Branch = {
  id: string;
  clinicId: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  status: 'Active' | 'Inactive';
};

export const clinics: Clinic[] = [
  {
    id: 'clinic-default',
    name: 'Crelosia Clinic',
    legalName: 'Crelosia Clinic',
    phone: '',
    email: '',
    address: '',
  },
];

export const branches: Branch[] = [
  {
    id: 'branch-main',
    clinicId: 'clinic-default',
    name: 'Main Branch',
    phone: '',
    email: '',
    address: '',
    status: 'Active',
  },
];

export const branchNames = branches.map((b) => b.name);

export function branchById(id: string): Branch | undefined {
  return branches.find((b) => b.id === id);
}

/* ─────────────────────────────────────────────────────────
   Roles
   ───────────────────────────────────────────────────────── */

export type Role =
  | 'Super Admin'
  | 'Admin'
  | 'Clinic Owner'
  | 'Branch Manager'
  | 'Veterinarian'
  | 'Doctor'
  | 'Specialist'
  | 'Surgeon'
  | 'Receptionist'
  | 'Veterinary Nurse'
  | 'Staff Nurse'
  | 'Laboratory Technician'
  | 'Pharmacist'
  | 'Groomer'
  | 'Boarding Staff'
  | 'Accountant'
  | 'Inventory Manager'
  | 'Pet Owner'
  | 'Patient'
  | 'Staff';

export const DOCTOR_ROLES: Role[] = ['Veterinarian', 'Doctor', 'Specialist', 'Surgeon'];

export const allRoles: Role[] = [
  'Super Admin',
  'Admin',
  'Clinic Owner',
  'Branch Manager',
  'Veterinarian',
  'Doctor',
  'Specialist',
  'Surgeon',
  'Receptionist',
  'Veterinary Nurse',
  'Staff Nurse',
  'Laboratory Technician',
  'Pharmacist',
  'Groomer',
  'Boarding Staff',
  'Accountant',
  'Inventory Manager',
  'Pet Owner',
  'Patient',
  'Staff',
];

export type RoleInfo = {
  label: Role;
  description: string;
  scope: 'platform' | 'clinic' | 'branch' | 'individual';
  badgeColor: string;
};

export const roleInfo: Record<Role, RoleInfo> = {
  'Super Admin': {
    label: 'Super Admin',
    description: 'Full platform control across all clinics and branches',
    scope: 'platform',
    badgeColor: 'bg-coral/15 text-coral border-coral/20',
  },
  Admin: {
    label: 'Admin',
    description: 'Hospital administrator managing clinic operations, staff, and branches',
    scope: 'clinic',
    badgeColor: 'bg-plum/10 text-plum border-plum/20',
  },
  'Clinic Owner': {
    label: 'Clinic Owner',
    description: 'Owns and manages the clinic and all its branches',
    scope: 'clinic',
    badgeColor: 'bg-plum/10 text-plum border-plum/20',
  },
  'Branch Manager': {
    label: 'Branch Manager',
    description: 'Manages daily operations of a single branch',
    scope: 'branch',
    badgeColor: 'bg-sky-100 text-sky-700 border-sky-200',
  },
  Veterinarian: {
    label: 'Veterinarian',
    description: 'Performs clinical examinations, diagnoses, and treatments',
    scope: 'branch',
    badgeColor: 'bg-lilac text-plum border-lilac',
  },
  Doctor: {
    label: 'Doctor',
    description: 'Consultant physician performing OPD consultations, diagnoses, and prescriptions',
    scope: 'branch',
    badgeColor: 'bg-lilac text-plum border-lilac',
  },
  Specialist: {
    label: 'Specialist',
    description: 'Specialist physician managing referred cases, OPD, and diagnostics',
    scope: 'branch',
    badgeColor: 'bg-teal-100 text-teal-700 border-teal-200',
  },
  Surgeon: {
    label: 'Surgeon',
    description: 'Performs surgical procedures, OT care, and post-op follow-ups',
    scope: 'branch',
    badgeColor: 'bg-rose-100 text-rose-700 border-rose-200',
  },
  Receptionist: {
    label: 'Receptionist',
    description: 'Manages front desk, appointments, and client check-ins',
    scope: 'branch',
    badgeColor: 'bg-amber-100 text-amber-700 border-amber-200',
  },
  'Veterinary Nurse': {
    label: 'Veterinary Nurse',
    description: 'Assists with procedures, ICU patient care, and monitoring',
    scope: 'branch',
    badgeColor: 'bg-violet-100 text-violet-700 border-violet-200',
  },
  'Staff Nurse': {
    label: 'Staff Nurse',
    description: 'Assists doctors with triage, vitals, ward monitoring, and immunizations',
    scope: 'branch',
    badgeColor: 'bg-violet-100 text-violet-700 border-violet-200',
  },
  'Laboratory Technician': {
    label: 'Laboratory Technician',
    description: 'Processes pathology tests, CBC, biochemistry, and diagnostic reports',
    scope: 'branch',
    badgeColor: 'bg-cyan-100 text-cyan-700 border-cyan-200',
  },
  Pharmacist: {
    label: 'Pharmacist',
    description: 'Dispenses medications and manages pharmacy stock',
    scope: 'branch',
    badgeColor: 'bg-rose-100 text-rose-700 border-rose-200',
  },
  Groomer: {
    label: 'Groomer',
    description: 'Handles pet grooming, bathing, haircutting, and styling',
    scope: 'branch',
    badgeColor: 'bg-pink-100 text-pink-700 border-pink-200',
  },
  'Boarding Staff': {
    label: 'Boarding Staff',
    description: 'Oversees boarding suites, feeding, and pet hotel care',
    scope: 'branch',
    badgeColor: 'bg-orange-100 text-orange-700 border-orange-200',
  },
  Accountant: {
    label: 'Accountant',
    description: 'Manages billing, invoices, expenses, and accounting records',
    scope: 'clinic',
    badgeColor: 'bg-indigo-100 text-indigo-700 border-indigo-200',
  },
  'Inventory Manager': {
    label: 'Inventory Manager',
    description: 'Tracks medical inventory, warehouse stock, and supplier orders',
    scope: 'branch',
    badgeColor: 'bg-purple-100 text-purple-700 border-purple-200',
  },
  'Pet Owner': {
    label: 'Pet Owner',
    description: 'Pet parent portal access for appointments and health records',
    scope: 'individual',
    badgeColor: 'bg-cyan-100 text-cyan-700 border-cyan-200',
  },
  Patient: {
    label: 'Patient',
    description: 'Patient portal access for appointments, prescriptions, and reports',
    scope: 'individual',
    badgeColor: 'bg-cyan-100 text-cyan-700 border-cyan-200',
  },
  Staff: {
    label: 'Staff',
    description: 'Hospital staff member with attendance and leave access',
    scope: 'branch',
    badgeColor: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  },
};

/* ─────────────────────────────────────────────────────────
   Permissions & Modules
   ───────────────────────────────────────────────────────── */

export type Module =
  | 'dashboard'
  | 'patients'
  | 'appointments'
  | 'prescriptions'
  | 'vaccinations'
  | 'surgeries'
  | 'labTests'
  | 'radiology'
  | 'pharmacy'
  | 'grooming'
  | 'boarding'
  | 'billing'
  | 'staff'
  | 'settings'
  | 'analytics'
  | 'attendance'
  | 'leaves'
  | 'reports'
  | 'certificates'
  | 'branches';

export type Action = 'view' | 'create' | 'edit' | 'delete' | 'approve';

export type PagePermissionsMap = Partial<Record<Module, boolean>>;

type PermissionMap = Partial<Record<Module, Action[]>>;

const fullAccess: Action[] = ['view', 'create', 'edit', 'delete', 'approve'];
const manageAccess: Action[] = ['view', 'create', 'edit', 'delete'];
const editAccess: Action[] = ['view', 'create', 'edit'];
const viewAccess: Action[] = ['view'];

const allModules: Module[] = [
  'dashboard',
  'patients',
  'appointments',
  'prescriptions',
  'vaccinations',
  'surgeries',
  'labTests',
  'radiology',
  'pharmacy',
  'grooming',
  'boarding',
  'billing',
  'staff',
  'settings',
  'analytics',
  'attendance',
  'leaves',
  'reports',
  'certificates',
  'branches',
];

const doctorPermMap: PermissionMap = {
  dashboard: viewAccess,
  patients: editAccess,
  appointments: editAccess,
  prescriptions: manageAccess,
  vaccinations: editAccess,
  surgeries: manageAccess,
  labTests: editAccess,
  radiology: manageAccess,
  pharmacy: viewAccess,
  billing: editAccess,
  attendance: viewAccess,
  leaves: viewAccess,
  reports: editAccess,
  certificates: editAccess,
};

export const rolePermissions: Record<Role, PermissionMap> = {
  'Super Admin': Object.fromEntries(allModules.map((m) => [m, fullAccess])) as PermissionMap,
  Admin: Object.fromEntries(allModules.map((m) => [m, fullAccess])) as PermissionMap,
  'Clinic Owner': Object.fromEntries(allModules.map((m) => [m, fullAccess])) as PermissionMap,
  'Branch Manager': {
    dashboard: manageAccess,
    patients: manageAccess,
    appointments: manageAccess,
    prescriptions: manageAccess,
    vaccinations: manageAccess,
    surgeries: manageAccess,
    labTests: manageAccess,
    radiology: manageAccess,
    pharmacy: manageAccess,
    grooming: manageAccess,
    boarding: manageAccess,
    billing: manageAccess,
    staff: editAccess,
    settings: viewAccess,
    analytics: viewAccess,
    attendance: fullAccess,
    leaves: fullAccess,
    reports: viewAccess,
    certificates: manageAccess,
    branches: manageAccess,
  },
  Veterinarian: doctorPermMap,
  Doctor: doctorPermMap,
  Specialist: doctorPermMap,
  Surgeon: { ...doctorPermMap, surgeries: fullAccess },
  Receptionist: {
    dashboard: viewAccess,
    patients: editAccess,
    appointments: manageAccess,
    prescriptions: viewAccess,
    billing: editAccess,
    grooming: editAccess,
    boarding: editAccess,
    radiology: viewAccess,
    attendance: viewAccess,
    leaves: viewAccess,
    certificates: viewAccess,
    reports: viewAccess,
  },
  'Veterinary Nurse': {
    dashboard: viewAccess,
    patients: viewAccess,
    appointments: viewAccess,
    prescriptions: viewAccess,
    vaccinations: editAccess,
    surgeries: editAccess,
    labTests: editAccess,
    radiology: editAccess,
    boarding: editAccess,
    attendance: viewAccess,
    leaves: viewAccess,
    reports: viewAccess,
  },
  'Staff Nurse': {
    dashboard: viewAccess,
    patients: viewAccess,
    appointments: viewAccess,
    prescriptions: viewAccess,
    vaccinations: editAccess,
    surgeries: editAccess,
    labTests: editAccess,
    radiology: editAccess,
    attendance: viewAccess,
    leaves: viewAccess,
    reports: viewAccess,
  },
  'Laboratory Technician': {
    dashboard: viewAccess,
    patients: viewAccess,
    labTests: fullAccess,
    radiology: fullAccess,
    reports: fullAccess,
    attendance: viewAccess,
    leaves: viewAccess,
  },
  Pharmacist: {
    dashboard: viewAccess,
    prescriptions: viewAccess,
    pharmacy: manageAccess,
    billing: editAccess,
    attendance: viewAccess,
    leaves: viewAccess,
  },
  Groomer: {
    dashboard: viewAccess,
    patients: viewAccess,
    grooming: manageAccess,
    attendance: viewAccess,
    leaves: viewAccess,
  },
  'Boarding Staff': {
    dashboard: viewAccess,
    patients: viewAccess,
    boarding: manageAccess,
    attendance: viewAccess,
    leaves: viewAccess,
  },
  Accountant: {
    dashboard: viewAccess,
    billing: manageAccess,
    analytics: viewAccess,
    attendance: viewAccess,
    leaves: viewAccess,
  },
  'Inventory Manager': {
    dashboard: viewAccess,
    pharmacy: fullAccess,
    attendance: viewAccess,
    leaves: viewAccess,
  },
  'Pet Owner': {
    dashboard: viewAccess,
    patients: viewAccess,
    appointments: viewAccess,
    prescriptions: viewAccess,
    billing: viewAccess,
    reports: viewAccess,
    certificates: viewAccess,
  },
  Patient: {
    dashboard: viewAccess,
    patients: viewAccess,
    appointments: viewAccess,
    prescriptions: viewAccess,
    billing: viewAccess,
    reports: viewAccess,
    certificates: viewAccess,
  },
  Staff: {
    attendance: viewAccess,
    leaves: viewAccess,
  },
};

export function can(
  role: Role,
  module: Module,
  action: Action = 'view',
  customPages?: PagePermissionsMap | null,
): boolean {
  if (customPages && typeof customPages[module] === 'boolean') {
    if (!customPages[module]) return false;
    if (action === 'view') return true;
    const basePerms = rolePermissions[role]?.[module];
    return basePerms ? basePerms.includes(action) : true;
  }
  if (module === 'attendance' && action === 'view' && role !== 'Pet Owner' && role !== 'Patient') {
    return true;
  }
  const perms = rolePermissions[role]?.[module];
  if (!perms) return false;
  return perms.includes(action);
}

export function canAccessModule(
  role: Role,
  module: Module,
  customPages?: PagePermissionsMap | null,
): boolean {
  return can(role, module, 'view', customPages);
}

export function getDefaultPagesForRole(role: Role): Record<Module, boolean> {
  const defaults = {} as Record<Module, boolean>;
  for (const mod of allModules) {
    if (mod === 'attendance' && role !== 'Pet Owner' && role !== 'Patient') {
      defaults[mod] = true;
    } else {
      defaults[mod] = Boolean(rolePermissions[role]?.[mod]?.includes('view'));
    }
  }
  return defaults;
}

export function getEffectiveStaffPages(
  role: Role,
  customPages?: PagePermissionsMap | null,
): Record<Module, boolean> {
  const defaults = getDefaultPagesForRole(role);
  if (!customPages || typeof customPages !== 'object') return defaults;
  const merged = { ...defaults };
  for (const mod of allModules) {
    if (typeof customPages[mod] === 'boolean') {
      merged[mod] = Boolean(customPages[mod]);
    }
  }
  return merged;
}

/* ─────────────────────────────────────────────────────────
   Navigation & Page Toggle Definitions
   ───────────────────────────────────────────────────────── */

export type NavItem = {
  href: string;
  label: string;
  humanLabel?: string;
  icon: LucideIcon;
  humanIcon?: LucideIcon;
  module: Module;
};

export const navItems: NavItem[] = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard, module: 'dashboard' },
  { href: '/patients', label: 'Patients', icon: PawPrint, humanIcon: UserRound, module: 'patients' },
  { href: '/appointments', label: 'Appointments', icon: CalendarDays, module: 'appointments' },
  { href: '/prescriptions', label: 'OPD & Rx', humanLabel: 'OPD & Prescriptions', icon: FileText, module: 'prescriptions' },
  { href: '/vaccinations', label: 'Vaccinations', humanLabel: 'Immunizations', icon: Syringe, module: 'vaccinations' },
  { href: '/surgeries', label: 'Surgery', humanLabel: 'Surgery / OT', icon: SurgeryIcon, module: 'surgeries' },
  { href: '/lab', label: 'Laboratory', icon: LabIcon, module: 'labTests' },
  { href: '/radiology', label: 'X-Ray & Radiology', icon: ScanLine, module: 'radiology' },
  { href: '/pharmacy', label: 'Pharmacy', icon: Pill, module: 'pharmacy' },
  { href: '/grooming', label: 'Grooming', icon: Scissors, module: 'grooming' },
  { href: '/boarding', label: 'Boarding', icon: Hotel, module: 'boarding' },
  { href: '/billing', label: 'Billing', icon: Receipt, module: 'billing' },
  { href: '/attendance', label: 'Punch In / Out', icon: Clock, module: 'attendance' },
  { href: '/leaves', label: 'Leave Requests', icon: CalendarCheck, module: 'leaves' },
  { href: '/reports', label: 'Diagnostic Reports', icon: ReportsIcon, module: 'reports' },
  { href: '/certificates', label: 'Certificates', icon: CertificateIcon, module: 'certificates' },
  { href: '/staff', label: 'Staff', icon: Users, module: 'staff' },
  { href: '/branches', label: 'Branches', icon: Building2, module: 'branches' },
  { href: '/settings', label: 'Settings', icon: Settings, module: 'settings' },
  { href: '/analytics', label: 'Analytics & Reports', icon: AnalyticsIcon, module: 'analytics' },
];

export const ALL_PAGE_TOGGLES: { key: Module; label: string; category: string; vetOnly?: boolean }[] = [
  { key: 'dashboard', label: 'Dashboard', category: 'Core' },
  { key: 'patients', label: 'Patients / Pet Records', category: 'Clinical' },
  { key: 'appointments', label: 'Appointments & Queue', category: 'Clinical' },
  { key: 'prescriptions', label: 'OPD & Prescriptions (Rx)', category: 'Clinical' },
  { key: 'vaccinations', label: 'Vaccinations / Immunizations', category: 'Clinical' },
  { key: 'surgeries', label: 'Surgery & OT', category: 'Clinical' },
  { key: 'labTests', label: 'Laboratory Orders', category: 'Diagnostics' },
  { key: 'radiology', label: 'X-Ray & Radiology', category: 'Diagnostics' },
  { key: 'reports', label: 'Diagnostic Reports & OCR', category: 'Diagnostics' },
  { key: 'certificates', label: 'Certificates / Medical Certs', category: 'Documents' },
  { key: 'pharmacy', label: 'Pharmacy & Inventory', category: 'Operations' },
  { key: 'grooming', label: 'Pet Grooming', category: 'Veterinary Only', vetOnly: true },
  { key: 'boarding', label: 'Pet Boarding', category: 'Veterinary Only', vetOnly: true },
  { key: 'billing', label: 'Billing & Invoices', category: 'Finance' },
  { key: 'analytics', label: 'Clinic Analytics', category: 'Finance' },
  { key: 'staff', label: 'Staff Management', category: 'HR & Admin' },
  { key: 'attendance', label: 'Punch In / Out Attendance', category: 'HR & Admin' },
  { key: 'leaves', label: 'Leave Requests', category: 'HR & Admin' },
  { key: 'branches', label: 'Branches', category: 'HR & Admin' },
  { key: 'settings', label: 'Clinic Settings', category: 'HR & Admin' },
];

export function navForRole(role: Role, customPages?: PagePermissionsMap | null): NavItem[] {
  return navItems.filter((item) => canAccessModule(role, item.module, customPages));
}

export function navForContext(
  role: Role,
  hospital: HospitalProfile | null,
  features: FeatureToggles,
  customPages?: PagePermissionsMap | null,
): (NavItem & { displayLabel: string; DisplayIcon: LucideIcon })[] {
  const isHuman = hospital?.clinicType === 'human';
  return navForRole(role, customPages)
    .filter((item) => {
      if (item.module === 'reports' && !features.reports) return false;
      if (item.module === 'certificates' && !features.certificates) return false;
      if (item.module === 'radiology' && features.xrayImaging === false) return false;
      if (item.module === 'branches' && hospital && hospital.branchEnabled === false) return false;
      if (hospital?.allowedPages && hospital.allowedPages[item.module] === false) return false;
      return true;
    })
    .map((item) => ({
      ...item,
      displayLabel: isHuman && item.humanLabel ? item.humanLabel : item.label,
      DisplayIcon: isHuman && item.humanIcon ? item.humanIcon : item.icon,
    }));
}

/* ─────────────────────────────────────────────────────────
   Demo Accounts & Staff Roles
   ───────────────────────────────────────────────────────── */

export type DemoAccount = {
  email: string;
  password: string;
  name: string;
  role: Role;
  branch?: string;
};

export const demoAccounts: DemoAccount[] = [];

export const staffRoleOptions: Role[] = [
  'Staff',
  'Veterinarian',
  'Doctor',
  'Specialist',
  'Surgeon',
  'Receptionist',
  'Veterinary Nurse',
  'Staff Nurse',
  'Inventory Manager',
  'Groomer',
  'Accountant',
  'Laboratory Technician',
  'Branch Manager',
  'Pharmacist',
  'Boarding Staff',
];

export function rolesForClinicType(clinicType: 'veterinary' | 'human'): Role[] {
  if (clinicType === 'human') {
    return [
      'Doctor',
      'Specialist',
      'Surgeon',
      'Staff Nurse',
      'Receptionist',
      'Laboratory Technician',
      'Pharmacist',
      'Accountant',
      'Inventory Manager',
      'Branch Manager',
      'Staff',
    ];
  }
  return [
    'Veterinarian',
    'Veterinary Nurse',
    'Groomer',
    'Boarding Staff',
    'Receptionist',
    'Laboratory Technician',
    'Pharmacist',
    'Accountant',
    'Inventory Manager',
    'Branch Manager',
    'Staff',
  ];
}

export { Activity };
