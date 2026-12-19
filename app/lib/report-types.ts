import type { Owner, Pet } from './api';

export type ReportType = 'BIO' | 'CBC' | 'OTHER';

export const VET_OTHER_TEST_TYPES = [
  'COMPLETE URINALYSIS',
  'FECAL / STOOL EXAMINATION',
  'BLOOD SMEAR / HEMOPARASITE',
  'ELECTROLYTES & BLOOD GAS',
  'COAGULATION PROFILE (PT / aPTT)',
  'PANCREATITIS (cPL / fPL)',
  'RENAL EARLY MARKER (SDMA & UPC)',
  'PARVO / DISTEMPER / CORONA RAPID',
  'TICK FEVER / 4DX RAPID PANEL',
  'FELINE VIRAL PANEL (FeLV / FIV / FPV)',
  'SKIN SCRAPING & DERMATOLOGY',
  'CULTURE & ANTIBIOTIC SENSITIVITY',
  'FNAC / CYTOLOGY & BIOPSY',
  'CANINE FREE T4',
  'CANINE TT4',
  'CANINE TSH',
  'FELINE TOTAL T4',
  'Canine Progesterone',
  'CORTISOL (ACTH / LDDST)',
  'TROPONIN-I',
  'NT-proBNP (CANINE / FELINE)',
  'BILE ACIDS (PRE & POST-PRANDIAL)',
  'SERUM FRUCTOSAMINE',
  'CANINE CRP / FELINE SAA',
  'RADIOLOGY (X-RAY) REPORT',
  'ULTRASOUND (USG / ECHO) REPORT',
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
  'FELINE TOTAL T4': {
    name: 'FELINE TOTAL T4',
    section: 'FELINE THYROID',
    testName: 'Feline Total T4 (TT4)',
    unit: 'µg/dL',
    referenceRange: '0.8-4.7',
    interpretation: `Interpretation (Feline):
< 0.8 µg/dL: Possible hypothyroidism or non-thyroidal illness (sick euthyroid)
0.8 - 4.7 µg/dL: Normal euthyroid
> 4.7 µg/dL: Consistent with Feline Hyperthyroidism (correlate with Free T4 and heart rate).`,
  },
  'NT-proBNP (CANINE / FELINE)': {
    name: 'NT-proBNP (CANINE / FELINE)',
    section: 'CARDIAC BIOMARKER',
    testName: 'NT-proBNP',
    unit: 'pmol/L',
    referenceRange: '< 900',
    interpretation: `Cardiac Stretch / Cardiomyopathy Screening:
Dog: < 900 pmol/L Normal | 900 - 1800 Equivocal | > 1800 Significant myocardial stretch / CHF risk.
Cat: < 100 pmol/L Normal | > 100 Abnormal — consider echocardiography.`,
  },
  'COMPLETE URINALYSIS': {
    name: 'COMPLETE URINALYSIS',
    section: 'URINALYSIS',
    testName: 'Urine Specific Gravity (USG)',
    unit: '',
    referenceRange: '1.015-1.045',
    rows: [
      { testName: 'Color & Appearance', unit: '', referenceRange: 'Pale Yellow / Clear' },
      { testName: 'Urine Specific Gravity (USG)', unit: '', referenceRange: '1.015-1.045' },
      { testName: 'Urine pH', unit: '', referenceRange: '5.5-7.5' },
      { testName: 'Protein (Dipstick)', unit: '', referenceRange: 'Negative' },
      { testName: 'Glucose', unit: '', referenceRange: 'Negative' },
      { testName: 'Ketones', unit: '', referenceRange: 'Negative' },
      { testName: 'Bilirubin', unit: '', referenceRange: 'Negative / Trace' },
      { testName: 'Blood / Hemoglobin', unit: '', referenceRange: 'Negative' },
      { testName: 'Sediment RBC / WBC (HPF)', unit: '/hpf', referenceRange: '0-3' },
      { testName: 'Crystals / Casts / Bacteria', unit: '', referenceRange: 'None seen' },
    ],
    interpretation: `Interpretation:
Evaluate USG alongside serum BUN/Creatinine to distinguish pre-renal from renal azotemia. Presence of crystals/bacteria suggests UTI or urolithiasis; confirm via urine culture.`,
  },
  'FECAL / STOOL EXAMINATION': {
    name: 'FECAL / STOOL EXAMINATION',
    section: 'FECAL PARASITOLOGY',
    testName: 'Fecal Floatation (Ova & Parasites)',
    unit: '',
    referenceRange: 'None seen',
    rows: [
      { testName: 'Consistency & Color', unit: '', referenceRange: 'Formed / Brown' },
      { testName: 'Fecal Floatation (Helminth Ova)', unit: '', referenceRange: 'None seen' },
      { testName: 'Giardia Antigen / Cysts', unit: '', referenceRange: 'Negative' },
      { testName: 'Coccidia Oocysts', unit: '', referenceRange: 'Negative' },
      { testName: 'Occult Blood', unit: '', referenceRange: 'Negative' },
      { testName: 'Undigested Fat / Starch / Flora', unit: '', referenceRange: 'Normal flora' },
    ],
    interpretation: `Interpretation:
Negative single fecal does not completely exclude intermittent shedding; repeat after deworming or if diarrhea persists.`,
  },
  'BLOOD SMEAR / HEMOPARASITE': {
    name: 'BLOOD SMEAR / HEMOPARASITE',
    section: 'BLOOD SMEAR MICROSCOPY',
    testName: 'Babesia / Hemoparasite Screen',
    unit: '',
    referenceRange: 'Not Seen',
    rows: [
      { testName: 'Babesia spp. (B. canis / gibsoni)', unit: '', referenceRange: 'Not Seen' },
      { testName: 'Ehrlichia / Anaplasma Morulae', unit: '', referenceRange: 'Not Seen' },
      { testName: 'Hepatozoon / Trypanosoma / Microfilaria', unit: '', referenceRange: 'Not Seen' },
      { testName: 'RBC Morphology (Anisocytosis / Polychromasia)', unit: '', referenceRange: 'Normal' },
      { testName: 'Platelet Estimate & Clumping', unit: '', referenceRange: 'Adequate' },
    ],
    interpretation: `Interpretation:
Microscopy sensitivity is lower in chronic/low-parasitemia tick fever. Correlate with CBC platelet count and PCR / 4Dx serology.`,
  },
  'ELECTROLYTES & BLOOD GAS': {
    name: 'ELECTROLYTES & BLOOD GAS',
    section: 'ELECTROLYTES & ACID-BASE',
    testName: 'Sodium (Na+)',
    unit: 'mmol/L',
    referenceRange: '139-154',
    rows: [
      { testName: 'Sodium (Na+)', unit: 'mmol/L', referenceRange: '139-154' },
      { testName: 'Potassium (K+)', unit: 'mmol/L', referenceRange: '3.6-5.5' },
      { testName: 'Chloride (Cl-)', unit: 'mmol/L', referenceRange: '105-118' },
      { testName: 'Ionized Calcium (iCa)', unit: 'mmol/L', referenceRange: '1.15-1.45' },
      { testName: 'Total Calcium (Ca)', unit: 'mg/dL', referenceRange: '8.5-11.8' },
      { testName: 'Phosphorus (P)', unit: 'mg/dL', referenceRange: '2.5-6.0' },
      { testName: 'Venous pH / HCO3- / Lactate', unit: 'mmol/L', referenceRange: '7.35-7.45 / < 2.5' },
    ],
    interpretation: `Interpretation:
Monitor Na+/K+ closely in Addisonian crisis, urethral obstruction, persistent vomiting/diarrhea, and IV fluid resuscitation.`,
  },
  'COAGULATION PROFILE (PT / aPTT)': {
    name: 'COAGULATION PROFILE (PT / aPTT)',
    section: 'COAGULATION PANEL',
    testName: 'Prothrombin Time (PT)',
    unit: 'sec',
    referenceRange: '6.0-11.0',
    rows: [
      { testName: 'Prothrombin Time (PT)', unit: 'sec', referenceRange: '6.0-11.0' },
      { testName: 'Activated Partial Thromboplastin Time (aPTT)', unit: 'sec', referenceRange: '10.0-18.0' },
      { testName: 'Buccal Mucosal Bleeding Time (BMBT)', unit: 'min', referenceRange: '< 4.0' },
      { testName: 'Fibrinogen / D-Dimer', unit: 'mg/dL', referenceRange: '150-350' },
    ],
    interpretation: `Pre-Operative & Bleeding Workup:
Prolonged PT/aPTT indicates rodenticide toxicity, hepatic failure, DIC, or inherited clotting factor deficiency. Verify platelet count prior to surgery.`,
  },
  'PANCREATITIS (cPL / fPL)': {
    name: 'PANCREATITIS (cPL / fPL)',
    section: 'PANCREATIC LIPASE',
    testName: 'Canine / Feline Spec PL (cPL / fPL)',
    unit: 'µg/L',
    referenceRange: '< 200',
    rows: [
      { testName: 'Spec cPL / fPL Rapid / Quantitative', unit: 'µg/L', referenceRange: '< 200' },
      { testName: 'Serum Lipase (DGGR)', unit: 'U/L', referenceRange: '10-150' },
    ],
    interpretation: `Canine Spec cPL: < 200 µg/L Normal | 200-399 Equivocal | >= 400 Consistent with Pancreatitis.
Feline Spec fPL: <= 3.5 µg/L Normal | >= 5.4 Consistent with Pancreatitis.`,
  },
  'RENAL EARLY MARKER (SDMA & UPC)': {
    name: 'RENAL EARLY MARKER (SDMA & UPC)',
    section: 'EARLY RENAL FUNCTION',
    testName: 'SDMA (Symmetric Dimethylarginine)',
    unit: 'µg/dL',
    referenceRange: '0-14',
    rows: [
      { testName: 'SDMA (Symmetric Dimethylarginine)', unit: 'µg/dL', referenceRange: '0-14' },
      { testName: 'Urine Protein : Creatinine Ratio (UPC)', unit: 'ratio', referenceRange: '< 0.2' },
    ],
    interpretation: `IRIS Staging Reference:
SDMA > 14 µg/dL detects early GFR decline earlier than Creatinine.
UPC: < 0.2 Non-proteinuric | 0.2-0.5 Borderline | > 0.5 Proteinuric (dogs).`,
  },
  'PARVO / DISTEMPER / CORONA RAPID': {
    name: 'PARVO / DISTEMPER / CORONA RAPID',
    section: 'CANINE RAPID VIRAL SCREEN',
    testName: 'Canine Parvovirus (CPV Ag)',
    unit: '',
    referenceRange: 'Negative',
    rows: [
      { testName: 'Canine Parvovirus (CPV Ag - Fecal)', unit: '', referenceRange: 'Negative' },
      { testName: 'Canine Coronavirus (CCV Ag - Fecal)', unit: '', referenceRange: 'Negative' },
      { testName: 'Canine Distemper Virus (CDV Ag - Conj/Nasal)', unit: '', referenceRange: 'Negative' },
    ],
    interpretation: `Interpretation:
Recent modified-live vaccination (within 5-14 days) can occasionally yield transient weak false-positive fecal CPV Ag. Isolate CPV/CDV-positive patients immediately.`,
  },
  'TICK FEVER / 4DX RAPID PANEL': {
    name: 'TICK FEVER / 4DX RAPID PANEL',
    section: 'VECTOR-BORNE / TICK PANEL',
    testName: 'Ehrlichia canis Ab',
    unit: '',
    referenceRange: 'Negative',
    rows: [
      { testName: 'Ehrlichia canis / ewingii Antibody', unit: '', referenceRange: 'Negative' },
      { testName: 'Anaplasma phagocytophilum / platys Ab', unit: '', referenceRange: 'Negative' },
      { testName: 'Heartworm (Dirofilaria immitis) Antigen', unit: '', referenceRange: 'Negative' },
      { testName: 'Lyme (Borrelia burgdorferi) / Babesia Ab', unit: '', referenceRange: 'Negative' },
    ],
    interpretation: `Interpretation:
Positive antibody indicates exposure or active infection; correlate with CBC thrombocytopenia/anemia, PCR, and blood smear before starting doxycycline/imidocarb therapy.`,
  },
  'FELINE VIRAL PANEL (FeLV / FIV / FPV)': {
    name: 'FELINE VIRAL PANEL (FeLV / FIV / FPV)',
    section: 'FELINE INFECTIOUS SCREEN',
    testName: 'Feline Leukemia Virus (FeLV Ag)',
    unit: '',
    referenceRange: 'Negative',
    rows: [
      { testName: 'FeLV (Feline Leukemia Virus Ag)', unit: '', referenceRange: 'Negative' },
      { testName: 'FIV (Feline Immunodeficiency Virus Ab)', unit: '', referenceRange: 'Negative' },
      { testName: 'FPV (Feline Panleukopenia Ag - Fecal)', unit: '', referenceRange: 'Negative' },
      { testName: 'FCoV / Toxoplasma Antibody', unit: '', referenceRange: 'Negative' },
    ],
    interpretation: `Interpretation:
Kittens < 6 months with FIV+ antibodies may carry maternal antibodies; retest after 6 months of age or confirm by PCR.`,
  },
  'SKIN SCRAPING & DERMATOLOGY': {
    name: 'SKIN SCRAPING & DERMATOLOGY',
    section: 'DERMATOLOGY MICROSCOPY',
    testName: 'Deep Skin Scraping (Mites)',
    unit: '',
    referenceRange: 'None seen',
    rows: [
      { testName: 'Deep Skin Scraping (Demodex / Sarcoptes)', unit: '', referenceRange: 'None seen' },
      { testName: 'KOH Mount / Wood’s Lamp / Fungal', unit: '', referenceRange: 'Negative' },
      { testName: 'Ear / Skin Cytology (Malassezia / Cocci / Rods)', unit: '', referenceRange: 'Normal flora' },
      { testName: 'Dermatophyte Culture (DTM)', unit: '', referenceRange: 'Negative' },
    ],
    interpretation: `Interpretation:
Positive Malassezia (> 5 yeasts/OIF) or intracellular bacteria indicates secondary otitis/pyoderma requiring targeted topical/systemic therapy.`,
  },
  'CULTURE & ANTIBIOTIC SENSITIVITY': {
    name: 'CULTURE & ANTIBIOTIC SENSITIVITY',
    section: 'MICROBIOLOGY & AST',
    testName: 'Specimen / Organism Isolated',
    unit: '',
    referenceRange: 'No growth',
    rows: [
      { testName: 'Sample Source & Organism Isolated', unit: '', referenceRange: 'No growth' },
      { testName: 'Sensitive Antibiotics (S)', unit: '', referenceRange: 'Report list' },
      { testName: 'Intermediate Antibiotics (I)', unit: '', referenceRange: '—' },
      { testName: 'Resistant Antibiotics (R)', unit: '', referenceRange: '—' },
    ],
    interpretation: `Antimicrobial Stewardship Note:
Select narrowest-spectrum sensitive antibiotic appropriate for infection site penetration and renal/hepatic status.`,
  },
  'FNAC / CYTOLOGY & BIOPSY': {
    name: 'FNAC / CYTOLOGY & BIOPSY',
    section: 'CYTOLOGY / HISTOPATHOLOGY',
    testName: 'Site & Sample Adequacy',
    unit: '',
    referenceRange: 'Benign / Reactive',
    rows: [
      { testName: 'Anatomical Site & Gross Appearance', unit: '', referenceRange: '—' },
      { testName: 'Microscopic Cellular Findings', unit: '', referenceRange: 'No atypia' },
      { testName: 'Mitotic Index / Margins / Grade', unit: '', referenceRange: 'Clean / Low' },
    ],
    interpretation: `Interpretation:
Correlate cytologic/histopathologic impression with surgical excision margins, regional lymph nodes, and staging imaging.`,
  },
  'CORTISOL (ACTH / LDDST)': {
    name: 'CORTISOL (ACTH / LDDST)',
    section: 'ADRENAL ENDOCRINE PANEL',
    testName: 'Basal Serum Cortisol',
    unit: 'µg/dL',
    referenceRange: '1.0-5.0',
    rows: [
      { testName: 'Basal Cortisol (0 hr)', unit: 'µg/dL', referenceRange: '1.0-5.0' },
      { testName: 'Post-ACTH (1 hr) / LDDST (4 hr)', unit: 'µg/dL', referenceRange: '6.0-18.0 / < 1.4' },
      { testName: 'Post-LDDST (8 hr)', unit: 'µg/dL', referenceRange: '< 1.4' },
    ],
    interpretation: `Interpretation:
Post-ACTH > 22 µg/dL supports Hyperadrenocorticism (Cushing's); Basal & Post-ACTH both < 2.0 µg/dL supports Hypoadrenocorticism (Addison's).`,
  },
  'BILE ACIDS (PRE & POST-PRANDIAL)': {
    name: 'BILE ACIDS (PRE & POST-PRANDIAL)',
    section: 'HEPATIC FUNCTION',
    testName: 'Fasting (Pre-prandial) Bile Acids',
    unit: 'µmol/L',
    referenceRange: '< 15',
    rows: [
      { testName: 'Fasting (Pre-prandial) Bile Acids', unit: 'µmol/L', referenceRange: '< 15' },
      { testName: '2-Hour Post-Prandial Bile Acids', unit: 'µmol/L', referenceRange: '< 25' },
    ],
    interpretation: `Interpretation:
Markedly elevated fasting or post-prandial bile acids (> 25-30 µmol/L in absence of icterus) strongly suggest hepatobiliary dysfunction or portosystemic shunt (PSS).`,
  },
  'SERUM FRUCTOSAMINE': {
    name: 'SERUM FRUCTOSAMINE',
    section: 'GLYCEMIC CONTROL',
    testName: 'Serum Fructosamine',
    unit: 'µmol/L',
    referenceRange: '190-365',
    interpretation: `Reflects average blood glucose over the preceding 1-3 weeks (unaffected by stress hyperglycemia in cats):
200-350 µmol/L: Good diabetic control | 350-450: Fair | > 500: Poor control / consider insulin adjustment.`,
  },
  'CANINE CRP / FELINE SAA': {
    name: 'CANINE CRP / FELINE SAA',
    section: 'ACUTE INFLAMMATION',
    testName: 'Canine CRP / Feline SAA',
    unit: 'mg/L',
    referenceRange: '< 10',
    interpretation: `Acute Phase Protein:
Elevated Canine CRP (> 10 mg/L) or Feline SAA (> 5 mg/L) indicates active systemic inflammation, infection, or tissue injury and drops rapidly once treatment succeeds.`,
  },
  'RADIOLOGY (X-RAY) REPORT': {
    name: 'RADIOLOGY (X-RAY) REPORT',
    section: 'DIAGNOSTIC IMAGING (X-RAY)',
    testName: 'Region & Views Acquired',
    unit: '',
    referenceRange: 'Normal anatomy',
    rows: [
      { testName: 'Anatomical Region & Projections', unit: '', referenceRange: 'Thorax / Abd / Ortho' },
      { testName: 'Cardiopulmonary / Pleural / Bone Findings', unit: '', referenceRange: 'Unremarkable' },
      { testName: 'Visceral / Soft Tissue Findings', unit: '', referenceRange: 'Normal silhouette' },
    ],
    interpretation: `Radiographic Impression:
Correlate imaging findings with clinical signs, auscultation, and follow-up views as needed.`,
  },
  'ULTRASOUND (USG / ECHO) REPORT': {
    name: 'ULTRASOUND (USG / ECHO) REPORT',
    section: 'ULTRASOUND / ECHOCARDIOGRAPHY',
    testName: 'Scan Focus & Liver / Spleen',
    unit: '',
    referenceRange: 'Normal echotexture',
    rows: [
      { testName: 'Liver, Gallbladder & Spleen', unit: '', referenceRange: 'Normal echogenicity' },
      { testName: 'Kidneys, Adrenals & Urinary Bladder', unit: '', referenceRange: 'Normal CMD / No calculi' },
      { testName: 'GI Tract / Uterus / Pregnancy / Cardiac EF%', unit: '', referenceRange: 'Unremarkable' },
      { testName: 'Free Fluid / Lymphadenopathy', unit: '', referenceRange: 'None seen' },
    ],
    interpretation: `Sonographic Impression:
Correlate ultrasound measurements and echotexture with hematology, urinalysis, and clinical follow-up.`,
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
