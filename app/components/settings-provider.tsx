'use client';

import { useState, useEffect, useCallback, type ReactNode } from 'react';
import { MotionConfig } from 'motion/react';
import { fetchConfig, saveConfig } from '../lib/api';
import { getToken, getUser } from '../lib/auth';
import { getStoredHospital, HOSPITAL_KEY, HOSPITAL_CHANGE_EVENT, type HospitalProfile } from '../lib/hospital';
import {
  SETTINGS_CONFIG_KEY,
  SETTINGS_KEY,
  SettingsContext,
  applySettingsToDocument,
  defaultSettings,
  readSettings,
  writeSettings,
  type ClinicSettings,
} from '../lib/settings';

function isSuperAdminContext(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.location.pathname.startsWith('/superadmin')) return true;
  if (window.location.pathname.endsWith('/signup')) return true;
  const user = getUser();
  return Boolean(
    user?.isRootSuperAdmin || user?.email?.toLowerCase() === 'superadmin@gmail.com',
  );
}

function mergeWithHospital(
  base: ClinicSettings,
  hospital: HospitalProfile | null,
  preferBaseTheme = false,
): ClinicSettings {
  if (!hospital) return base;
  return {
    ...base,
    clinicName: hospital.name || base.clinicName,
    legalName: hospital.name || base.legalName,
    phone: hospital.phone || base.phone,
    email: hospital.email || base.email,
    address: hospital.address || base.address,
    clinicLogo: hospital.logoDataUrl || base.clinicLogo,
    theme: preferBaseTheme ? base.theme || hospital.theme : hospital.theme || base.theme,
    primaryColor: hospital.primaryColor || base.primaryColor,
    currency: base.currency || 'INR',
    currencySymbol: base.currencySymbol || '₹',
  };
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<ClinicSettings>(defaultSettings);
  const [loaded, setLoaded] = useState(false);

  const syncFromServer = useCallback(() => {
    if (isSuperAdminContext()) {
      setSettings(defaultSettings);
      applySettingsToDocument(defaultSettings);
      setLoaded(true);
      return;
    }

    if (!getToken()) {
      const local = mergeWithHospital(readSettings(), getStoredHospital(), true);
      setSettings(local);
      applySettingsToDocument(local);
      setLoaded(true);
      return;
    }

    const hospital = getStoredHospital();
    fetchConfig<ClinicSettings>(SETTINGS_CONFIG_KEY)
      .then((serverSettings) => {
        const merged = mergeWithHospital(
          { ...defaultSettings, ...(serverSettings || {}) },
          hospital,
          Boolean(serverSettings?.theme),
        );
        setSettings(merged);
        applySettingsToDocument(merged);
        writeSettings(merged);
      })
      .catch(() => {
        const hasLocal = typeof window !== 'undefined' && Boolean(window.localStorage.getItem(SETTINGS_KEY));
        const merged = mergeWithHospital(readSettings(), hospital, hasLocal);
        setSettings(merged);
        applySettingsToDocument(merged);
        writeSettings(merged);
      })
      .finally(() => {
        setLoaded(true);
      });
  }, []);

  useEffect(() => {
    if (isSuperAdminContext()) {
      setSettings(defaultSettings);
      applySettingsToDocument(defaultSettings);
      setLoaded(true);
    } else {
      const hasLocal = typeof window !== 'undefined' && Boolean(window.localStorage.getItem(SETTINGS_KEY));
      const localSettings = mergeWithHospital(readSettings(), getStoredHospital(), hasLocal);
      setSettings(localSettings);
      applySettingsToDocument(localSettings);
      syncFromServer();
    }

    const onChange = (e: Event) => {
      if (isSuperAdminContext()) {
        setSettings(defaultSettings);
        applySettingsToDocument(defaultSettings);
        return;
      }
      const next = (e as CustomEvent<ClinicSettings>).detail ?? readSettings();
      setSettings(next);
      applySettingsToDocument(next);
    };
    const onHospitalChange = (e: Event) => {
      if (isSuperAdminContext()) {
        setSettings(defaultSettings);
        applySettingsToDocument(defaultSettings);
        return;
      }
      const hosp = (e as CustomEvent<HospitalProfile | null>).detail;
      if (hosp) {
        syncFromServer();
      } else {
        setSettings(defaultSettings);
        applySettingsToDocument(defaultSettings);
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === SETTINGS_KEY) {
        if (isSuperAdminContext()) {
          setSettings(defaultSettings);
          applySettingsToDocument(defaultSettings);
          return;
        }
        const next = readSettings();
        setSettings(next);
        applySettingsToDocument(next);
      }
    };
    window.addEventListener('petcare-settings-change', onChange);
    window.addEventListener(HOSPITAL_CHANGE_EVENT, onHospitalChange);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('petcare-settings-change', onChange);
      window.removeEventListener(HOSPITAL_CHANGE_EVENT, onHospitalChange);
      window.removeEventListener('storage', onStorage);
    };
  }, [syncFromServer]);

  const update = useCallback((patch: Partial<ClinicSettings>) => {
    if (isSuperAdminContext()) {
      setSettings(defaultSettings);
      applySettingsToDocument(defaultSettings);
      return;
    }
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      writeSettings(next);
      applySettingsToDocument(next);
      if (patch.theme && typeof window !== 'undefined') {
        const curHosp = getStoredHospital();
        if (curHosp) {
          try {
            window.localStorage.setItem(HOSPITAL_KEY, JSON.stringify({ ...curHosp, theme: patch.theme }));
          } catch {
            // ignore storage errors
          }
        }
      }
      if (getToken()) {
        saveConfig(SETTINGS_CONFIG_KEY, next).catch(() => {});
      }
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    if (isSuperAdminContext()) {
      setSettings(defaultSettings);
      applySettingsToDocument(defaultSettings);
      return;
    }
    const resetVal = mergeWithHospital(defaultSettings, getStoredHospital(), false);
    setSettings(resetVal);
    writeSettings(resetVal);
    applySettingsToDocument(resetVal);
    if (getToken()) {
      saveConfig(SETTINGS_CONFIG_KEY, resetVal).catch(() => {});
    }
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <SettingsContext.Provider value={{ settings, update, reset, loaded }}>
        {children}
      </SettingsContext.Provider>
    </MotionConfig>
  );
}
