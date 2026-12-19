import { jsPDF } from 'jspdf';
import type { DB, Owner, Pet } from './api';
import type { ClinicSettings } from './settings';
import type { HospitalProfile } from './hospital';
import { drawPdfClinicLogo, resolvePdfBrand } from './pdf-brand';

export type PatientHistoryStats = {
  visits: number;
  prescriptions: number;
  medicines: number;
  vaccinations: number;
  surgeries: number;
  labsAndReports: number;
  groomingAndBoarding: number;
  certificates: number;
  invoices: number;
  totalBilled: number;
  totalPaid: number;
};

/** Normalize text to WinAnsi-safe characters so jsPDF Helvetica never renders broken glyphs. */
function cleanText(raw: unknown): string {
  return String(raw ?? '')
    .replace(/₹/g, 'Rs. ')
    .replace(/[•·]/g, '|')
    .replace(/[—–]/g, '-')
    .replace(/°C/g, ' C')
    .replace(/°F/g, ' F')
    .replace(/°/g, ' deg ')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/…/g, '...')
    .replace(/[^\x20-\x7E\n]/g, '')
    .trim();
}

function pdfMoney(amount: number, symbol: string): string {
  const safeSym = symbol === '₹' || !symbol ? 'Rs. ' : cleanText(symbol);
  const val = Number.isFinite(amount) ? amount : 0;
  return `${safeSym}${val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function calcAge(birthDate?: string): string {
  if (!birthDate) return '-';
  const dt = new Date(birthDate);
  if (Number.isNaN(dt.getTime())) return '-';
  const months = Math.max(0, Math.floor((Date.now() - dt.getTime()) / (1000 * 60 * 60 * 24 * 30.44)));
  if (months < 1) return '<1 mo';
  if (months < 12) return `${months} mo`;
  const yrs = Math.floor(months / 12);
  const rem = months % 12;
  return rem ? `${yrs}y ${rem}m` : `${yrs}y`;
}

/** Summarize record counts for a single pet/patient across all collections. */
export function getPatientHistoryStats(db: DB, petId: string): PatientHistoryStats {
  const visits =
    db.appointments.filter((a) => a.petId === petId).length +
    db.medRecords.filter((m) => m.petId === petId).length;
  const rxs = db.prescriptions.filter((p) => p.petId === petId);
  const medicines = rxs.reduce((s, r) => s + (r.items?.length || 0), 0);
  const vaccinations = db.vaccinations.filter((v) => v.petId === petId).length;
  const surgeries = db.surgeries.filter((s) => s.petId === petId).length;
  const labsAndReports =
    db.labTests.filter((l) => l.petId === petId).length +
    db.reports.filter((r) => r.petId === petId).length;
  const groomingAndBoarding =
    db.grooming.filter((g) => g.petId === petId).length +
    db.boarding.filter((b) => b.petId === petId).length;
  const certificates = db.certificates.filter((c) => c.petId === petId).length;
  const invs = db.invoices.filter((i) => i.petId === petId && i.docType !== 'Estimate');
  const totalBilled = invs.reduce((s, i) => s + (Number(i.total) || 0), 0);
  const totalPaid = invs.reduce((s, i) => s + (Number(i.amountPaid) || 0), 0);

  return {
    visits,
    prescriptions: rxs.length,
    medicines,
    vaccinations,
    surgeries,
    labsAndReports,
    groomingAndBoarding,
    certificates,
    invoices: invs.length,
    totalBilled,
    totalPaid,
  };
}

type TableCol = { label: string; width: number; align?: 'left' | 'right' | 'center' };

/** Build a polished, tabular multi-page medical history PDF for a single pet/patient. */
export function buildPatientFullHistoryPdf(params: {
  pet: Pet;
  owner?: Owner;
  db: DB;
  hospital: HospitalProfile | null;
  settings: ClinicSettings;
}): jsPDF {
  const { pet, owner, db, hospital, settings } = params;
  const isHuman = hospital?.clinicType === 'human';
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth(); // 595.28
  const pageHeight = doc.internal.pageSize.getHeight(); // 841.89
  const margin = 36;
  const contentWidth = pageWidth - margin * 2; // 523.28
  const bottomLimit = pageHeight - 48;
  let y = 0;

  const brand = resolvePdfBrand(hospital, settings);
  const clinicName = cleanText(brand.clinicName);
  const clinicAddress = cleanText(brand.clinicAddress);
  const clinicPhone = cleanText(brand.clinicPhone);
  const clinicEmail = cleanText(brand.clinicEmail);
  const curr = settings.currencySymbol || '₹';
  const generatedDate = new Date().toISOString().slice(0, 10);

  const drawTopAccent = () => {
    doc.setFillColor(...brand.plum);
    doc.rect(0, 0, pageWidth, 6, 'F');
    doc.setFillColor(...brand.coral);
    doc.rect(pageWidth - 130, 0, 130, 6, 'F');
  };

  const addFreshPage = () => {
    doc.addPage();
    drawTopAccent();
    y = 28;
    // Compact continuation header
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...brand.plum);
    doc.text(clinicName, margin, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(120, 115, 135);
    doc.text(
      cleanText(`${isHuman ? 'Patient' : 'Pet'}: ${pet.name} | Complete Medical File`),
      pageWidth - margin,
      y,
      { align: 'right' },
    );
    y += 8;
    doc.setDrawColor(...brand.line);
    doc.setLineWidth(0.75);
    doc.line(margin, y, pageWidth - margin, y);
    y += 16;
  };

  const ensureSpace = (needed = 42) => {
    if (y + needed > bottomLimit) {
      addFreshPage();
      return true;
    }
    return false;
  };

  // Page 1 Top Banner
  drawTopAccent();
  y = 24;

  // Clinic Header Block (custom clinic logo if set, otherwise default Crelosia Concept 3 badge)
  drawPdfClinicLogo(doc, brand, margin, y, 48);
  const textX = margin + 58;
  const badgeW = 136;
  const headerTextMaxW = pageWidth - textX - margin - badgeW - 10;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(...brand.plum);
  doc.text(clinicName, textX, y + 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(90, 86, 105);
  let infoY = y + 30;
  if (clinicAddress) {
    const addrLines = doc.splitTextToSize(clinicAddress, headerTextMaxW).slice(0, 2);
    doc.text(addrLines, textX, infoY);
    infoY += addrLines.length * 10.5;
  }
  const contactLine = [clinicPhone ? `Ph: ${clinicPhone}` : '', clinicEmail].filter(Boolean).join('  |  ');
  if (contactLine) {
    doc.text(doc.splitTextToSize(contactLine, headerTextMaxW).slice(0, 1), textX, infoY);
  }

  // Right-side Dossier Badge
  const badgeX = pageWidth - margin - badgeW;
  doc.setFillColor(...brand.softTint);
  doc.setDrawColor(...brand.line);
  doc.setLineWidth(0.8);
  doc.roundedRect(badgeX, y + 2, badgeW, 44, 5, 5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...brand.plum);
  doc.text(isHuman ? 'PATIENT MEDICAL FILE' : 'PET MEDICAL FILE', badgeX + badgeW / 2, y + 18, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 95, 118);
  doc.text(`Generated: ${generatedDate}`, badgeX + badgeW / 2, y + 33, { align: 'center' });

  y = Math.max(y + 56, infoY + 14);
  doc.setDrawColor(...brand.line);
  doc.setLineWidth(1);
  doc.line(margin, y, pageWidth - margin, y);
  y += 14;

  // Two-column Structured Patient & Owner Profile Card
  const cardH = 88;
  doc.setFillColor(...brand.softTint);
  doc.setDrawColor(...brand.line);
  doc.setLineWidth(0.8);
  doc.roundedRect(margin, y, contentWidth, cardH, 6, 6, 'FD');

  const midX = margin + contentWidth / 2;
  doc.setDrawColor(...brand.line);
  doc.line(midX, y + 10, midX, y + cardH - 10);

  const drawKv = (x: number, rowY: number, label: string, val: string, maxW: number) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 100, 120);
    doc.text(label, x, rowY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...brand.ink);
    const wrapped = doc.splitTextToSize(cleanText(val) || '-', maxW - 58);
    doc.text(wrapped[0] || '-', x + 56, rowY);
  };

  const colW = contentWidth / 2 - 20;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...brand.plum);
  doc.text(cleanText(`${isHuman ? 'PATIENT' : 'PET'}: ${pet.name}`), margin + 12, y + 18);
  doc.text(cleanText(`${isHuman ? 'GUARDIAN' : 'OWNER'}: ${owner?.name || '-'}`), midX + 12, y + 18);

  const rowGap = 13.5;
  if (isHuman) {
    drawKv(margin + 12, y + 34, 'UHID / ID:', pet.patientUid || pet.id, colW);
    drawKv(margin + 12, y + 34 + rowGap, 'Gender / Age:', `${pet.gender || '-'} | ${calcAge(pet.birthDate)}`, colW);
    drawKv(margin + 12, y + 34 + rowGap * 2, 'Blood / Wt:', `${pet.bloodGroup || '-'} | ${pet.weightKg ? `${pet.weightKg} kg` : '-'}`, colW);
    drawKv(margin + 12, y + 34 + rowGap * 3, 'ABHA ID:', pet.abhaId || '-', colW);
  } else {
    drawKv(margin + 12, y + 34, 'Species/Breed:', `${pet.species || '-'}${pet.breed ? ` (${pet.breed})` : ''}`, colW);
    drawKv(margin + 12, y + 34 + rowGap, 'Gender / Age:', `${pet.gender || '-'} | ${calcAge(pet.birthDate)} (${pet.birthDate || '-'})`, colW);
    drawKv(margin + 12, y + 34 + rowGap * 2, 'Weight / Coat:', `${pet.weightKg ? `${pet.weightKg} kg` : '-'} | ${pet.color || '-'}`, colW);
    drawKv(margin + 12, y + 34 + rowGap * 3, 'Microchip:', pet.microchipNumber || '-', colW);
  }

  drawKv(midX + 12, y + 34, 'Phone:', owner?.phone || '-', colW);
  drawKv(midX + 12, y + 34 + rowGap, 'Email:', owner?.email || '-', colW);
  drawKv(midX + 12, y + 34 + rowGap * 2, 'Plan / ID:', owner?.membershipPlan || owner?.customerId || '-', colW);
  drawKv(midX + 12, y + 34 + rowGap * 3, 'Address:', owner?.address || '-', colW);

  y += cardH + 10;

  // Allergy / Safety Alert Box
  const allergy = cleanText(pet.allergies);
  const hasAllergy = allergy && !['none', 'none known', 'no', 'n/a', 'na', 'nil', '-'].includes(allergy.toLowerCase());
  const chronic = cleanText(pet.chronicDiseases || pet.conditions);
  const hasChronic = chronic && !['none', 'none known', 'no', 'n/a', 'na', 'nil', '-'].includes(chronic.toLowerCase());
  if (hasAllergy || hasChronic) {
    const alertParts = [
      hasAllergy ? `ALLERGIES: ${allergy}` : '',
      hasChronic ? `CONDITIONS: ${chronic}` : '',
    ].filter(Boolean);
    const alertWrapped = doc.splitTextToSize(alertParts.join('   |   '), contentWidth - 26);
    const boxH = Math.max(26, alertWrapped.length * 11.5 + 13);
    ensureSpace(boxH + 8);
    doc.setFillColor(254, 242, 242);
    doc.setDrawColor(244, 63, 94);
    doc.roundedRect(margin, y, contentWidth, boxH, 5, 5, 'FD');
    doc.setFillColor(225, 29, 72);
    doc.rect(margin, y, 4, boxH, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(159, 18, 57);
    doc.text(alertWrapped, margin + 12, y + 16);
    y += boxH + 10;
  }

  // 6-Tile KPI Summary Grid (always fits cleanly within contentWidth)
  const stats = getPatientHistoryStats(db, pet.id);
  const kpis = [
    { label: 'Visits', value: String(stats.visits) },
    { label: 'Rx (Meds)', value: `${stats.prescriptions} (${stats.medicines})` },
    { label: 'Vaccines', value: String(stats.vaccinations) },
    { label: 'Labs / Reports', value: String(stats.labsAndReports) },
    { label: 'Surgeries', value: String(stats.surgeries) },
    { label: 'Total Billed', value: pdfMoney(stats.totalBilled, curr) },
  ];
  const gap = 6;
  const tileW = (contentWidth - gap * (kpis.length - 1)) / kpis.length;
  const tileH = 38;
  ensureSpace(tileH + 14);
  kpis.forEach((k, idx) => {
    const tx = margin + idx * (tileW + gap);
    doc.setFillColor(...brand.softTint);
    doc.setDrawColor(...brand.line);
    doc.roundedRect(tx, y, tileW, tileH, 5, 5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(idx === kpis.length - 1 ? 8.5 : 10.5);
    doc.setTextColor(...brand.plum);
    doc.text(cleanText(k.value), tx + tileW / 2, y + 17, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(100, 100, 120);
    doc.text(k.label.toUpperCase(), tx + tileW / 2, y + 30, { align: 'center' });
  });
  y += tileH + 16;

  // Layout Helpers
  const sectionHeading = (num: number, title: string, countText?: string) => {
    ensureSpace(34);
    doc.setFillColor(...brand.softTint);
    doc.roundedRect(margin, y, contentWidth, 20, 4, 4, 'F');
    doc.setFillColor(...brand.plum);
    doc.rect(margin, y, 4, 20, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.8);
    doc.setTextColor(...brand.ink);
    doc.text(`${num}. ${cleanText(title)}`, margin + 11, y + 13.5);
    if (countText) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...brand.iris);
      doc.text(cleanText(countText), pageWidth - margin - 8, y + 13.5, { align: 'right' });
    }
    y += 26;
  };

  const emptyBox = (msg: string) => {
    ensureSpace(24);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.2);
    doc.setTextColor(135, 130, 150);
    doc.text(cleanText(msg), margin + 10, y + 8);
    y += 20;
  };

  const drawTable = (cols: TableCol[], rows: string[][]) => {
    const drawHeader = () => {
      ensureSpace(26);
      doc.setFillColor(...brand.plum);
      doc.rect(margin, y, contentWidth, 18, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.6);
      doc.setTextColor(255, 255, 255);
      let cx = margin;
      for (const col of cols) {
        const tx = col.align === 'right' ? cx + col.width - 5 : col.align === 'center' ? cx + col.width / 2 : cx + 5;
        doc.text(cleanText(col.label).toUpperCase(), tx, y + 12, { align: col.align || 'left' });
        cx += col.width;
      }
      y += 18;
    };

    drawHeader();
    rows.forEach((row, rIdx) => {
      const wrappedCells = cols.map((col, cIdx) =>
        doc.splitTextToSize(cleanText(row[cIdx] ?? '-'), Math.max(20, col.width - 10)),
      );
      const maxLines = Math.max(1, ...wrappedCells.map((l) => l.length));
      const rowH = maxLines * 10.5 + 8;

      if (y + rowH > bottomLimit) {
        addFreshPage();
        drawHeader();
      }

      if (rIdx % 2 === 1) {
        doc.setFillColor(...brand.softTint);
      } else {
        doc.setFillColor(255, 255, 255);
      }
      doc.setDrawColor(...brand.line);
      doc.setLineWidth(0.5);
      doc.rect(margin, y, contentWidth, rowH, 'FD');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(40, 36, 56);
      let cx = margin;
      cols.forEach((col, cIdx) => {
        const lines = wrappedCells[cIdx];
        const tx = col.align === 'right' ? cx + col.width - 5 : col.align === 'center' ? cx + col.width / 2 : cx + 5;
        doc.text(lines, tx, y + 11.5, { align: col.align || 'left' });
        cx += col.width;
      });
      y += rowH;
    });
    y += 12;
  };

  // ── 1. Clinical Visits & Appointments ──
  const appts = [...db.appointments.filter((a) => a.petId === pet.id)].sort((a, b) =>
    (b.date || '').localeCompare(a.date || ''),
  );
  const medRecs = [...db.medRecords.filter((m) => m.petId === pet.id)].sort((a, b) =>
    (b.date || '').localeCompare(a.date || ''),
  );
  sectionHeading(1, 'Clinical Visits & Appointments', `${appts.length + medRecs.length} Records`);
  if (appts.length === 0 && medRecs.length === 0) {
    emptyBox('No clinical visits or appointments recorded.');
  } else {
    const visitRows: string[][] = [];
    for (const a of appts) {
      visitRows.push([
        `${a.date || '-'}\n${a.time || ''}`.trim(),
        `${a.service || 'Consultation'}`,
        a.vet || '-',
        [a.reason, a.notes].filter(Boolean).join(' - ') || '-',
        a.status || '-',
      ]);
    }
    for (const m of medRecs) {
      const v = m.vitalSigns;
      const vStr = v
        ? [
            v.weightKg ? `Wt ${v.weightKg}kg` : '',
            v.temperatureC ? `T ${v.temperatureC} C` : '',
            v.heartRate ? `HR ${v.heartRate}` : '',
          ]
            .filter(Boolean)
            .join(', ')
        : '';
      visitRows.push([
        m.date || '-',
        `${m.type}: ${m.title || 'EMR'}`,
        m.vet || '-',
        [m.chiefComplaint, m.diagnosis, m.treatmentPlan || m.treatment, vStr].filter(Boolean).join(' | ') || '-',
        'Recorded',
      ]);
    }
    drawTable(
      [
        { label: 'Date', width: 72 },
        { label: 'Visit / Service', width: 112 },
        { label: 'Doctor', width: 92 },
        { label: 'Clinical Notes / Reason', width: 179 },
        { label: 'Status', width: 68, align: 'center' },
      ],
      visitRows,
    );
  }

  // ── 2. Prescriptions & Medicines Prescribed ──
  const rxs = [...db.prescriptions.filter((r) => r.petId === pet.id)].sort((a, b) =>
    (b.date || '').localeCompare(a.date || ''),
  );
  sectionHeading(2, 'Prescriptions & Medicines Prescribed', `${rxs.length} Rx / ${stats.medicines} Meds`);
  if (rxs.length === 0) {
    emptyBox('No prescriptions recorded.');
  } else {
    for (const rx of rxs) {
      ensureSpace(64);
      // Rx Header Bar
      doc.setFillColor(...brand.softTint);
      doc.setDrawColor(...brand.line);
      doc.roundedRect(margin, y, contentWidth, 22, 4, 4, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...brand.plum);
      doc.text(
        cleanText(`${rx.prescriptionNumber || 'RX'}  |  ${rx.date || '-'}  |  Doctor: ${rx.vet || '-'}`),
        margin + 8,
        y + 14,
      );
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(16, 125, 85);
      doc.text(
        cleanText(`${rx.status}${rx.dispensed ? ' (Dispensed)' : ''}`),
        pageWidth - margin - 8,
        y + 14,
        { align: 'right' },
      );
      y += 26;

      const rxMeta: string[] = [];
      if (rx.chiefComplaint) rxMeta.push(`Complaint: ${rx.chiefComplaint}`);
      if (rx.diagnosis) rxMeta.push(`Diagnosis: ${rx.diagnosis}`);
      if (rx.vitals) {
        const rv = rx.vitals;
        const rvParts = [
          rv.bpSys && rv.bpDia ? `BP ${rv.bpSys}/${rv.bpDia}` : '',
          rv.pulse ? `Pulse ${rv.pulse} bpm` : '',
          rv.tempC ? `Temp ${rv.tempC} C` : '',
          rv.spo2 ? `SpO2 ${rv.spo2}%` : '',
          rv.weightKg ? `Wt ${rv.weightKg} kg` : '',
        ].filter(Boolean);
        if (rvParts.length) rxMeta.push(`Vitals: ${rvParts.join(' | ')}`);
      }
      if (rxMeta.length) {
        const wrapped = doc.splitTextToSize(cleanText(rxMeta.join('   |   ')), contentWidth - 12);
        ensureSpace(wrapped.length * 10.5 + 6);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(60, 56, 76);
        doc.text(wrapped, margin + 6, y + 6);
        y += wrapped.length * 10.5 + 6;
      }

      if ((rx.items || []).length > 0) {
        drawTable(
          [
            { label: 'Medicine', width: 150 },
            { label: 'Dosage & Route', width: 105 },
            { label: 'Frequency', width: 85 },
            { label: 'Duration', width: 65 },
            { label: 'Instructions', width: 118.28 },
          ],
          rx.items.map((it) => [
            it.medicineName || '-',
            `${it.dosage || '-'}${it.route ? ` (${it.route})` : ''}`,
            it.frequency || '-',
            it.duration || '-',
            [it.foodRestriction !== 'None' ? it.foodRestriction : '', it.instructions].filter(Boolean).join(' - ') || '-',
          ]),
        );
      } else {
        y += 4;
      }
    }
  }

  // ── 3. Vaccinations & Immunizations ──
  const vacs = [...db.vaccinations.filter((v) => v.petId === pet.id)].sort((a, b) =>
    (b.dateGiven || b.nextDueDate || '').localeCompare(a.dateGiven || a.nextDueDate || ''),
  );
  sectionHeading(3, 'Vaccinations & Immunizations', `${vacs.length} Records`);
  if (vacs.length === 0) {
    emptyBox('No vaccination records found.');
  } else {
    drawTable(
      [
        { label: 'Vaccine', width: 145 },
        { label: 'Dose', width: 52, align: 'center' },
        { label: 'Given', width: 70 },
        { label: 'Next Due', width: 70 },
        { label: 'Batch / Vet', width: 118 },
        { label: 'Status', width: 68.28, align: 'center' },
      ],
      vacs.map((v) => [
        `${v.vaccineName || 'Vaccine'} (${v.scheduleType})`,
        `${v.doseNumber}/${v.totalDoses}`,
        v.dateGiven || '-',
        v.nextDueDate || '-',
        [v.batchNumber ? `#${v.batchNumber}` : '', v.vet].filter(Boolean).join(' | ') || '-',
        v.status || '-',
      ]),
    );
  }

  // ── 4. Laboratory Tests & Diagnostic Reports ──
  const labs = [...db.labTests.filter((l) => l.petId === pet.id)].sort((a, b) =>
    (b.dateOrdered || '').localeCompare(a.dateOrdered || ''),
  );
  const reps = [...db.reports.filter((r) => r.petId === pet.id)].sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || ''),
  );
  sectionHeading(4, 'Laboratory Tests & Diagnostic Reports', `${labs.length + reps.length} Records`);
  if (labs.length === 0 && reps.length === 0) {
    emptyBox('No laboratory tests or diagnostic reports recorded.');
  } else {
    for (const l of labs) {
      ensureSpace(44);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(26, 13, 46);
      doc.text(
        cleanText(`${l.testNumber || 'LAB'} - ${l.testName} (${l.testCategory}) | Ordered: ${l.dateOrdered || '-'} | Status: ${l.status}`),
        margin + 6,
        y + 8,
      );
      y += 14;
      if ((l.results || []).length > 0) {
        drawTable(
          [
            { label: 'Parameter', width: 155 },
            { label: 'Result', width: 90, align: 'right' },
            { label: 'Unit', width: 75 },
            { label: 'Ref. Range', width: 125 },
            { label: 'Flag', width: 78.28, align: 'center' },
          ],
          l.results.map((r) => [r.name, r.value, r.unit || '-', r.refRange || '-', r.flag || 'Normal']),
        );
      }
      if (l.impression || l.interpretation) {
        const impLines = doc.splitTextToSize(cleanText(`Interpretation: ${l.impression || l.interpretation}`), contentWidth - 16);
        ensureSpace(impLines.length * 10.5 + 8);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(70, 66, 85);
        doc.text(impLines, margin + 8, y + 4);
        y += impLines.length * 10.5 + 10;
      }
    }
    for (const r of reps) {
      ensureSpace(44);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(26, 13, 46);
      doc.text(
        cleanText(`OCR Report: ${r.otherTestType || r.title || r.reportType} | Date: ${r.patientDetails?.date || r.createdAt?.slice(0, 10) || '-'}`),
        margin + 6,
        y + 8,
      );
      y += 14;
      const populated = (r.analytes || []).filter((a) => a.result);
      if (populated.length > 0) {
        drawTable(
          [
            { label: 'Analyte', width: 170 },
            { label: 'Result', width: 85, align: 'right' },
            { label: 'Unit', width: 75 },
            { label: 'Ref. Range', width: 115 },
            { label: 'Remarks', width: 78.28, align: 'center' },
          ],
          populated.slice(0, 15).map((a) => [a.name, a.result, a.unit || '-', a.referenceRange || '-', a.remarks || 'Normal']),
        );
      }
    }
  }

  // ── 5. Surgeries & OT Procedures ──
  const surgs = [...db.surgeries.filter((s) => s.petId === pet.id)].sort((a, b) =>
    (b.date || '').localeCompare(a.date || ''),
  );
  sectionHeading(5, 'Surgeries & OT Procedures', `${surgs.length} Records`);
  if (surgs.length === 0) {
    emptyBox('No surgical procedures recorded.');
  } else {
    drawTable(
      [
        { label: 'Date / No.', width: 82 },
        { label: 'Procedure', width: 135 },
        { label: 'Diagnosis & Discharge', width: 178 },
        { label: 'Outcome', width: 68, align: 'center' },
        { label: 'Status', width: 60.28, align: 'center' },
      ],
      surgs.map((s) => [
        `${s.date || '-'}\n${s.surgeryNumber || ''}`.trim(),
        `${s.procedureName} (${s.category})`,
        [s.preOpDiagnosis ? `Dx: ${s.preOpDiagnosis}` : '', s.dischargeSummary].filter(Boolean).join(' - ') || '-',
        s.outcome || '-',
        s.status || '-',
      ]),
    );
  }

  // ── 6. Grooming & Boarding History (Veterinary) ──
  let nextSec = 6;
  if (!isHuman) {
    const grooms = [...db.grooming.filter((g) => g.petId === pet.id)].sort((a, b) =>
      (b.date || '').localeCompare(a.date || ''),
    );
    const boards = [...db.boarding.filter((b) => b.petId === pet.id)].sort((a, b) =>
      (b.checkIn || '').localeCompare(a.checkIn || ''),
    );
    sectionHeading(nextSec++, 'Grooming & Boarding History', `${grooms.length + boards.length} Records`);
    if (grooms.length === 0 && boards.length === 0) {
      emptyBox('No grooming or boarding stays recorded.');
    } else {
      const gbRows: string[][] = [];
      for (const g of grooms) {
        const svc = (g.services || []).map((x) => x.name).join(', ') || g.packageName || 'Grooming Session';
        gbRows.push([
          g.date || '-',
          'Grooming',
          svc,
          [g.groomer ? `Groomer: ${g.groomer}` : '', g.groomingNotes || g.notes].filter(Boolean).join(' - ') || '-',
          g.status || '-',
        ]);
      }
      for (const b of boards) {
        gbRows.push([
          `${b.checkIn || '-'} to ${b.actualCheckOut || b.checkOut || '-'}`,
          'Boarding',
          `${b.room || 'Suite'}${b.cage ? ` (${b.cage})` : ''}`,
          b.dischargeNotes || b.feedingNotes || '-',
          b.status || '-',
        ]);
      }
      drawTable(
        [
          { label: 'Date / Stay', width: 105 },
          { label: 'Type', width: 62 },
          { label: 'Services / Suite', width: 140 },
          { label: 'Notes', width: 152 },
          { label: 'Status', width: 64.28, align: 'center' },
        ],
        gbRows,
      );
    }
  }

  // ── 7. Certificates & Billing Ledger ──
  const certs = db.certificates.filter((c) => c.petId === pet.id);
  const invs = [...db.invoices.filter((i) => i.petId === pet.id)].sort((a, b) =>
    (b.date || '').localeCompare(a.date || ''),
  );
  sectionHeading(nextSec, 'Certificates & Billing Summary', `${certs.length} Certs / ${invs.length} Docs`);
  if (certs.length === 0 && invs.length === 0) {
    emptyBox('No certificates or billing documents recorded.');
  } else {
    if (certs.length > 0) {
      drawTable(
        [
          { label: 'Certificate No.', width: 120 },
          { label: 'Certificate Type', width: 165 },
          { label: 'Issued Date', width: 95 },
          { label: 'Details', width: 143.28 },
        ],
        certs.map((c) => [
          c.certificateNo || '-',
          c.certificateType || '-',
          c.certificateDate || '-',
          c.chipNumber ? `Chip: ${c.chipNumber}` : c.customDetails || 'Issued',
        ]),
      );
    }
    if (invs.length > 0) {
      drawTable(
        [
          { label: 'Doc #', width: 98 },
          { label: 'Type', width: 68 },
          { label: 'Date', width: 72 },
          { label: 'Total', width: 80, align: 'right' },
          { label: 'Paid', width: 75, align: 'right' },
          { label: 'Balance', width: 70, align: 'right' },
          { label: 'Status', width: 60.28, align: 'center' },
        ],
        invs.map((inv) => [
          inv.number || '-',
          inv.docType || 'Invoice',
          inv.date || '-',
          pdfMoney(Number(inv.total) || 0, curr),
          pdfMoney(Number(inv.amountPaid) || 0, curr),
          pdfMoney(Number(inv.balance) || 0, curr),
          inv.status || '-',
        ]),
      );
    }
  }

  // Page Footers
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...brand.line);
    doc.setLineWidth(0.75);
    doc.line(margin, pageHeight - 34, pageWidth - margin, pageHeight - 34);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(125, 120, 140);
    doc.text(cleanText(`Document created on crelosia.com  |  ${clinicName}  |  Confidential Medical Record (${pet.name})`), margin, pageHeight - 20);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 20, { align: 'right' });
  }

  return doc;
}

/** Generate and trigger browser download of a pet/patient's full medical file PDF. */
export function downloadPatientHistoryPdf(params: {
  pet: Pet;
  owner?: Owner;
  db: DB;
  hospital: HospitalProfile | null;
  settings: ClinicSettings;
}) {
  const doc = buildPatientFullHistoryPdf(params);
  const safeName = (params.pet.name || 'patient').replace(/[^a-z0-9_-]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
  doc.save(`${safeName || 'patient'}-full-history.pdf`);
}
