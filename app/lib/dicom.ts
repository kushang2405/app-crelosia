import dicomParser from 'dicom-parser';
import type { DicomMeta } from './api';

export type DicomWindowPreset = 'default' | 'bone' | 'lung' | 'soft';

export type ParsedDicomResult = {
  dataUrl: string;
  meta: DicomMeta;
};

function formatDicomDate(raw?: string): string {
  const s = String(raw || '').trim();
  if (/^\d{8}$/.test(s)) {
    return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
  }
  return s;
}

function parseFirstNumber(str?: string): number | undefined {
  if (!str) return undefined;
  const first = str.split('\\')[0]?.trim();
  const n = Number(first);
  return Number.isFinite(n) ? n : undefined;
}

function resizeCanvasToDataUrl(source: HTMLCanvasElement, maxPx = 1600): string {
  const scale = Math.min(1, maxPx / Math.max(source.width || 1, source.height || 1));
  if (scale >= 1) {
    return source.toDataURL('image/jpeg', 0.9);
  }
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(source.width * scale));
  out.height = Math.max(1, Math.round(source.height * scale));
  const ctx = out.getContext('2d');
  if (!ctx) return source.toDataURL('image/jpeg', 0.9);
  ctx.drawImage(source, 0, 0, out.width, out.height);
  return out.toDataURL('image/jpeg', 0.9);
}

async function decodeEncapsulatedImage(bytes: Uint8Array, maxPx = 1600): Promise<string | null> {
  // Detect JPEG (FF D8) or PNG (89 50 4E 47) payload inside encapsulated DICOM pixel fragments
  let mime = '';
  if (bytes.length > 2 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    mime = 'image/jpeg';
  } else if (bytes.length > 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    mime = 'image/png';
  }
  if (!mime) return null;

  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: mime });
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new window.Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode encapsulated DICOM frame'));
      el.src = objectUrl;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.width || 1;
    canvas.height = img.height || 1;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    return resizeCanvasToDataUrl(canvas, maxPx);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function isDicomFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return (
    name.endsWith('.dcm') ||
    name.endsWith('.dicom') ||
    file.type === 'application/dicom' ||
    file.type === 'application/dicom+json'
  );
}

