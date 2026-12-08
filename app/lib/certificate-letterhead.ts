import { fetchConfig, saveConfig } from './api';
import { getStoredHospital } from './hospital';
import { DEFAULT_LETTERHEAD, type LetterheadSettings } from './certificate-templates';

export const LETTERHEAD_CONFIG_KEY = 'certificate-letterhead';

export async function fetchLetterhead(): Promise<LetterheadSettings> {
  const hospital = getStoredHospital();
  const base: LetterheadSettings = hospital
    ? {
        ...DEFAULT_LETTERHEAD,
        clinicName: hospital.name || DEFAULT_LETTERHEAD.clinicName,
        address: hospital.address || '',
        phone: hospital.phone || '',
        email: hospital.email || '',
        logoDataUrl: hospital.logoDataUrl || '',
        doctorName:
          hospital.adminName ||
          (hospital.clinicType === 'human' ? 'Attending Physician' : DEFAULT_LETTERHEAD.doctorName),
        doctorPosition:
          hospital.doctorQualification ||
          (hospital.clinicType === 'human' ? 'M.B.B.S. / M.D.' : ''),
      }
    : DEFAULT_LETTERHEAD;
  try {
    const saved = await fetchConfig<Partial<LetterheadSettings>>(LETTERHEAD_CONFIG_KEY);
    if (!saved || typeof saved !== 'object') return base;
    const cleaned = Object.fromEntries(
      Object.entries(saved).filter(([, value]) => typeof value === 'string' && value.trim().length > 0),
    ) as Partial<LetterheadSettings>;
    return { ...base, ...cleaned };
  } catch {
    return base;
  }
}

export function saveLetterhead(letterhead: LetterheadSettings): Promise<LetterheadSettings> {
  return saveConfig<LetterheadSettings>(LETTERHEAD_CONFIG_KEY, letterhead);
}
