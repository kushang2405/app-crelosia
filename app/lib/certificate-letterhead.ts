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
        address: hospital.address || DEFAULT_LETTERHEAD.address,
        phone: hospital.phone || DEFAULT_LETTERHEAD.phone,
        email: hospital.email || DEFAULT_LETTERHEAD.email,
        logoDataUrl: hospital.logoDataUrl || (hospital.isDefault ? DEFAULT_LETTERHEAD.logoDataUrl : ''),
        doctorName: hospital.clinicType === 'human' ? 'Attending Physician' : DEFAULT_LETTERHEAD.doctorName,
        doctorPosition: hospital.clinicType === 'human' ? 'M.B.B.S. / M.D.' : DEFAULT_LETTERHEAD.doctorPosition,
      }
    : DEFAULT_LETTERHEAD;
  try {
    const saved = await fetchConfig<Partial<LetterheadSettings>>(LETTERHEAD_CONFIG_KEY);
    return { ...base, ...saved };
  } catch {
    return base;
  }
}

export function saveLetterhead(letterhead: LetterheadSettings): Promise<LetterheadSettings> {
  return saveConfig<LetterheadSettings>(LETTERHEAD_CONFIG_KEY, letterhead);
}