export async function parseDicomFile(
  file: File,
  preset: DicomWindowPreset = 'default',
  maxPx = 1600,
): Promise<ParsedDicomResult> {
  const buffer = await file.arrayBuffer();
  const byteArray = new Uint8Array(buffer);
  const dataSet = dicomParser.parseDicom(byteArray);

  const rows = dataSet.uint16('x00280010') || 0;
  const columns = dataSet.uint16('x00280011') || 0;
  const bitsAllocated = dataSet.uint16('x00280100') || 8;
  const pixelRep = dataSet.uint16('x00280103') || 0; // 0 unsigned, 1 signed
  const samplesPerPixel = dataSet.uint16('x00280002') || 1;
  const photometric = String(dataSet.string('x00280004') || 'MONOCHROME2').trim().toUpperCase();
  const rescaleIntercept = parseFirstNumber(dataSet.string('x00281052')) ?? 0;
  const rescaleSlope = parseFirstNumber(dataSet.string('x00281053')) ?? 1;
  const headerWc = parseFirstNumber(dataSet.string('x00281050'));
  const headerWw = parseFirstNumber(dataSet.string('x00281051'));

  const meta: DicomMeta = {
    patientName: String(dataSet.string('x00100010') || '').replace(/\^+/g, ' ').trim(),
    studyDate: formatDicomDate(dataSet.string('x00080020')),
    modality: String(dataSet.string('x00080060') || '').trim(),
    bodyPart: String(dataSet.string('x00180015') || '').trim(),
    viewPosition: String(dataSet.string('x00185101') || '').trim(),
    kvp: String(dataSet.string('x00180060') || '').trim(),
    exposureMas: String(dataSet.string('x00181152') || '').trim(),
    studyDescription: String(dataSet.string('x00081030') || '').trim(),
    rows,
    columns,
    windowCenter: headerWc,
    windowWidth: headerWw,
  };

  const pixelElement = dataSet.elements.x7fe00010;
  if (!pixelElement) {
    throw new Error('This DICOM file does not contain image pixel data.');
  }

  if (pixelElement.encapsulatedPixelData) {
    try {
      const frameBytes =
        pixelElement.fragments && pixelElement.fragments.length > 0
          ? dicomParser.readEncapsulatedImageFrame(dataSet, pixelElement, 0)
          : dicomParser.readEncapsulatedPixelDataFromFragments(dataSet, pixelElement, 0);
      const encodedUrl = await decodeEncapsulatedImage(frameBytes, maxPx);
      if (encodedUrl) {
        return { dataUrl: encodedUrl, meta };
      }
    } catch {
      // fall through to descriptive error
    }
    throw new Error('Compressed DICOM transfer syntax (e.g. JPEG 2000/RLE) is not directly supported in-browser. Export uncompressed DICOM or PNG/JPEG from the modality.');
  }

  if (!rows || !columns) {
    throw new Error('Missing image dimensions (Rows / Columns) in DICOM header.');
  }

  const totalPixels = rows * columns;
  const rawOffset = pixelElement.dataOffset;
  const rawLen = pixelElement.length;
  const canvas = document.createElement('canvas');
  canvas.width = columns;
  canvas.height = rows;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  const imgData = ctx.createImageData(columns, rows);
  const rgba = imgData.data;

  if (samplesPerPixel >= 3 && bitsAllocated === 8) {
    const src = byteArray.subarray(rawOffset, rawOffset + totalPixels * samplesPerPixel);
    for (let i = 0; i < totalPixels; i++) {
      const si = i * samplesPerPixel;
      const di = i * 4;
      rgba[di] = src[si] ?? 0;
      rgba[di + 1] = src[si + 1] ?? 0;
      rgba[di + 2] = src[si + 2] ?? 0;
      rgba[di + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
    return { dataUrl: resizeCanvasToDataUrl(canvas, maxPx), meta };
  }

  // Extract grayscale intensity values
  const values = new Float32Array(totalPixels);
  const view = new DataView(byteArray.buffer, byteArray.byteOffset + rawOffset, Math.min(rawLen, byteArray.byteLength - rawOffset));
  let minVal = Infinity;
  let maxVal = -Infinity;

  if (bitsAllocated === 16) {
    const maxCount = Math.min(totalPixels, Math.floor(view.byteLength / 2));
    for (let i = 0; i < maxCount; i++) {
      const raw = pixelRep === 1 ? view.getInt16(i * 2, true) : view.getUint16(i * 2, true);
      const val = raw * rescaleSlope + rescaleIntercept;
      values[i] = val;
      if (val < minVal) minVal = val;
      if (val > maxVal) maxVal = val;
    }
  } else {
    const maxCount = Math.min(totalPixels, view.byteLength);
    for (let i = 0; i < maxCount; i++) {
      const raw = pixelRep === 1 ? view.getInt8(i) : view.getUint8(i);
      const val = raw * rescaleSlope + rescaleIntercept;
      values[i] = val;
      if (val < minVal) minVal = val;
      if (val > maxVal) maxVal = val;
    }
  }

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal) || minVal === maxVal) {
    minVal = 0;
    maxVal = 255;
  }

  const fullRange = maxVal - minVal;
  let wc = headerWc ?? (minVal + fullRange * 0.5);
  let ww = headerWw && headerWw > 0 ? headerWw : fullRange;

  if (preset === 'bone') {
    wc = minVal + fullRange * 0.58;
    ww = Math.max(1, fullRange * 0.48);
  } else if (preset === 'lung') {
    wc = minVal + fullRange * 0.34;
    ww = Math.max(1, fullRange * 0.62);
  } else if (preset === 'soft') {
    wc = minVal + fullRange * 0.46;
    ww = Math.max(1, fullRange * 0.36);
  }

  const low = wc - ww / 2;
  const invFlag = photometric === 'MONOCHROME1';

  for (let i = 0; i < totalPixels; i++) {
    let norm = ((values[i] - low) / ww) * 255;
    if (norm < 0) norm = 0;
    if (norm > 255) norm = 255;
    const gray = invFlag ? 255 - Math.round(norm) : Math.round(norm);
    const di = i * 4;
    rgba[di] = gray;
    rgba[di + 1] = gray;
    rgba[di + 2] = gray;
    rgba[di + 3] = 255;
  }

  ctx.putImageData(imgData, 0, 0);
  return {
    dataUrl: resizeCanvasToDataUrl(canvas, maxPx),
    meta: { ...meta, windowCenter: Math.round(wc), windowWidth: Math.round(ww) },
  };
}
