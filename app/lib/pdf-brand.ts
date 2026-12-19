import { jsPDF } from 'jspdf';
import type { HospitalProfile } from './hospital';
import { defaultSettings, themeVarsFor, type ClinicSettings } from './settings';

export type RgbTuple = [number, number, number];

export interface PdfBrandPalette {
  plum: RgbTuple;
  grape: RgbTuple;
  iris: RgbTuple;
  lilac: RgbTuple;
  line: RgbTuple;
  ink: RgbTuple;
  coral: RgbTuple;
  softTint: RgbTuple;
  isDefaultTheme: boolean;
  hasCustomLogo: boolean;
  clinicName: string;
  clinicAddress: string;
  clinicPhone: string;
  clinicEmail: string;
  logo: string;
}

function parseRgbString(value: string | undefined, fallback: RgbTuple): RgbTuple {
  if (!value) return fallback;
  const parts = value.trim().split(/\s+/).map((n) => Number(n));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return fallback;
  return [
    Math.max(0, Math.min(255, Math.round(parts[0]))),
    Math.max(0, Math.min(255, Math.round(parts[1]))),
    Math.max(0, Math.min(255, Math.round(parts[2]))),
  ];
}

function mixWithWhite(rgb: RgbTuple, ratio: number): RgbTuple {
  return [
    Math.round(255 - (255 - rgb[0]) * ratio),
    Math.round(255 - (255 - rgb[1]) * ratio),
    Math.round(255 - (255 - rgb[2]) * ratio),
  ];
}

export function resolvePdfBrand(
  hospital: HospitalProfile | null | undefined,
  settings: ClinicSettings
): PdfBrandPalette {
  const customPrimary = hospital?.primaryColor?.trim() || settings.primaryColor?.trim() || '';
  const customTheme = hospital?.theme?.trim() || settings.theme?.trim() || '';

  const primaryColor = customPrimary || defaultSettings.primaryColor;
  // Keep PDFs crisp and ink-friendly on white paper: map 'dark' to 'light' while honoring custom primaryColor
  const printableTheme = !customTheme || customTheme === 'dark' ? 'light' : customTheme;
  const vars = themeVarsFor(primaryColor, printableTheme);

  const plum = parseRgbString(vars['--c-plum'], [76, 29, 149]);
  const grape = parseRgbString(vars['--c-grape'], [91, 33, 182]);
  const iris = parseRgbString(vars['--c-iris'], [124, 58, 237]);
  const lilac = parseRgbString(vars['--c-lilac'], [237, 233, 254]);
  const line = parseRgbString(vars['--c-line'], [221, 214, 254]);
  const ink = parseRgbString(vars['--c-ink'], [30, 27, 46]);

  const logo = (hospital?.logoDataUrl || settings.clinicLogo || '').trim();
  const isDefaultTheme =
    primaryColor.toUpperCase() === defaultSettings.primaryColor.toUpperCase() &&
    (printableTheme === 'light' || printableTheme === 'plum');

  return {
    plum,
    grape,
    iris,
    lilac,
    line,
    ink,
    coral: [241, 127, 101],
    softTint: mixWithWhite(plum, 0.06),
    isDefaultTheme,
    hasCustomLogo: Boolean(logo),
    clinicName: hospital?.name || settings.clinicName || 'Crelosia Vet',
    clinicAddress: hospital?.address || settings.address || '',
    clinicPhone: hospital?.phone || settings.phone || '',
    clinicEmail: hospital?.email || settings.email || '',
    logo,
  };
}

function detectImageFormat(dataUrl: string): 'PNG' | 'JPEG' | 'WEBP' {
  const lower = dataUrl.slice(0, 40).toLowerCase();
  if (lower.includes('image/jpeg') || lower.includes('image/jpg')) return 'JPEG';
  if (lower.includes('image/webp')) return 'WEBP';
  return 'PNG';
}

export function drawCrelosiaLogoMark(
  doc: jsPDF,
  x: number,
  y: number,
  size: number,
  colors?: { plum?: RgbTuple; iris?: RgbTuple; coral?: RgbTuple }
): void {
  const plum: RgbTuple = colors?.plum || [76, 29, 149];
  const iris: RgbTuple = colors?.iris || [124, 58, 237];
  const coral: RgbTuple = colors?.coral || [241, 127, 101];

  const s = size / 100;
  const r = size * 0.24;

  // Outer squircle badge filled with active brand primary (`plum`)
  doc.setFillColor(...plum);
  doc.roundedRect(x, y, size, size, r, r, 'F');

  // Top-right soft accent glow
  doc.setFillColor(...iris);
  doc.circle(x + 76 * s, y + 24 * s, 14 * s, 'F');
  doc.setFillColor(...plum);
  doc.roundedRect(x + 62 * s, y + 10 * s, 28 * s, 28 * s, r, r, 'F');

  // White hex shield C-loop strokes
  doc.setDrawColor(255, 255, 255);
  doc.setLineCap('round');
  doc.setLineJoin('round');
  doc.setLineWidth(7.5 * s);

  const hexPts: Array<[number, number]> = [
    [68, 30],
    [50, 19],
    [22, 35],
    [22, 65],
    [50, 81],
    [68, 70],
  ];
  for (let i = 0; i < hexPts.length - 1; i++) {
    const [x1, y1] = hexPts[i];
    const [x2, y2] = hexPts[i + 1];
    doc.line(x + x1 * s, y + y1 * s, x + x2 * s, y + y2 * s);
  }

  // Coral heartbeat pulse trace inside the shield
  doc.setDrawColor(...coral);
  doc.setLineWidth(5 * s);
  const pulsePts: Array<[number, number]> = [
    [27, 52],
    [39, 52],
    [45, 41],
    [52, 61],
    [59, 46],
    [64, 52],
    [76, 52],
  ];
  for (let i = 0; i < pulsePts.length - 1; i++) {
    const [x1, y1] = pulsePts[i];
    const [x2, y2] = pulsePts[i + 1];
    doc.line(x + x1 * s, y + y1 * s, x + x2 * s, y + y2 * s);
  }

  // Coral endpoint dot
  doc.setFillColor(...coral);
  doc.circle(x + 78 * s, y + 52 * s, 3.6 * s, 'F');
}

/**
 * Draws the clinic's custom uploaded logo, or falls back to the default
 * Crelosia Concept 3 (Hex Shield Pulse) vector badge in the resolved brand color.
 */
export function drawPdfClinicLogo(
  doc: jsPDF,
  brand: PdfBrandPalette,
  x: number,
  y: number,
  size: number
): void {
  if (brand.logo) {
    try {
      const fmt = detectImageFormat(brand.logo);
      doc.addImage(brand.logo, fmt, x, y, size, size, undefined, 'FAST');
      return;
    } catch {
      // Fallback cleanly to default Crelosia Concept 3 emblem if logo decode fails
    }
  }

  drawCrelosiaLogoMark(doc, x, y, size, {
    plum: brand.plum,
    iris: brand.iris,
    coral: brand.coral,
  });
}

export const CRELOSIA_BRAND_FOOTER_TEXT = 'Document created on crelosia.com';

/**
 * Draws the subtle brand URL attribution on the bottom-left of every page.
 */
export function drawPdfBrandFooter(doc: jsPDF, leftX = 38): void {
  const totalPages = doc.getNumberOfPages();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(115, 112, 130);
    doc.text(CRELOSIA_BRAND_FOOTER_TEXT, leftX, pageHeight - 16);
  }
}
