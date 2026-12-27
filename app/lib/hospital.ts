'use client';

import { useEffect, useState } from 'react';
import type { Module } from './platform';

export type ClinicType = 'veterinary' | 'human';

export type HospitalBranch = {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  status: 'Active' | 'Inactive';
};

export type AllowedPagesMap = Record<Module | 'whatsapp', boolean>;

export const DEFAULT_ALLOWED_PAGES: AllowedPagesMap = {
  dashboard: true,
  patients: true,
  appointments: true,
  prescriptions: true,
  vaccinations: true,
  surgeries: true,
  labTests: true,
  radiology: true,
  pharmacy: true,
  grooming: true,
  boarding: true,
  billing: true,
  reports: true,
  certificates: true,
  staff: true,
  attendance: true,
  leaves: true,
  branches: true,
  settings: true,
  analytics: true,
  whatsapp: true,
};

export type HospitalProfile = {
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
  theme: string;
  primaryColor: string;
  status: 'Active' | 'Suspended';
  isDefault: boolean;
  branchEnabled: boolean;
  branchLimit: number;
  branches: HospitalBranch[];
  features: {
    whatsapp: boolean;
    certificates: boolean;
    reports: boolean;
    patientSignup?: boolean;
    visitFiles?: boolean;
    xrayImaging?: boolean;
  };
  adminName?: string;
  doctorQualification?: string;
  accessStartDate?: string;
  accessDurationYears?: number;
  accessEndDate?: string;
  bookingConfig?: {
    enabled: boolean;
    slotTimes: string[];
  };
  allowedPages: AllowedPagesMap;
  whatsappConfigured?: boolean;
};

export const HOSPITAL_KEY = 'petcare-pro-hospital';
export const HOSPITAL_CHANGE_EVENT = 'petcare-hospital-change';

export function getStoredHospital(): HospitalProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(HOSPITAL_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as HospitalProfile;
  } catch {
    return null;
  }
}

export function setStoredHospital(hospital: HospitalProfile | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (hospital) {
      window.localStorage.setItem(HOSPITAL_KEY, JSON.stringify(hospital));
    } else {
      window.localStorage.removeItem(HOSPITAL_KEY);
    }
    window.dispatchEvent(new CustomEvent(HOSPITAL_CHANGE_EVENT, { detail: hospital }));
  } catch {
    // ignore storage errors
  }
}

export function clearStoredHospital(): void {
  setStoredHospital(null);
}

export function isPageAllowed(hospital: HospitalProfile | null, module: Module): boolean {
  if (!hospital) return true;
  if (module === 'branches' && hospital.branchEnabled === false) return false;
  if (module === 'reports' && hospital.features?.reports === false) return false;
  if (module === 'certificates' && hospital.features?.certificates === false) return false;
  if (module === 'radiology' && hospital.features?.xrayImaging === false) return false;
  const pages = hospital.allowedPages;
  if (!pages) return true;
  return pages[module] !== false;
}

export function useHospital() {
  const [hospital, setHospital] = useState<HospitalProfile | null>(getStoredHospital);

  useEffect(() => {
    setHospital(getStoredHospital());
    const onUpdate = (e: Event) => {
      const detail = (e as CustomEvent<HospitalProfile | null>).detail;
      setHospital(detail ?? getStoredHospital());
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === HOSPITAL_KEY) {
        setHospital(getStoredHospital());
      }
    };
    window.addEventListener(HOSPITAL_CHANGE_EVENT, onUpdate);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(HOSPITAL_CHANGE_EVENT, onUpdate);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const clinicType: ClinicType = hospital?.clinicType === 'human' ? 'human' : 'veterinary';
  const branches: HospitalBranch[] = hospital?.branches || [];
  const branchNames: string[] = branches.length > 0 ? branches.map((b) => b.name) : ['Surat Central', 'Vesu Branch'];

  return {
    hospital,
    clinicType,
    isHuman: clinicType === 'human',
    branches,
    branchNames,
    branchEnabled: hospital ? hospital.branchEnabled !== false : true,
    branchLimit: hospital ? Math.max(1, Number(hospital.branchLimit || 1)) : 2,
    allowedPages: hospital?.allowedPages || DEFAULT_ALLOWED_PAGES,
    updateHospital: setStoredHospital,
  };
}
