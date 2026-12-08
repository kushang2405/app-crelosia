import type { Owner, Pet } from './api';

export type ReportType = 'BIO' | 'CBC' | 'OTHER';

export const VET_OTHER_TEST_TYPES = [
  'CANINE FREE T4',
  'Canine Progesterone',
  'TROPONIN-I',
  'CANINE TSH',
  'CANINE TT4',
] as const;

export const HUMAN_OTHER_TEST_TYPES = [
  'THYROID PROFILE (T3/T4/TSH)',
  'HBA1C',
  'LIPID PROFILE',
  'CRP (C-REACTIVE PROTEIN)',
  'VITAMIN D & B12',
  'DENGUE / MALARIA PANEL',
  'TROPONIN-I',
] as const;

export const OTHER_TEST_TYPES = [...VET_OTHER_TEST_TYPES, ...HUMAN_OTHER_TEST_TYPES] as const;

export type OtherTestType = (typeof OTHER_TEST_TYPES)[number];

export type OtherTestDefinition = {
  name: OtherTestType;
  section: string;
  testName: string;
  unit: string;
  referenceRange: string;
  rows?: { testName: string; unit: string; referenceRange: string }[];
  interpretation: string;
};

export const OTHER_TEST_DEFINITIONS: Record<OtherTestType, OtherTestDefinition> = {
  'CANINE FREE T4': {
    name: 'CANINE FREE T4',
    section: 'CANINE FREE T4',
    testName: 'FREE T4',
    unit: 'ng/dL',
    referenceRange: '0.6-2.6',
    interpretation: `Interpretation:

Low Free T4: Hypothyroidism

High Free T4: Hyperthyroidism`,
  },
  'Canine Progesterone': {
    name: 'Canine Progesterone',
    section: 'Canine Progesterone',
    testName: 'Canine Progesterone',
    unit: 'ng/ml',
    referenceRange: '1-20',
    interpretation: `Report remark:

Canine progesterone concentration should be interpreted with clinical findings and serial progesterone measurements for accurate assessment of estrous stage, ovulation, and breeding timing.

***Interpretation***
< 1 ng/mL      Basal / early proestrus
1–2 ng/mL      Rising; approaching LH surge
2–4 ng/mL      Around LH surge
4–10 ng/mL     Ovulation period
10–20 ng/mL    Post-ovulation / fertile period
> 20 ng/mL     Luteal phase / pregnancy may be present`,
  },
  'TROPONIN-I': {
    name: 'TROPONIN-I',
    section: 'TROPONIN-I',
    testName: 'Troponin-I',
    unit: 'ng/ml',
    referenceRange: '< 0.10',
    interpretation: `Troponin is a complex that regulates the contraction of striated muscle. It consists of 3 subunits (C, T, and I) that are located periodically along the thin filament of the myofibrils.
Troponin I inhibits actomyosin ATPase. Troponin I is an inhibitory protein and exhibits in 3 isoforms: cardiac muscle, slow-twitch skeletal muscle, and fast-twitch skeletal muscle. The cardiac form of troponin I has 31 amino acid residues on its N-terminal, not present in the skeletal forms, which allow for specific polyclonal and monoclonal antibody development. The cardiac specificity of this isoform improves the accuracy of diagnosis in patients with acute or chronic skeletal muscle injury and possible concomitant myocardial injury.
Troponin I is the only troponin isotope present in the myocardium and is not expressed during any developmental stage in skeletal muscle. Troponin I is released into the bloodstream within hours of the onset of symptoms of myocardial infarction or ischemic damage. It can be detected at 3 to 6 hours following onset of chest pain with peak concentrations at 12 to 16 hours, and remains elevated for 5 to 9 days.`,
  },
  'CANINE TSH': {
    name: 'CANINE TSH',
    section: 'CANINE TSH',
    testName: 'CANINE TSH',
    unit: 'ng/ml',
    referenceRange: '0 -0.41',
    interpretation: `Interpretation :
Increased canine TSH may support primary hypothyroidism when associated with low TT4/FT4. Interpret with clinical findings and thyroid hormone results.`,
  },
  'CANINE TT4': {
    name: 'CANINE TT4',
    section: 'CANINE TT4',
    testName: 'CANINE T4',
    unit: 'µg/dL',
    referenceRange: '1.0-4.0',
    interpretation: `Interpretation:

Low Total T4: Hypothyroidism

High Total T4: Hyperthyroidism`,
  },
  'THYROID PROFILE (T3/T4/TSH)': {
    name: 'THYROID PROFILE (T3/T4/TSH)',
    section: 'THYROID PROFILE',
    testName: 'TSH (Thyroid Stimulating Hormone)',
    unit: 'µIU/mL',
    referenceRange: '0.4-4.2',
    rows: [
      { testName: 'Total T3 (Triiodothyronine)', unit: 'ng/mL', referenceRange: '0.8-2.0' },
      { testName: 'Total T4 (Thyroxine)', unit: 'µg/dL', referenceRange: '5.1-14.1' },
      { testName: 'TSH (Thyroid Stimulating Hormone)', unit: 'µIU/mL', referenceRange: '0.4-4.2' },
    ],
    interpretation: `Clinical Reference:
TSH 0.4 - 4.2 µIU/mL | Total T3: 0.8 - 2.0 ng/mL | Total T4: 5.1 - 14.1 µg/dL.
Interpret together with clinical presentation and free hormone levels.`,
  },
  HBA1C: {
    name: 'HBA1C',
    section: 'GLYCOSYLATED HEMOGLOBIN',
    testName: 'HbA1c (HPLC)',
    unit: '%',
    referenceRange: '4.0-5.6',
    interpretation: `ADA Criteria:
< 5.7%: Normal
5.7% - 6.4%: Prediabetes
>= 6.5%: Diabetes Mellitus (correlate with FBS / PPBS).`,
  },
  'LIPID PROFILE': {
    name: 'LIPID PROFILE',
    section: 'LIPID PROFILE',
    testName: 'Total Cholesterol',
    unit: 'mg/dL',
    referenceRange: '120-200',
    rows: [
      { testName: 'Total Cholesterol', unit: 'mg/dL', referenceRange: '120-200' },
      { testName: 'Triglycerides', unit: 'mg/dL', referenceRange: '50-150' },
      { testName: 'HDL Cholesterol', unit: 'mg/dL', referenceRange: '40-60' },
      { testName: 'LDL Cholesterol', unit: 'mg/dL', referenceRange: '50-100' },
      { testName: 'VLDL Cholesterol', unit: 'mg/dL', referenceRange: '10-30' },
    ],
    interpretation: `Desirable Ranges (Adult):
Total Cholesterol < 200 mg/dL | LDL < 100 mg/dL | HDL > 40 mg/dL | Triglycerides < 150 mg/dL.`,
  },
  'CRP (C-REACTIVE PROTEIN)': {
    name: 'CRP (C-REACTIVE PROTEIN)',
    section: 'INFLAMMATORY MARKERS',
    testName: 'C-Reactive Protein (Quantitative)',
    unit: 'mg/L',
    referenceRange: '0.0-5.0',
    interpretation: `Elevated CRP indicates acute or chronic systemic inflammation or bacterial infection. Correlate with CBC & clinical signs.`,
  },
  'VITAMIN D & B12': {
    name: 'VITAMIN D & B12',
    section: 'MICRONUTRIENT PANEL',
    testName: '25-Hydroxy Vitamin D',
    unit: 'ng/mL',
    referenceRange: '30-100',
    rows: [
      { testName: '25-Hydroxy Vitamin D', unit: 'ng/mL', referenceRange: '30-100' },
      { testName: 'Vitamin B12', unit: 'pg/mL', referenceRange: '211-911' },
    ],
    interpretation: `Vitamin D: < 20 ng/mL Deficient | 20-29 Insufficient | 30-100 Sufficient.
Vitamin B12 Normal Reference: 211 - 911 pg/mL.`,
  },
  'DENGUE / MALARIA PANEL': {
    name: 'DENGUE / MALARIA PANEL',
    section: 'FEVER PROFILE',
    testName: 'Dengue NS1 Antigen',
    unit: '',
    referenceRange: 'Non-Reactive',
    rows: [
      { testName: 'Dengue NS1 Antigen', unit: '', referenceRange: 'Non-Reactive' },
      { testName: 'Dengue IgM Antibody', unit: '', referenceRange: 'Non-Reactive' },
      { testName: 'Malaria Antigen (P.f / P.v)', unit: '', referenceRange: 'Negative' },
    ],
    interpretation: `Screening assay for acute febrile illness. Confirm borderline / indeterminate results with ELISA or PCR.`,
  },
};

