import { jsPDF } from 'jspdf';
import type { Owner, Pet, Surgery } from './api';
import type { HospitalProfile } from './hospital';
import type { ClinicSettings } from './settings';
import { drawPdfBrandFooter, drawPdfClinicLogo, resolvePdfBrand } from './pdf-brand';

export type SurgeryConsentInput = {
  surgeryNumber?: string;
  procedureName: string;
  procedureType?: Surgery['procedureType'];
  date: string;
  time?: string;
  theater?: string;
  anesthesiaType: string;
  surgeonName: string;
  doctorQualification?: string;
  signatoryName: string;
  signatoryRelationship?: string;
  signatoryPhone: string;
  signatoryAddress?: string;
  petName: string;
  petSpeciesBreed?: string;
  petGenderWeight?: string;
  emergencyPhone?: string;
  riskNotes?: string;
  fastingHours?: number;
  estimatedCost?: string;
  consentSigned?: boolean;
  consentDate?: string;
};

export function buildSurgeryConsentPdf(params: {
  input: SurgeryConsentInput;
  hospital: HospitalProfile | null;
  settings: ClinicSettings;
  pet?: Pet;
  owner?: Owner;
}): jsPDF {
  const { input, hospital, settings, pet, owner } = params;
  const isHuman = hospital?.clinicType === 'human';
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 40;
  const contentWidth = pageWidth - margin * 2;
  let y = 36;

  const brand = resolvePdfBrand(hospital, settings);
  const { clinicName, clinicAddress, clinicPhone, clinicEmail } = brand;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 44) {
      doc.addPage();
      y = 40;
    }
  };

  // Header
  drawPdfClinicLogo(doc, brand, margin, y, 48);
  const textX = margin + 60;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...brand.plum);
  doc.text(clinicName, textX, y + 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(80, 80, 90);
  if (clinicAddress) {
    const addrLines = doc.splitTextToSize(clinicAddress, pageWidth - textX - margin);
    doc.text(addrLines.slice(0, 2), textX, y + 31);
  }
  const contactLine = [clinicPhone ? `Ph: ${clinicPhone}` : '', clinicEmail].filter(Boolean).join('  |  ');
  if (contactLine) {
    doc.text(contactLine, textX, y + 50);
  }

  y += 66;
  doc.setDrawColor(...brand.plum);
  doc.setLineWidth(1.2);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;

  // Document Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.setTextColor(25, 25, 35);
  doc.text(
    isHuman
      ? 'SURGICAL / ANESTHESIA INFORMED CONSENT & RISK INDEMNITY FORM'
      : 'PRE-OPERATIVE SURGICAL CONSENT & RISK INDEMNITY FORM',
    pageWidth / 2,
    y,
    { align: 'center' },
  );
  y += 14;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(95, 95, 110);
  doc.text(
    `Ref: ${input.surgeryNumber || 'PRE-OP'}   |   Scheduled Date: ${input.date || '__________'} ${input.time ? `at ${input.time}` : ''}`,
    pageWidth / 2,
    y,
    { align: 'center' },
  );
  y += 14;

  // Patient & Owner Particulars Box
  const patientName = input.petName || pet?.name || '______________________';
  const ownerName = input.signatoryName || owner?.name || '______________________';
  const ownerPhone = input.signatoryPhone || owner?.phone || '________________';
  const ownerAddr = input.signatoryAddress || owner?.address || '';
  const speciesBreed =
    input.petSpeciesBreed ||
    (isHuman
      ? `${pet?.gender || '—'}${pet?.bloodGroup ? ` | Blood: ${pet.bloodGroup}` : ''}`
      : [pet?.species, pet?.breed].filter(Boolean).join(' / ') || '—');
  const genderWeight =
    input.petGenderWeight ||
    [pet?.gender, pet?.weightKg ? `${pet.weightKg} kg` : ''].filter(Boolean).join(' | ') ||
    '—';

  doc.setFillColor(...brand.softTint);
  doc.setDrawColor(...brand.line);
  doc.setLineWidth(0.7);
  const boxHeight = ownerAddr ? 96 : 82;
  doc.roundedRect(margin, y, contentWidth, boxHeight, 6, 6, 'FD');

  doc.setFontSize(9.2);
  doc.setTextColor(...brand.ink);
  const col2X = margin + contentWidth / 2 + 8;

  const drawPair = (label: string, val: string, px: number, py: number, maxW: number) => {
    doc.setFont('helvetica', 'bold');
    doc.text(`${label}:`, px, py);
    const lw = doc.getTextWidth(`${label}: `);
    doc.setFont('helvetica', 'normal');
    const clipped = doc.splitTextToSize(val || '—', Math.max(60, maxW - lw))[0] || '—';
    doc.text(clipped, px + lw, py);
  };

  const halfW = contentWidth / 2 - 20;
  drawPair(isHuman ? 'Patient Name' : 'Pet Name', patientName, margin + 12, y + 17, halfW);
  drawPair(isHuman ? 'Patient / Guardian' : 'Owner Name', ownerName, col2X, y + 17, halfW);

  drawPair(isHuman ? 'Gender / Blood' : 'Species / Breed', speciesBreed, margin + 12, y + 34, halfW);
  drawPair('Contact Phone', ownerPhone, col2X, y + 34, halfW);

  drawPair('Gender / Weight', genderWeight, margin + 12, y + 51, halfW);
  drawPair('Surgeon / Doctor', input.surgeonName || 'Attending Surgeon', col2X, y + 51, halfW);

  drawPair('Planned Procedure', input.procedureName || '______________________', margin + 12, y + 68, halfW);
  drawPair('Anesthesia', input.anesthesiaType || 'General Anesthesia / Sedation', col2X, y + 68, halfW);

  if (ownerAddr) {
    drawPair('Address', ownerAddr, margin + 12, y + 85, contentWidth - 24);
  }

  y += boxHeight + 16;

  // Clinical Disclosure & Indemnity Clauses
  const subjectTerm = isHuman ? 'the patient' : 'my animal / pet named above';
  const signatoryTerm = isHuman ? 'I (the patient / authorized legal guardian)' : 'I (the owner / authorized caretaker)';

  const clauses: Array<{ heading: string; body: string }> = [
    {
      heading: '1. Authorization for Surgery & Anesthesia',
      body: `${signatoryTerm} hereby authorize ${clinicName}, its attending veterinary/medical surgeons, anesthetists, and clinical staff to perform the surgical/medical procedure ("${input.procedureName || 'specified procedure'}") and to administer local, regional, sedation, or general anesthesia, intravenous fluids, and emergency life-support medications deemed clinically necessary for ${subjectTerm}.`,
    },
    {
      heading: '2. Understanding of Surgical & Intraoperative / Post-Operative Risks',
      body: `The nature, purpose, benefits, alternative options, and potential risks of this operation and anesthesia have been clearly explained to me. I understand and accept that despite reasonable professional skill and care, unexpected medical complications may occur before, during (intraoperative), or after (post-operative) the surgery. Such risks include, without limitation: adverse or allergic reactions to anesthetic drugs, respiratory or cardiac arrest, severe hemorrhage, shock, blood clots, wound infection or dehiscence, organ failure, permanent disability, or loss of life. I acknowledge that no guarantee or assurance of cure or outcome has been made.`,
    },
    {
      heading: '3. Indemnity & Release of Responsibility Declaration',
      body: `I confirm that I am consenting to this operation voluntarily after weighing the medical risks. In the event of any unavoidable intraoperative or post-operative complication, adverse reaction, organ failure, or mortality during or following the procedure despite standard clinical care, ${signatoryTerm} hereby release and indemnify ${clinicName}, the attending surgeon (${input.surgeonName || 'Attending Doctor'}), anesthetists, and support staff from any legal, civil, or financial liability or claim for damages.`,
    },
    {
      heading: '4. Emergency Intervention, Fasting & Financial Consent',
      body: `If any unforeseen condition is discovered during the operation requiring immediate additional or life-saving intervention, I authorize the surgical team to act in the best medical interest of ${subjectTerm}. ${typeof input.fastingHours === 'number' && input.fastingHours > 0 ? `Pre-op fasting verified: ${input.fastingHours} hours. ` : ''}${input.estimatedCost ? `Estimated charges acknowledged: ${input.estimatedCost}. ` : ''}Emergency Contact: ${input.emergencyPhone || ownerPhone}.`,
    },
  ];

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...brand.plum);
  doc.text('INFORMED CONSENT, RISK ACKNOWLEDGEMENT & INDEMNITY TERMS', margin, y);
  y += 14;

  for (const clause of clauses) {
    const bodyLines = doc.splitTextToSize(clause.body, contentWidth);
    ensureSpace(16 + bodyLines.length * 12 + 8);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.3);
    doc.setTextColor(30, 30, 42);
    doc.text(clause.heading, margin, y);
    y += 13;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(55, 55, 68);
    doc.text(bodyLines, margin, y);
    y += bodyLines.length * 11.8 + 8;
  }

  if (input.riskNotes?.trim()) {
    const noteLines = doc.splitTextToSize(`Patient-Specific Risk / Clinical Notes: ${input.riskNotes.trim()}`, contentWidth - 16);
    ensureSpace(noteLines.length * 12 + 22);
    doc.setFillColor(255, 248, 235);
    doc.setDrawColor(235, 200, 140);
    const nH = noteLines.length * 12 + 14;
    doc.roundedRect(margin, y, contentWidth, nH, 4, 4, 'FD');
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.6);
    doc.setTextColor(120, 75, 20);
    doc.text(noteLines, margin + 8, y + 14);
    y += nH + 12;
  }

  // Signature Section
  ensureSpace(125);
  y += 6;
  doc.setDrawColor(...brand.line);
  doc.setLineWidth(0.7);
  doc.line(margin, y, pageWidth - margin, y);
  y += 14;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(30, 30, 42);
  doc.text(
    'I HAVE READ (OR HAD READ TO ME) AND FULLY UNDERSTOOD ALL TERMS ABOVE BEFORE SIGNING.',
    margin,
    y,
  );
  y += 28;

  const sigW = (contentWidth - 30) / 3;
  const sig1X = margin;
  const sig2X = margin + sigW + 15;
  const sig3X = margin + (sigW + 15) * 2;

  doc.setDrawColor(90, 90, 105);
  doc.setLineWidth(0.8);
  doc.line(sig1X, y + 22, sig1X + sigW, y + 22);
  doc.line(sig2X, y + 22, sig2X + sigW, y + 22);
  doc.line(sig3X, y + 22, sig3X + sigW, y + 22);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 30, 42);
  doc.text(isHuman ? 'Patient / Guardian Signature' : 'Owner / Caretaker Signature', sig1X, y + 34);
  doc.text('Witness Signature', sig2X, y + 34);
  doc.text('Surgeon / Attending Doctor', sig3X, y + 34);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(95, 95, 110);
  doc.text(`Name: ${ownerName}`, sig1X, y + 47);
  doc.text(
    `Rel: ${input.signatoryRelationship || (isHuman ? 'Self / Guardian' : 'Owner')} | Date: ${input.consentDate || input.date || '________'}`,
    sig1X,
    y + 59,
  );

  doc.text('Name: ______________________', sig2X, y + 47);
  doc.text('Phone / Date: _______________', sig2X, y + 59);

  doc.text(input.surgeonName || clinicName, sig3X, y + 47);
  if (input.doctorQualification) {
    doc.text(input.doctorQualification, sig3X, y + 59);
  } else {
    doc.text(clinicName, sig3X, y + 59);
  }

  drawPdfBrandFooter(doc, margin);
  return doc;
}
