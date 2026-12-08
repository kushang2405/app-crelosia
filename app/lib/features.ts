'use client';

import { useState, useEffect, useCallback } from 'react';
import { apiFetch } from './api';
import { getToken } from './auth';
import { getStoredHospital, HOSPITAL_CHANGE_EVENT, type HospitalProfile } from './hospital';

export type FeatureKey = 'whatsapp' | 'certificates' | 'reports';

export type FeatureToggles = {
  whatsapp: boolean;
  certificates: boolean;
  reports: boolean;
};

export const defaultFeatures: FeatureToggles = {
  whatsapp: true,
  certificates: true,
  reports: true,
};

const STORAGE_KEY = 'petcare-feature-toggles';
const CHANGE_EVENT = 'petcare-features-change';

export function getStoredFeatures(): FeatureToggles {
  if (typeof window === 'undefined') return defaultFeatures;
  const hosp = getStoredHospital();
  if (hosp?.features) {
    return {
      whatsapp: hosp.features.whatsapp !== false,
      certificates: hosp.features.certificates !== false,
      reports: hosp.features.reports !== false,
    };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultFeatures;
    const parsed = JSON.parse(raw);
    return {
      whatsapp: parsed.whatsapp !== false,
      certificates: parsed.certificates !== false,
      reports: parsed.reports !== false,
    };
  } catch {
    return defaultFeatures;
  }
}

export function setStoredFeatures(features: FeatureToggles): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(features));
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: features }));
  } catch {
    // Ignore localStorage write errors
  }
}

export async function fetchFeatures(): Promise<FeatureToggles> {
  if (!getToken()) return getStoredFeatures();
  try {
    const hosp = getStoredHospital();
    if (hosp?.features) {
      const merged: FeatureToggles = {
        whatsapp: hosp.features.whatsapp !== false,
        certificates: hosp.features.certificates !== false,
        reports: hosp.features.reports !== false,
      };
      setStoredFeatures(merged);
      return merged;
    }
    const res = await apiFetch<{ key: string; data: FeatureToggles }>('/config/feature-toggles');
    if (res?.data) {
      const merged: FeatureToggles = {
        whatsapp: res.data.whatsapp !== false,
        certificates: res.data.certificates !== false,
        reports: res.data.reports !== false,
      };
      setStoredFeatures(merged);
      return merged;
    }
  } catch {
    // Backend config not found or network offline; fallback to stored
  }
  return getStoredFeatures();
}

export async function saveFeatures(features: FeatureToggles): Promise<FeatureToggles> {
  setStoredFeatures(features);
  try {
    const res = await apiFetch<{ key: string; data: FeatureToggles }>('/config/feature-toggles', {
      method: 'PUT',
      body: JSON.stringify(features),
    });
    if (res?.data) {
      setStoredFeatures(res.data);
      return res.data;
    }
  } catch (err) {
    console.warn('[features] Failed to persist features to server config:', err);
  }
  return features;
}

export function useFeatures() {
  const [features, setFeatures] = useState<FeatureToggles>(getStoredFeatures);
  const [loading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let mounted = true;
    setFeatures(getStoredFeatures());

    const handler = (e: Event) => {
      const detail = (e as CustomEvent<FeatureToggles>).detail;
      if (detail && mounted) {
        setFeatures(detail);
      }
    };
    const hospHandler = (e: Event) => {
      const hosp = (e as CustomEvent<HospitalProfile | null>).detail;
      if (hosp?.features && mounted) {
        setFeatures({
          whatsapp: hosp.features.whatsapp !== false,
          certificates: hosp.features.certificates !== false,
          reports: hosp.features.reports !== false,
        });
      }
    };
    window.addEventListener(CHANGE_EVENT, handler);
    window.addEventListener(HOSPITAL_CHANGE_EVENT, hospHandler);

    if (getToken()) {
      fetchFeatures().then((remote) => {
        if (mounted) setFeatures(remote);
      });
    }

    return () => {
      mounted = false;
      window.removeEventListener(CHANGE_EVENT, handler);
      window.removeEventListener(HOSPITAL_CHANGE_EVENT, hospHandler);
    };
  }, []);

  const updateFeature = useCallback(
    async (key: FeatureKey, value: boolean) => {
      const updated = { ...features, [key]: value };
      setFeatures(updated);
      setSaving(true);
      try {
        await saveFeatures(updated);
      } finally {
        setSaving(false);
      }
    },
    [features],
  );

  const saveAll = useCallback(async (nextFeatures: FeatureToggles) => {
    setFeatures(nextFeatures);
    setSaving(true);
    try {
      await saveFeatures(nextFeatures);
    } finally {
      setSaving(false);
    }
  }, []);

  return {
    features,
    loading,
    saving,
    updateFeature,
    saveAll,
    isEnabled: (key: FeatureKey) => features[key] !== false,
  };
}