export type ReportAnalyte = {
  section: string;
  name: string;
  result: string;
  unit: string;
  referenceRange: string;
  remarks: string;
  confidence?: number;
  needsReview?: boolean;
};

export type OcrExtractResult = {
  rows: ReportAnalyte[];
  warnings: string[];
  rawText: string;
};

export type PatientDetails = {
  sampleNo: string;
  date: string;
  ageGender: string;
  registeredOn: string;
  sampleType: string;
  referredBy: string;
  doctorName: string;
  doctorPosition: string;
  uhid: string;
};

export type ReportDraft = {
  reportType: ReportType;
  otherTestType?: string;
  interpretation?: string;
  title: string;
  isHuman?: boolean;
  clinicName?: string;
  owner: Owner;
  pet: Pet;
  patientDetails: PatientDetails;
  analytes: ReportAnalyte[];
  logoDataUrl?: string;
};

export type SavedReport = {
  id: string;
  reportType: ReportType;
  otherTestType?: string;
  interpretation?: string;
  title: string;
  ownerId: string;
  petId: string;
  petSnapshot: Pet;
  ownerSnapshot: Owner;
  patientDetails: PatientDetails;
  analytes: ReportAnalyte[];
  sourceImageName: string;
  ocrText: string;
  logoData: string;
  pdfData: string;
  createdAt: string;
};
