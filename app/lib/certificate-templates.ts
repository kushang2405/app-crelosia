import { DEFAULT_REPORT_BANNER } from './report-default-banner';

export const VET_CERTIFICATE_TYPES = ['Microchip', 'Spaying', 'Castration', 'Health'] as const;
export const HUMAN_CERTIFICATE_TYPES = [
  'Medical Fitness',
  'Sick Leave',
  'Immunization',
  'OPD / Discharge',
  'Travel Medical',
] as const;

export const CERTIFICATE_TYPES = [...VET_CERTIFICATE_TYPES, ...HUMAN_CERTIFICATE_TYPES] as const;

export type CertificateType = (typeof CERTIFICATE_TYPES)[number];

export type LetterheadSettings = {
  logoDataUrl: string;
  clinicName: string;
  address: string;
  email: string;
  phone: string;
  doctorName: string;
  doctorPosition: string;
};

export type CertificateDetails = {
  certificateType: CertificateType;
  certificateDate: string;
  certificateNo: string;
  ownerName: string;
  ownerPhone: string;
  ownerAddress: string;
  petName: string;
  petBreed: string;
  petSpecies: string;
  petSex: string;
  chipNumber: string;
  customDetails?: string;
};

export type SavedCertificate = CertificateDetails & {
  id: string;
  ownerId: string;
  petId: string;
  includeHeader: boolean;
  pdfData: string;
  createdAt: string;
};

export type CertificateSummary = Omit<SavedCertificate, 'pdfData'>;

export type CertificateContent = {
  title: string;
  layout: 'paragraph' | 'details';
  paragraph?: string;
  statement?: string;
  checkboxes: string[];
  closing: string[];
};

export const DEFAULT_LETTERHEAD: LetterheadSettings = {
  logoDataUrl: DEFAULT_REPORT_BANNER,
  clinicName: 'New Life Pet Hospital',
  address: 'Opp. Amisha hotel, Between Delhigate & Lal Darwaja, Una Pani Road, Near Railway Station, Surat, Gujarat',
  email: 'newlifepethospital@gmail.com',
  phone: '9586852475',
  doctorName: 'Dr. Arshi K. Vala',
  doctorPosition: 'M.V.Sc (Vet.) (Surgery and Radiology)',
};

