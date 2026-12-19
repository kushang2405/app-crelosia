import { jsPDF } from 'jspdf';
import type { Prescription, Pet, Owner } from './api';
import type { ClinicSettings } from './settings';
import type { HospitalProfile } from './hospital';
import { drawPdfBrandFooter, drawPdfClinicLogo, resolvePdfBrand } from './pdf-brand';

export function buildPrescriptionPdf(params: {
  prescription: Prescription;
  pet?: Pet;
  owner?: Owner;
  hospital: HospitalProfile | null;
  settings: ClinicSettings;
}): jsPDF {
  const { prescription, pet, owner, hospital, settings } = params;
  const isHuman = hospital?.clinicType === 'human';
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 40;

  const brand = resolvePdfBrand(hospital, settings);
  const { clinicName, clinicAddress, clinicPhone, clinicEmail } = brand;

  // Header (renders custom clinic logo if set, otherwise default Crelosia Concept 3 badge)
  drawPdfClinicLogo(doc, brand, 40, y, 52);
  const textX = 105;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(...brand.plum);
  doc.text(clinicName, textX, y + 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(80, 80, 90);
  if (clinicAddress) {
    const addrLines = doc.splitTextToSize(clinicAddress, pageWidth - textX - 40);
    doc.text(addrLines, textX, y + 34);
  }
  const contactLine = [clinicPhone ? `Ph: ${clinicPhone}` : '', clinicEmail].filter(Boolean).join('  |  ');
  if (contactLine) {
    doc.text(contactLine, textX, y + 54);
  }

  y += 72;
  doc.setDrawColor(210, 210, 220);
  doc.setLineWidth(1);
  doc.line(40, y, pageWidth - 40, y);
  y += 18;

  // Title Row
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(25, 25, 35);
  doc.text(isHuman ? 'OPD CONSULTATION & E-PRESCRIPTION' : 'VETERINARY PRESCRIPTION (Rx)', 40, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Rx No: ${prescription.prescriptionNumber || '—'}   |   Date: ${prescription.date || '—'}`, pageWidth - 40, y, {
    align: 'right',
  });
  y += 16;

  // Patient Box
  doc.setFillColor(...brand.softTint);
  doc.setDrawColor(...brand.line);
  doc.setLineWidth(0.7);
  doc.roundedRect(40, y, pageWidth - 80, 56, 6, 6, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...brand.ink);
  const patientLabel = isHuman ? 'Patient' : 'Pet';
  doc.text(`${patientLabel}: ${pet?.name || 'Unknown'}`, 52, y + 18);
  doc.text(`Doctor: ${prescription.vet || 'Attending Doctor'}`, pageWidth / 2 + 10, y + 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(70, 70, 85);
  const metaParts: string[] = [];
  if (pet?.gender && pet.gender !== 'Unknown') metaParts.push(`Gender: ${pet.gender}`);
  if (!isHuman && pet?.species) metaParts.push(`${pet.species}${pet.breed ? ` (${pet.breed})` : ''}`);
  if (isHuman && pet?.bloodGroup && pet.bloodGroup !== 'Unknown') metaParts.push(`Blood Group: ${pet.bloodGroup}`);
  if (isHuman && pet?.patientUid) metaParts.push(`UHID: ${pet.patientUid}`);
  if (owner?.phone) metaParts.push(`Phone: ${owner.phone}`);
  if (!isHuman && owner?.name) metaParts.push(`Owner: ${owner.name}`);
  doc.text(metaParts.join('  •  ') || '—', 52, y + 36);
  if (prescription.branch) {
    doc.text(`Branch: ${prescription.branch}`, pageWidth / 2 + 10, y + 36);
  }
  y += 70;

  // Vitals Strip
  const v = prescription.vitals || {};
  const vitalsList = [
    v.bpSys && v.bpDia ? `BP: ${v.bpSys}/${v.bpDia} mmHg` : '',
    v.pulse ? `Pulse: ${v.pulse} bpm` : '',
    v.tempC ? `Temp: ${v.tempC}°C` : '',
    v.spo2 ? `SpO2: ${v.spo2}%` : '',
    v.respRate ? `RR: ${v.respRate}/min` : '',
    v.weightKg ? `Wt: ${v.weightKg} kg` : '',
    v.heightCm ? `Ht: ${v.heightCm} cm` : '',
  ].filter(Boolean);

  if (vitalsList.length > 0) {
    doc.setFillColor(240, 249, 255);
    doc.roundedRect(40, y, pageWidth - 80, 26, 4, 4, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(12, 74, 110);
    doc.text(`VITALS:  ${vitalsList.join('   |   ')}`, 50, y + 16);
    y += 38;
  }

  // Clinical Findings
  const addSection = (title: string, content?: string) => {
    if (!content || !content.trim()) return;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...brand.plum);
    doc.text(title, 40, y);
    y += 13;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(40, 40, 50);
    const lines = doc.splitTextToSize(content.trim(), pageWidth - 80);
    doc.text(lines, 40, y);
    y += lines.length * 13 + 8;
  };

  addSection('Chief Complaint', prescription.chiefComplaint);
  addSection('Clinical Examination', prescription.examination);
  addSection('Diagnosis', prescription.diagnosis);

  // Rx Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...brand.plum);
  doc.text('Rx — Medications', 40, y);
  y += 14;

  doc.setFillColor(...brand.plum);
  doc.rect(40, y, pageWidth - 80, 22, 'F');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text('#', 48, y + 14);
  doc.text('Medicine', 70, y + 14);
  doc.text('Dosage', 235, y + 14);
  doc.text('Frequency & Timing', 310, y + 14);
  doc.text('Duration', 475, y + 14);
  y += 26;

  doc.setTextColor(30, 30, 40);
  (prescription.items || []).forEach((item, idx) => {
    if (y > 720) {
      doc.addPage();
      y = 50;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(String(idx + 1), 48, y);
    doc.text(item.medicineName || '—', 70, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(item.dosage || `${item.dosageValue || ''} ${item.dosageUnit || ''}`.trim() || '—', 235, y);
    const freqText = [item.frequency, item.foodRestriction && item.foodRestriction !== 'None' ? item.foodRestriction : '']
      .filter(Boolean)
      .join(' • ');
    doc.text(freqText || '—', 310, y);
    doc.text(item.duration || `${item.durationValue || ''} ${item.durationUnit || ''}`.trim() || '—', 475, y);

    y += 14;
    const subParts = [item.route ? `Route: ${item.route}` : '', item.instructions ? `Note: ${item.instructions}` : ''].filter(Boolean);
    if (subParts.length > 0) {
      doc.setFontSize(8);
      doc.setTextColor(100, 100, 115);
      doc.text(subParts.join('  |  '), 70, y);
      doc.setTextColor(30, 30, 40);
      y += 12;
    }
    doc.setDrawColor(235, 235, 240);
    doc.line(40, y, pageWidth - 40, y);
    y += 10;
  });

  y += 8;
  const normalizedLabOrders = Array.isArray(prescription.labOrders)
    ? prescription.labOrders
    : prescription.labOrders
    ? [String(prescription.labOrders)]
    : [];
  if (normalizedLabOrders.length > 0) {
    addSection('Recommended Investigations / Lab Tests', normalizedLabOrders.join(', '));
  }
  addSection('Advice & Lifestyle / Dietary Instructions', prescription.advice);
  addSection('Additional Clinical Notes', prescription.notes);

  if (prescription.followUpDate) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(180, 83, 9);
    doc.text(`Follow-up Visit Date: ${prescription.followUpDate}`, 40, y);
    y += 22;
  }

  // Signature Footer
  const footerY = Math.max(y + 30, 745);
  doc.setDrawColor(150, 150, 165);
  doc.line(pageWidth - 200, footerY, pageWidth - 40, footerY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(40, 40, 50);
  doc.text(prescription.vet || 'Attending Doctor', pageWidth - 120, footerY + 14, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 115);
  doc.text(clinicName, pageWidth - 120, footerY + 26, { align: 'center' });

  drawPdfBrandFooter(doc, 40);
  return doc;
}
