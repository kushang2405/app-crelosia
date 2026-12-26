'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Role, PagePermissionsMap } from './platform';
import type { HospitalProfile } from './hospital';
import { clearStoredHospital, setStoredHospital } from './hospital';
import { SETTINGS_KEY, applySettingsToDocument, defaultSettings } from './settings';

export type { Role } from './platform';

export type User = {
  id: string;
  ownerId?: string;
  customerId?: string;
  name: string;
  role: Role;
  accountType?: 'staff' | 'patient';
  email: string;
  phone?: string;
  branch: string;
  branchAccess: string[];
  pagePermissions?: PagePermissionsMap | null;
  status: string;
  shift: string;
  hospitalId?: string;
  isRootSuperAdmin?: boolean;
  hospital?: HospitalProfile | null;
};

const TOKEN_KEY = 'petcare-pro-token';
const USER_KEY = 'petcare-pro-user';
const FEATURE_STORAGE_KEY = 'petcare-feature-toggles';
const BRANCH_VIEW_KEY = 'petcare-active-branch';

const API_BASE =
  typeof window !== 'undefined'
    ? (window as unknown as { __API_BASE__?: string }).__API_BASE__ || process.env.NEXT_PUBLIC_API_BASE_URL || '/api'
    : process.env.NEXT_PUBLIC_API_BASE_URL || '/api';

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

let redirectingToLogin = false;

export function handleUnauthorized() {
  logout();
  if (typeof window !== 'undefined' && window.location.pathname !== '/login' && !redirectingToLogin) {
    redirectingToLogin = true;
    window.location.replace('/login');
  }
}

function getStoredUser(): User | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

function applyHospitalContextFromAuth(hospital: HospitalProfile | null | undefined) {
  if (typeof window === 'undefined') return;
  if (hospital) {
    setStoredHospital(hospital);
    try {
      window.localStorage.setItem(FEATURE_STORAGE_KEY, JSON.stringify(hospital.features));
      window.dispatchEvent(new CustomEvent('petcare-features-change', { detail: hospital.features }));
    } catch {
      // ignore
    }
  } else {
    clearStoredHospital();
  }
}

export async function authFetch(path: string, options?: RequestInit): Promise<any> {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'ngrok-skip-browser-warning': 'true',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers || {}),
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    if (res.status === 401 && path !== '/auth/login' && body?.error !== 'INVALID_CREDENTIALS') {
      handleUnauthorized();
    }
    throw new Error(body.message || `Request failed (${res.status})`);
  }
  return res.json();
}

export function storeAuthSession(data: {
  token: string;
  user: User;
  hospital?: HospitalProfile | null;
}): User {
  const user: User = { ...(data.user as User), hospital: data.hospital ?? null };
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(SETTINGS_KEY);
    window.localStorage.removeItem(BRANCH_VIEW_KEY);
    window.localStorage.setItem(TOKEN_KEY, data.token);
    window.localStorage.setItem(USER_KEY, JSON.stringify(user));
    applyHospitalContextFromAuth(data.hospital ?? null);
    if (user.isRootSuperAdmin || user.email?.toLowerCase() === 'superadmin@gmail.com') {
      applySettingsToDocument(defaultSettings);
    }
  }
  return user;
}

export async function login(email: string, password: string, hospitalSlug?: string): Promise<User> {
  const data = await authFetch('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password, ...(hospitalSlug ? { hospitalSlug } : {}) }),
  });
  return storeAuthSession(data);
}

export function logout() {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(USER_KEY);
    window.localStorage.removeItem(FEATURE_STORAGE_KEY);
    window.localStorage.removeItem(SETTINGS_KEY);
    window.localStorage.removeItem(BRANCH_VIEW_KEY);
    clearStoredHospital();
  }
}

export function getUser(): User | null {
  return getStoredUser();
}

export async function refreshUser(): Promise<User | null> {
  const token = getToken();
  if (!token) return null;
  try {
    const data = await authFetch('/auth/me');
    const user: User = { ...(data as User), hospital: data.hospital ?? null };
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(USER_KEY, JSON.stringify(user));
      applyHospitalContextFromAuth(data.hospital ?? null);
      window.dispatchEvent(new CustomEvent('petcare-auth-change', { detail: user }));
    }
    return user;
  } catch {
    logout();
    return null;
  }
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await authFetch('/auth/change-password', {
    method: 'PUT',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export async function requestPasswordReset(email: string): Promise<void> {
  await authFetch('/auth/request-reset', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function confirmPasswordReset(token: string, newPassword: string): Promise<void> {
  await authFetch('/auth/confirm-reset', {
    method: 'POST',
    body: JSON.stringify({ token, newPassword }),
  });
}

export async function updateStaffStatus(staffId: string, status: string): Promise<void> {
  await authFetch(`/auth/${staffId}/status`, {
    method: 'PUT',
    body: JSON.stringify({ status }),
  });
}

export async function setStaffPassword(staffId: string, password: string): Promise<void> {
  await authFetch(`/auth/${staffId}/password`, {
    method: 'PUT',
    body: JSON.stringify({ password }),
  });
}

export function useAuth(): { user: User | null; loading: boolean } {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const onAuthChange = (e: Event) => {
      const detail = (e as CustomEvent<User | null>).detail;
      setUser(detail ?? getStoredUser());
    };
    window.addEventListener('petcare-auth-change', onAuthChange);
    return () => window.removeEventListener('petcare-auth-change', onAuthChange);
  }, []);

  useEffect(() => {
    const token = getToken();
    const stored = getStoredUser();
    if (token && stored) {
      setUser(stored);
      refreshUser()
        .then((fresh) => {
          setUser(fresh);
        })
        .catch(() => {
          setUser(null);
        })
        .finally(() => setLoading(false));
    } else {
      if (stored || token) logout();
      setUser(null);
      setLoading(false);
    }
  }, []);

  return { user, loading };
}

export function useRequireAuth(): User | null {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  return user;
}

export function useRequireRole(...roles: Role[]): User | null {
  const user = useRequireAuth();
  const router = useRouter();

  useEffect(() => {
    if (user && !roles.includes(user.role)) {
      router.replace('/');
    }
  }, [user, roles, router]);

  return user;
}