export function buildCertificateContent(details: CertificateDetails, doctorName: string): CertificateContent {
  const { certificateType: type, ownerName, ownerPhone, ownerAddress, petName, petBreed, petSpecies, petSex, certificateDate, chipNumber } = details;
  const statement = `I ${doctorName}, DO HEREBY CERTIFY THAT ON THE DATE MENTIONED ABOVE THAT,`;

  if (type === 'Microchip') {
    return {
      title: 'Microchip Certificate',
      layout: 'paragraph',
      paragraph: `THIS CERTIFICATE IS ALLOTED TO ${ownerName.toUpperCase()} HAVING CONTACT NUMBER ${ownerPhone} AND HAVING A RESIDENCE AT ${ownerAddress.toUpperCase()} WHO OWNS A PET NAMED AS ${petName.toUpperCase()} AND IS OF BREED ${petBreed.toUpperCase()}, SPECIES ${petSpecies.toUpperCase()}, SEX ${petSex.toUpperCase()}.`,
      statement,
      checkboxes: [
        'I HAVE PLACED THE MICRO-CHIP IN THE ABOVE MENTIONED ANIMAL AND / OR',
        `I HAVE SCANNED THE MICROCHIP IN THE ABOVE MENTIONED ANIMAL ON ${certificateDate} AND IT HAS READ AS PET IDENTIFICATION CHIP NUMBER AS ${chipNumber.toUpperCase()}.`,
      ],
      closing: [],
    };
  }

  if (type === 'Spaying') {
    return {
      title: 'Spaying Certificate',
      layout: 'details',
      statement,
      checkboxes: [
        'BOTH OVARIES, ASSOCIATED STRUCTURE AND UTERUS HAVE BEEN REMOVED FROM THE ABOVE DEFINED ANIMAL, AND / OR',
        'I HAVE DONE AN EXTERNAL EXAMINATION OF THE ABOVE DEFINED ANIMAL AND I HEREBY DO CERTIFY WITH THE BEST OF MY KNOWLEDGE THAT SHE HAS BEEN PROPERLY NEUTERED AND IS NO LONGER ENTIRE.',
      ],
      closing: [],
    };
  }

  if (type === 'Castration') {
    return {
      title: 'Castration Certificate',
      layout: 'details',
      statement,
      checkboxes: [
        'BOTH TESTICLES, ASSOCIATED STRUCTURE AND A LENGTH OF ADJOINING SPERMATIC CORD HAVE BEEN REMOVED FROM THE ABOVE DEFINED ANIMAL, AND / OR',
        'I HAVE DONE AN EXTERNAL EXAMINATION OF THE ABOVE DEFINED ANIMAL AND I HEREBY DO CERTIFY WITH THE BEST OF MY KNOWLEDGE THAT HE HAS BEEN PROPERLY CASTRATED AND IS NO LONGER ENTIRE.',
      ],
      closing: [],
    };
  }

  if (type === 'Medical Fitness') {
    return {
      title: 'Medical Fitness Certificate',
      layout: 'details',
      statement,
      checkboxes: [],
      closing: [
        `THIS IS TO CERTIFY THAT I HAVE CAREFULLY EXAMINED ${petName.toUpperCase()} ON ${certificateDate}. BASED ON CLINICAL EXAMINATION AND HISTORY, HE / SHE IS FREE FROM ANY COMMUNICABLE OR CHRONIC DISABLING CONDITION AND IS FOUND MEDICALLY FIT FOR EMPLOYMENT, ACADEMIC, OR GENERAL ACTIVITIES.`,
        ...(details.customDetails ? [`CLINICAL REMARKS: ${details.customDetails.toUpperCase()}`] : []),
      ],
    };
  }

  if (type === 'Sick Leave') {
    return {
      title: 'Medical Leave / Rest Certificate',
      layout: 'details',
      statement,
      checkboxes: [],
      closing: [
        `THIS IS TO CERTIFY THAT ${petName.toUpperCase()} WAS UNDER MY CLINICAL CARE AND OBSERVATION STARTING ${certificateDate}. DUE TO THE PRESENT MEDICAL CONDITION, COMPLETE REST / MEDICAL LEAVE IS ADVISED FOR PROPER RECOVERY.`,
        ...(details.customDetails ? [`MEDICAL DETAILS / DURATION: ${details.customDetails.toUpperCase()}`] : []),
      ],
    };
  }

  if (type === 'Immunization') {
    return {
      title: 'Immunization Record Certificate',
      layout: 'details',
      statement,
      checkboxes: [],
      closing: [
        `THIS IS TO CERTIFY THAT ${petName.toUpperCase()} HAS RECEIVED IMMUNIZATION / VACCINATION AS PER CLINICAL SCHEDULE RECORDED ON ${certificateDate}.`,
        ...(details.customDetails ? [`VACCINE / DOSE DETAILS: ${details.customDetails.toUpperCase()}`] : []),
      ],
    };
  }

  if (type === 'OPD / Discharge') {
    return {
      title: 'OPD Consultation & Clearance Certificate',
      layout: 'details',
      statement,
      checkboxes: [],
      closing: [
        `THIS IS TO CERTIFY THAT ${petName.toUpperCase()} ATTENDED OUR CLINIC ON ${certificateDate} FOR CONSULTATION AND TREATMENT, AND HAS BEEN ADVISED STANDARD FOLLOW-UP CARE.`,
        ...(details.customDetails ? [`SUMMARY: ${details.customDetails.toUpperCase()}`] : []),
      ],
    };
  }

  if (type === 'Travel Medical') {
    return {
      title: 'Travel Medical Clearance Certificate',
      layout: 'details',
      statement,
      checkboxes: [],
      closing: [
        `THIS IS TO CERTIFY THAT ${petName.toUpperCase()} HAS BEEN EXAMINED ON ${certificateDate} AND FOUND CLINICALLY STABLE AND FIT TO UNDERTAKE DOMESTIC OR INTERNATIONAL TRAVEL.`,
        ...(details.customDetails ? [`NOTES: ${details.customDetails.toUpperCase()}`] : []),
      ],
    };
  }

  return {
    title: 'Health Certificate',
    layout: 'details',
    checkboxes: [],
    closing: [
      'THIS IS TO CERTIFY THAT THE ABOVE MENTIONED PET HAS BEEN EXAMINED AT MY CLINIC AND FOUND TO BE FIT AND HEALTHY. HE / SHE DOES NOT SHOW ANY EVIDENCE OF COMMUNICABLE DISEASE OR ANY INFECTION DURING MY EXAMINATION. HE / SHE IS FREE FROM CARDIOPULMONARY DISEASE CONDITION AND IS FIT TO TRAVEL BY ROAD OR ANY OTHER MEANS OF TRAVEL.',
      'HE / SHE IS DULY VACCINATED BY ANTI-RABIES AND VARIOUS OTHER DISEASES AND IS ALSO DEWORMED FROM TIME TO TIME.',
    ],
  };
}
