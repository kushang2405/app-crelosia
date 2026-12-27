import { jsPDF } from 'jspdf';
import type { Owner, Pet, XrayStudy } from './api';
import type { HospitalProfile } from './hospital';
import type { ClinicSettings } from './settings';
import { drawPdfBrandFooter, drawPdfClinicLogo, resolvePdfBrand } from './pdf-brand';

function detectImageFmt(url: string): 'PNG' | 'JPEG' | 'WEBP' {
  const head = url.slice(0, 40).toLowerCase();
  if (head.includes('image/png')) return 'PNG';
  if (head.includes('image/webp')) return 'WEBP';
  return 'JPEG';
}

function formatDoctor(name?: string, isHuman = false): string {
  const d = (name || '').trim();
  if (!d) return isHuman ? 'Attending Radiologist' : 'Attending Veterinarian';
  if (isHuman && !/^dr\.?\s+/i.test(d)) return d;
  if (/^dr\.?\s+/i.test(d)) return d;
  return `Dr. ${d}`;
}

export type XrayPdfOutput = {
  doc: jsPDF;
  blob: Blob;
  dataUrl: string;
  filename: string;
};

export function buildXrayReportPdf({
  study,
  pet,
  owner,
  hospital,
  settings,
  includeImages = true,
}: {
  study: XrayStudy;
  pet?: Pet | null;
  owner?: Owner | null;
  hospital?: HospitalProfile | null;
  settings: ClinicSettings;
  includeImages?: boolean;
}): XrayPdfOutput {
  const isHuman = Boolean(hospital?.clinicType === 'human' || pet?.species === 'Human');
  const brand = resolvePdfBrand(hospital, settings);
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  const left = 36;
  const right = pw - 36;
  const contentW = right - left;

  const ensureSpace = (needed: number, yPos: number): number => {
    if (yPos + needed <= ph - 48) return yPos;
    doc.addPage();
    return 40;
  };

  let y = 32;
  drawPdfClinicLogo(doc, brand, left, y, 50);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...brand.plum);
  doc.text(brand.clinicName, left + 62, y + 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(85, 85, 100);
  if (brand.clinicAddress) {
    const addrLines = doc.splitTextToSize(brand.clinicAddress, contentW - 180).slice(0, 2);
    doc.text(addrLines, left + 62, y + 30);
  }
  const contact = [brand.clinicPhone ? `Ph: ${brand.clinicPhone}` : '', brand.clinicEmail].filter(Boolean).join('  |  ');
  if (contact) {
    doc.text(contact, left + 62, y + 50);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...brand.plum);
  doc.text('RADIOLOGY / X-RAY REPORT', right, y + 16, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(80, 80, 95);
  doc.text(`Study #: ${study.studyNumber || 'XRY'}`, right, y + 30, { align: 'right' });
  doc.text(`Date: ${study.studyDate || new Date().toISOString().slice(0, 10)}`, right, y + 43, { align: 'right' });

  y += 64;
  doc.setDrawColor(...brand.line);
  doc.setLineWidth(1);
  doc.line(left, y, right, y);
  y += 14;

  // Patient & Owner box
  doc.setFillColor(...brand.softTint);
  doc.setDrawColor(...brand.line);
  doc.roundedRect(left, y, contentW, 56, 6, 6, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...brand.plum);
  const patientLabel = isHuman ? 'Patient' : 'Pet / Patient';
  const ownerLabel = isHuman ? 'Guardian / Contact' : 'Pet Parent';
  doc.text(`${patientLabel}: ${pet?.name || 'Patient'}`, left + 12, y + 18);
  doc.text(`${ownerLabel}: ${owner?.name || '—'}`, left + 250, y + 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...brand.ink);
  const petMeta = isHuman
    ? [pet?.gender, pet?.birthDate ? `DOB: ${pet.birthDate}` : '', pet?.bloodGroup ? `Blood: ${pet.bloodGroup}` : '']
        .filter(Boolean)
        .join('  •  ') || '—'
    : [pet?.species, pet?.breed, pet?.gender].filter(Boolean).join('  •  ') || '—';
  doc.text(petMeta, left + 12, y + 33);
  doc.text(`Phone: ${owner?.phone || '—'}`, left + 250, y + 33);
  doc.text(`Ordered By: ${study.orderedBy || '—'}   |   Status: ${study.status}`, left + 12, y + 47);
  doc.text(`Priority: ${study.priority || 'Routine'}`, left + 250, y + 47);

  y += 68;

  // Acquisition / Technical Strip
  doc.setFillColor(...brand.plum);
  doc.roundedRect(left, y, contentW, 24, 5, 5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  const exposure = [study.kvp ? `${study.kvp} kVp` : '', study.mas ? `${study.mas} mAs` : ''].filter(Boolean).join(' / ') || 'Std';
  const techBar = `Modality: ${study.studyType}   |   Region: ${study.bodyRegion || '—'}   |   Projection: ${study.projection || '—'}   |   Exposure: ${exposure}${study.contrastUsed ? `   |   Contrast: ${study.contrastAgent || 'Yes'}` : ''}`;
  doc.text(doc.splitTextToSize(techBar, contentW - 18)[0] || techBar, left + 10, y + 15);
  y += 36;

  // Clinical History
  if (study.clinicalHistory) {
    y = ensureSpace(45, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...brand.plum);
    doc.text('CLINICAL INDICATION / HISTORY', left, y);
    y += 12;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...brand.ink);
    const lines = doc.splitTextToSize(study.clinicalHistory, contentW);
    doc.text(lines, left, y);
    y += lines.length * 12 + 10;
  }

  // Embedded X-Ray Images Grid
  const renderableImages = includeImages
    ? (study.images || []).filter((im) => im.url && im.url.startsWith('data:image/'))
    : [];
  if (renderableImages.length > 0) {
    y = ensureSpace(190, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...brand.plum);
    doc.text(`RADIOGRAPHIC IMAGES (${renderableImages.length})`, left, y);
    y += 10;

    const cols = renderableImages.length === 1 ? 1 : 2;
    const gap = 12;
    const boxW = cols === 1 ? Math.min(340, contentW) : (contentW - gap) / 2;
    const boxH = cols === 1 ? 210 : 155;

    for (let i = 0; i < renderableImages.length; i += cols) {
      y = ensureSpace(boxH + 26, y);
      for (let c = 0; c < cols; c++) {
        const im = renderableImages[i + c];
        if (!im) continue;
        const bx = cols === 1 ? left + (contentW - boxW) / 2 : left + c * (boxW + gap);
        doc.setFillColor(18, 18, 22);
        doc.setDrawColor(...brand.line);
        doc.roundedRect(bx, y, boxW, boxH, 5, 5, 'FD');

        try {
          const props = doc.getImageProperties(im.url);
          const pad = 6;
          const availW = boxW - pad * 2;
          const availH = boxH - pad * 2;
          const ratio = Math.min(availW / (props.width || 1), availH / (props.height || 1));
          const drawW = (props.width || 1) * ratio;
          const drawH = (props.height || 1) * ratio;
          const dx = bx + (boxW - drawW) / 2;
          const dy = y + (boxH - drawH) / 2;
          doc.addImage(im.url, detectImageFmt(im.url), dx, dy, drawW, drawH, undefined, 'FAST');
        } catch {
          doc.setTextColor(220, 220, 220);
          doc.setFontSize(8);
          doc.text('Image preview unavailable', bx + boxW / 2, y + boxH / 2, { align: 'center' });
        }

        const caption = [im.name || `View ${i + c + 1}`, im.projection, im.description].filter(Boolean).join(' — ');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(90, 90, 105);
        doc.text(doc.splitTextToSize(caption, boxW)[0] || '', bx, y + boxH + 11);
      }
      y += boxH + 22;
    }
  }

  // Radiographic Findings
  y = ensureSpace(65, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...brand.plum);
  doc.text('RADIOGRAPHIC FINDINGS', left, y);
  y += 12;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...brand.ink);
  const findingLines = doc.splitTextToSize(study.findings || 'No acute osseous or soft-tissue abnormality documented.', contentW);
  for (const line of findingLines) {
    y = ensureSpace(16, y);
    doc.text(line, left, y);
    y += 12;
  }
  y += 8;

  // Radiologist Impression
  y = ensureSpace(55, y);
  doc.setFillColor(...brand.softTint);
  doc.setDrawColor(...brand.line);
  const impLines = doc.splitTextToSize(study.impression || 'Correlate imaging findings clinically.', contentW - 20);
  const impH = Math.max(40, impLines.length * 12 + 24);
  y = ensureSpace(impH + 10, y);
  doc.roundedRect(left, y, contentW, impH, 6, 6, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...brand.plum);
  doc.text('IMPRESSION / CONCLUSION', left + 10, y + 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...brand.ink);
  doc.text(impLines, left + 10, y + 29);
  y += impH + 12;

  // Recommendations
  if (study.recommendations) {
    y = ensureSpace(45, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...brand.plum);
    doc.text('RECOMMENDATIONS', left, y);
    y += 12;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(...brand.ink);
    const recLines = doc.splitTextToSize(study.recommendations, contentW);
    doc.text(recLines, left, y);
    y += recLines.length * 12 + 10;
  }

  // Signature block
  y = ensureSpace(55, y);
  y += 10;
  doc.setDrawColor(...brand.line);
  doc.line(right - 200, y + 22, right, y + 22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...brand.ink);
  doc.text(formatDoctor(study.radiologist || study.orderedBy, isHuman), right, y + 34, { align: 'right' });
  const qual = (study.radiologistQualification || hospital?.doctorQualification || '').trim();
  if (qual) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(95, 95, 110);
    doc.text(qual, right, y + 45, { align: 'right' });
  }

  drawPdfBrandFooter(doc, left);

  const blob = doc.output('blob');
  const dataUrl = doc.output('datauristring');
  const cleanPet = (pet?.name || 'patient').replace(/[^a-z0-9_-]+/gi, '-').toLowerCase();
  const cleanNum = (study.studyNumber || 'xray').replace(/[^a-z0-9_-]+/gi, '-').toLowerCase();
  return {
    doc,
    blob,
    dataUrl,
    filename: `${cleanPet}-${cleanNum}-radiology-report.pdf`,
  };
}
