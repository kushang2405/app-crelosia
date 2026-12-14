'use client';

import type { PrescriptionVitals } from './api';

export type RxPrefillPayload = {
  petId: string;
  medRecordId?: string;
  vet?: string;
  date?: string;
  chiefComplaint?: string;
  examination?: string;
  diagnosis?: string;
  advice?: string;
  vitals?: Partial<PrescriptionVitals>;
};

export type BillingPrefillPayload = {
  ownerId: string;
  petId: string;
  date?: string;
  note?: string;
};

const RX_PREFILL_KEY = 'crelosia-rx-prefill';
const BILLING_PREFILL_KEY = 'crelosia-billing-prefill';

export function setRxPrefill(payload: RxPrefillPayload) {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(RX_PREFILL_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export function consumeRxPrefill(): RxPrefillPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(RX_PREFILL_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(RX_PREFILL_KEY);
    return JSON.parse(raw) as RxPrefillPayload;
  } catch {
    return null;
  }
}

export function setBillingPrefill(payload: BillingPrefillPayload) {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(BILLING_PREFILL_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export function consumeBillingPrefill(): BillingPrefillPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(BILLING_PREFILL_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(BILLING_PREFILL_KEY);
    return JSON.parse(raw) as BillingPrefillPayload;
  } catch {
    return null;
  }
}
