'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Upload, X, ZoomIn, ZoomOut, Contrast, SunMedium, RefreshCw,
  ChevronLeft, ChevronRight, Download, FileText, Maximize2, Image as ImageIcon,
  RotateCcw, RotateCw, FlipHorizontal2, FlipVertical2, Ruler, Compass,
  MapPin, ArrowUpRight, Pencil, Undo2, Trash2, Save, Columns2, Move,
} from 'lucide-react';
import { Button } from './ui';
import type { DicomMeta } from '../lib/api';
import { isDicomFile, parseDicomFile, type DicomWindowPreset } from '../lib/dicom';

export type ScanItem = {
  id: string;
  name: string;
  url: string;
  description?: string;
  type?: string;
  date?: string;
  projection?: string;
  windowPreset?: string;
  isDicom?: boolean;
  dicomMeta?: DicomMeta | null;
  annotationsCount?: number;
};

type ToolMode = 'pan' | 'ruler' | 'angle' | 'arrow' | 'pin' | 'draw';

type AnnotationShape =
  | { kind: 'ruler'; x1: number; y1: number; x2: number; y2: number }
  | { kind: 'angle'; pts: Array<{ x: number; y: number }> }
  | { kind: 'arrow'; x1: number; y1: number; x2: number; y2: number }
  | { kind: 'pin'; x: number; y: number; text: string }
  | { kind: 'draw'; pts: Array<{ x: number; y: number }> };

async function compressMedicalImage(file: File, maxPx = 1500): Promise<string> {
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result || ''));
      r.onerror = () => reject(new Error('Could not read file'));
      r.readAsDataURL(file);
    });
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ''));
    r.onerror = () => reject(new Error('Could not read image'));
    r.readAsDataURL(file);
  });

  return new Promise<string>((resolve) => {
    const img = new window.Image();
    img.onload = () => {
      const scale = Math.min(1, maxPx / Math.max(img.width || 1, img.height || 1));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', 0.88));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function isPdfDataUrl(url: string): boolean {
  return url.startsWith('data:application/pdf') || url.toLowerCase().endsWith('.pdf');
}

function computeAngleDeg(a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }): number {
  const v1x = a.x - b.x;
  const v1y = a.y - b.y;
  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const dot = v1x * v2x + v1y * v2y;
  const m1 = Math.hypot(v1x, v1y);
  const m2 = Math.hypot(v2x, v2y);
  if (!m1 || !m2) return 0;
  const cos = Math.max(-1, Math.min(1, dot / (m1 * m2)));
  return Math.round((Math.acos(cos) * 180) / Math.PI * 10) / 10;
}

function drawAnnotationOnCtx(
  ctx: CanvasRenderingContext2D,
  shape: AnnotationShape,
  w: number,
  h: number,
) {
  const scaleFactor = Math.max(1, Math.min(w, h) / 700);
  const lw = 2.2 * scaleFactor;
  const fontSize = Math.round(13 * scaleFactor);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.font = `600 ${fontSize}px sans-serif`;

  const drawTag = (text: string, x: number, y: number, bg = 'rgba(15, 23, 42, 0.82)') => {
    const padX = 6 * scaleFactor;
    const tw = ctx.measureText(text).width;
    const bh = fontSize + 8 * scaleFactor;
    ctx.fillStyle = bg;
    ctx.fillRect(x, y - bh + 2 * scaleFactor, tw + padX * 2, bh);
    ctx.fillStyle = '#fde047';
    ctx.fillText(text, x + padX, y - 3 * scaleFactor);
  };

  if (shape.kind === 'ruler') {
    const x1 = shape.x1 * w;
    const y1 = shape.y1 * h;
    const x2 = shape.x2 * w;
    const y2 = shape.y2 * h;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    for (const [px, py] of [[x1, y1], [x2, y2]]) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(px, py, 3.8 * scaleFactor, 0, Math.PI * 2);
      ctx.fill();
    }
    const pxLen = Math.round(Math.hypot(x2 - x1, y2 - y1));
    drawTag(`${pxLen} px`, (x1 + x2) / 2 + 6, (y1 + y2) / 2 - 4);
  } else if (shape.kind === 'angle') {
    const pts = shape.pts.map((p) => ({ x: p.x * w, y: p.y * h }));
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = lw;
    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    pts.forEach((p) => {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4 * scaleFactor, 0, Math.PI * 2);
      ctx.fill();
    });
    if (pts.length === 3) {
      const deg = computeAngleDeg(pts[0], pts[1], pts[2]);
      drawTag(`${deg}°`, pts[1].x + 8, pts[1].y - 6);
    }
  } else if (shape.kind === 'arrow') {
    const x1 = shape.x1 * w;
    const y1 = shape.y1 * h;
    const x2 = shape.x2 * w;
    const y2 = shape.y2 * h;
    const headLen = 12 * scaleFactor;
    const ang = Math.atan2(y2 - y1, x2 - x1);
    ctx.strokeStyle = '#f97316';
    ctx.fillStyle = '#f97316';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - headLen * Math.cos(ang - Math.PI / 6), y2 - headLen * Math.sin(ang - Math.PI / 6));
    ctx.lineTo(x2 - headLen * Math.cos(ang + Math.PI / 6), y2 - headLen * Math.sin(ang + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
  } else if (shape.kind === 'pin') {
    const px = shape.x * w;
    const py = shape.y * h;
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(px, py, 6 * scaleFactor, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5 * scaleFactor;
    ctx.stroke();
    if (shape.text) {
      drawTag(shape.text, px + 8 * scaleFactor, py - 4 * scaleFactor);
    }
  } else if (shape.kind === 'draw' && shape.pts.length > 1) {
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = lw;
    ctx.beginPath();
    shape.pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x * w, p.y * h) : ctx.lineTo(p.x * w, p.y * h)));
    ctx.stroke();
  }
  ctx.restore();
}

export function ImagingLightbox({
  items,
  index,
  onClose,
  onIndexChange,
  onSaveAnnotatedImage,
}: {
  items: ScanItem[];
  index: number | null;
  onClose: () => void;
  onIndexChange: (next: number) => void;
  onSaveAnnotatedImage?: (index: number, dataUrl: string, annotationsCount: number) => void;
}) {
  const [zoom, setZoom] = useState(1);
  const [invert, setInvert] = useState(false);
  const [contrast, setContrast] = useState(100);
  const [brightness, setBrightness] = useState(100);
  const [rotateDeg, setRotateDeg] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [windowPreset, setWindowPreset] = useState<'normal' | 'bone' | 'lung' | 'soft'>('normal');

  // Annotations
  const [tool, setTool] = useState<ToolMode>('pan');
  const [annotations, setAnnotations] = useState<AnnotationShape[]>([]);
  const [draftShape, setDraftShape] = useState<AnnotationShape | null>(null);
  const [anglePts, setAnglePts] = useState<Array<{ x: number; y: number }>>([]);
  const [pinLabel, setPinLabel] = useState('Marker');

  // Comparison split view
  const [compareMode, setCompareMode] = useState(false);
  const [compareIndex, setCompareIndex] = useState(0);
  const [compareInvert, setCompareInvert] = useState(false);
  const [compareContrast, setCompareContrast] = useState(100);
  const [compareBrightness, setCompareBrightness] = useState(100);

  const imgRef = useRef<HTMLImageElement>(null);
  const panStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(null);
  const drawStartRef = useRef<{ x: number; y: number } | null>(null);

  const open = index !== null && items[index] !== undefined;
  const current = open && index !== null ? items[index] : null;

  const resetTransform = () => {
    setZoom(1);
    setInvert(false);
    setContrast(100);
    setBrightness(100);
    setRotateDeg(0);
    setFlipH(false);
    setFlipV(false);
    setPan({ x: 0, y: 0 });
    setWindowPreset('normal');
  };

  useEffect(() => {
    resetTransform();
    setTool('pan');
    setAnnotations([]);
    setDraftShape(null);
    setAnglePts([]);
    if (items.length > 1 && index !== null) {
      setCompareIndex(index === 0 ? 1 : 0);
    }
  }, [index, open, items.length]);

  useEffect(() => {
    if (!open || index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (!compareMode) {
        if (e.key === 'ArrowRight' && index < items.length - 1) onIndexChange(index + 1);
        if (e.key === 'ArrowLeft' && index > 0) onIndexChange(index - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, index, items.length, compareMode, onClose, onIndexChange]);

  if (!open || !current || index === null) return null;

  const pdf = isPdfDataUrl(current.url);

  const applyPreset = (p: 'normal' | 'bone' | 'lung' | 'soft') => {
    setWindowPreset(p);
    if (p === 'normal') {
      setContrast(100);
      setBrightness(100);
    } else if (p === 'bone') {
      setContrast(155);
      setBrightness(105);
    } else if (p === 'lung') {
      setContrast(128);
      setBrightness(92);
    } else if (p === 'soft') {
      setContrast(118);
      setBrightness(112);
    }
  };

  const toRelativePoint = (clientX: number, clientY: number) => {
    const el = imgRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pdf || compareMode) return;
    if (tool === 'pan') {
      panStartRef.current = { x: e.clientX, y: e.clientY, origX: pan.x, origY: pan.y };
      return;
    }
    const pt = toRelativePoint(e.clientX, e.clientY);
    if (!pt) return;

    if (tool === 'pin') {
      setAnnotations((prev) => [...prev, { kind: 'pin', x: pt.x, y: pt.y, text: pinLabel.trim() || 'Note' }]);
      return;
    }
    if (tool === 'angle') {
      const nextPts = [...anglePts, pt];
      if (nextPts.length >= 3) {
        setAnnotations((prev) => [...prev, { kind: 'angle', pts: nextPts.slice(0, 3) }]);
        setAnglePts([]);
        setDraftShape(null);
      } else {
        setAnglePts(nextPts);
        setDraftShape({ kind: 'angle', pts: nextPts });
      }
      return;
    }

    drawStartRef.current = pt;
    if (tool === 'ruler') {
      setDraftShape({ kind: 'ruler', x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y });
    } else if (tool === 'arrow') {
      setDraftShape({ kind: 'arrow', x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y });
    } else if (tool === 'draw') {
      setDraftShape({ kind: 'draw', pts: [pt] });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pdf || compareMode) return;
    if (tool === 'pan' && panStartRef.current) {
      setPan({
        x: panStartRef.current.origX + (e.clientX - panStartRef.current.x),
        y: panStartRef.current.origY + (e.clientY - panStartRef.current.y),
      });
      return;
    }
    const pt = toRelativePoint(e.clientX, e.clientY);
    if (!pt) return;
    if (tool === 'angle' && anglePts.length > 0) {
      setDraftShape({ kind: 'angle', pts: [...anglePts, pt] });
      return;
    }
    if (!drawStartRef.current) return;
    if (tool === 'ruler') {
      setDraftShape({ kind: 'ruler', x1: drawStartRef.current.x, y1: drawStartRef.current.y, x2: pt.x, y2: pt.y });
    } else if (tool === 'arrow') {
      setDraftShape({ kind: 'arrow', x1: drawStartRef.current.x, y1: drawStartRef.current.y, x2: pt.x, y2: pt.y });
    } else if (tool === 'draw') {
      setDraftShape((prev) =>
        prev && prev.kind === 'draw' ? { kind: 'draw', pts: [...prev.pts, pt] } : prev,
      );
    }
  };

  const handlePointerUp = () => {
    if (tool === 'pan') {
      panStartRef.current = null;
      return;
    }
    if (tool !== 'angle' && tool !== 'pin' && draftShape) {
      setAnnotations((prev) => [...prev, draftShape]);
      setDraftShape(null);
      drawStartRef.current = null;
    }
  };

  const handleFlattenAndSave = async () => {
    if (pdf || !imgRef.current || !onSaveAnnotatedImage) return;
    const img = imgRef.current;
    const nw = img.naturalWidth || img.width;
    const nh = img.naturalHeight || img.height;
    if (!nw || !nh) return;
    const canvas = document.createElement('canvas');
    canvas.width = nw;
    canvas.height = nh;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.filter = `${invert ? 'invert(1) ' : ''}contrast(${contrast}%) brightness(${brightness}%)`;
    ctx.drawImage(img, 0, 0, nw, nh);
    ctx.filter = 'none';

    for (const shape of annotations) {
      drawAnnotationOnCtx(ctx, shape, nw, nh);
    }

    const outUrl = canvas.toDataURL('image/jpeg', 0.9);
    onSaveAnnotatedImage(index, outUrl, annotations.length);
  };

  const filterCss = `${invert ? 'invert(1) ' : ''}contrast(${contrast}%) brightness(${brightness}%)`;
  const transformCss = `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) rotate(${rotateDeg}deg) scaleX(${flipH ? -1 : 1}) scaleY(${flipV ? -1 : 1})`;

  const renderSvgAnnotations = (list: AnnotationShape[]) =>
    list.map((shape, idx) => {
      if (shape.kind === 'ruler') {
        const len = Math.round(Math.hypot((shape.x2 - shape.x1) * 1000, (shape.y2 - shape.y1) * 1000));
        return (
          <g key={idx}>
            <line x1={`${shape.x1 * 100}%`} y1={`${shape.y1 * 100}%`} x2={`${shape.x2 * 100}%`} y2={`${shape.y2 * 100}%`} stroke="#fde047" strokeWidth="2.5" />
            <circle cx={`${shape.x1 * 100}%`} cy={`${shape.y1 * 100}%`} r="4" fill="#fde047" />
            <circle cx={`${shape.x2 * 100}%`} cy={`${shape.y2 * 100}%`} r="4" fill="#fde047" />
            <text x={`${((shape.x1 + shape.x2) / 2) * 100}%`} y={`${((shape.y1 + shape.y2) / 2) * 100 - 1.5}%`} fill="#fde047" fontSize="13" fontWeight="700" stroke="#000" strokeWidth="0.6">
              {len} u
            </text>
          </g>
        );
      }
      if (shape.kind === 'angle') {
        const ptsAttr = shape.pts.map((p) => `${p.x * 1000},${p.y * 1000}`).join(' ');
        const deg = shape.pts.length === 3 ? computeAngleDeg(shape.pts[0], shape.pts[1], shape.pts[2]) : null;
        return (
          <g key={idx}>
            <polyline points={ptsAttr} fill="none" stroke="#38bdf8" strokeWidth="3.5" />
            {shape.pts.map((p, pi) => (
              <circle key={pi} cx={p.x * 1000} cy={p.y * 1000} r="6" fill="#38bdf8" />
            ))}
            {deg !== null && (
              <text x={shape.pts[1].x * 1000 + 12} y={shape.pts[1].y * 1000 - 12} fill="#38bdf8" fontSize="22" fontWeight="700" stroke="#000" strokeWidth="1.5">
                {deg}°
              </text>
            )}
          </g>
        );
      }
      if (shape.kind === 'arrow') {
        const x1 = shape.x1 * 1000;
        const y1 = shape.y1 * 1000;
        const x2 = shape.x2 * 1000;
        const y2 = shape.y2 * 1000;
        return (
          <g key={idx}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#f97316" strokeWidth="4" markerEnd="url(#xray-arrowhead)" />
          </g>
        );
      }
      if (shape.kind === 'pin') {
        return (
          <g key={idx}>
            <circle cx={shape.x * 1000} cy={shape.y * 1000} r="9" fill="#ef4444" stroke="#fff" strokeWidth="2.5" />
            {shape.text && (
              <text x={shape.x * 1000 + 14} y={shape.y * 1000 - 6} fill="#fde047" fontSize="20" fontWeight="700" stroke="#000" strokeWidth="1.4">
                {shape.text}
              </text>
            )}
          </g>
        );
      }
      if (shape.kind === 'draw' && shape.pts.length > 1) {
        const d = shape.pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x * 1000} ${p.y * 1000}`).join(' ');
        return <path key={idx} d={d} fill="none" stroke="#4ade80" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />;
      }
      return null;
    });

  const allShapes = draftShape ? [...annotations, draftShape] : annotations;
  const compareItem = items[compareIndex];

  return (
    <div className="fixed inset-0 z-[110] bg-black/95 backdrop-blur-md flex flex-col text-white">
      {/* Top viewer bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-white/10 bg-black/60">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold truncate">{current.name || 'Imaging Scan'}</span>
            {current.isDicom && (
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-400/30">
                DICOM
              </span>
            )}
            {current.projection && (
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-white/10 text-white/80">
                {current.projection}
              </span>
            )}
          </div>
          {current.description && (
            <div className="text-xs text-white/60 truncate">{current.description}</div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!pdf && (
            <>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                className="h-8 px-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs inline-flex items-center"
                title="Zoom out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-mono px-1 min-w-[42px] text-center">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(4, Number((z + 0.25).toFixed(2))))}
                className="h-8 px-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs inline-flex items-center"
                title="Zoom in"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setRotateDeg((r) => (r - 90) % 360)}
                className="h-8 px-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs inline-flex items-center"
                title="Rotate left 90°"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setRotateDeg((r) => (r + 90) % 360)}
                className="h-8 px-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs inline-flex items-center"
                title="Rotate right 90°"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setFlipH((v) => !v)}
                className={`h-8 px-2 rounded-lg text-xs inline-flex items-center ${flipH ? 'bg-plum text-white' : 'bg-white/10 hover:bg-white/20'}`}
                title="Flip horizontal"
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setFlipV((v) => !v)}
                className={`h-8 px-2 rounded-lg text-xs inline-flex items-center ${flipV ? 'bg-plum text-white' : 'bg-white/10 hover:bg-white/20'}`}
                title="Flip vertical"
              >
                <FlipVertical2 className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setInvert((v) => !v)}
                className={`h-8 px-2.5 rounded-lg text-xs inline-flex items-center gap-1 font-medium transition-colors ${
                  invert ? 'bg-plum text-white' : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
                title="Invert negative/positive X-Ray view"
              >
                <Contrast className="w-3.5 h-3.5" /> Invert
              </button>

              <div className="hidden xl:flex items-center gap-1.5 px-2 h-8 rounded-lg bg-white/10 text-[11px]">
                <span>Contrast</span>
                <input
                  type="range"
                  min={60}
                  max={230}
                  value={contrast}
                  onChange={(e) => setContrast(Number(e.target.value))}
                  className="w-16 accent-plum"
                />
              </div>
              <div className="hidden xl:flex items-center gap-1.5 px-2 h-8 rounded-lg bg-white/10 text-[11px]">
                <SunMedium className="w-3.5 h-3.5" />
                <input
                  type="range"
                  min={60}
                  max={180}
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="w-16 accent-plum"
                />
              </div>

              {items.length > 1 && (
                <button
                  type="button"
                  onClick={() => setCompareMode((v) => !v)}
                  className={`h-8 px-2.5 rounded-lg text-xs inline-flex items-center gap-1 font-medium ${
                    compareMode ? 'bg-sky-600 text-white' : 'bg-white/10 hover:bg-white/20'
                  }`}
                  title="Side-by-side comparison"
                >
                  <Columns2 className="w-3.5 h-3.5" /> Compare
                </button>
              )}

              <button
                type="button"
                onClick={resetTransform}
                className="h-8 px-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs inline-flex items-center"
                title="Reset view"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <a
            href={current.url}
            download={current.name || 'scan'}
            className="h-8 px-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs inline-flex items-center"
            title="Download file"
          >
            <Download className="w-3.5 h-3.5" />
          </a>

          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center ml-1"
            aria-label="Close viewer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Secondary Toolbar: Window/Level Presets & Measurement/Annotation Tools */}
      {!pdf && !compareMode && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-white/10 bg-black/40 text-xs">
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[10.5px] text-white/50 mr-1 uppercase tracking-wider">Window:</span>
            {([
              ['normal', 'Normal'],
              ['bone', 'Bone'],
              ['lung', 'Chest / Lung'],
              ['soft', 'Soft Tissue'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => applyPreset(key)}
                className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                  windowPreset === key ? 'bg-plum text-white' : 'bg-white/10 hover:bg-white/20 text-white/80'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[10.5px] text-white/50 mr-1 uppercase tracking-wider">Tools:</span>
            {([
              ['pan', 'Pan', Move],
              ['ruler', 'Ruler', Ruler],
              ['angle', 'Angle (3-pt)', Compass],
              ['arrow', 'Arrow', ArrowUpRight],
              ['pin', 'Pin', MapPin],
              ['draw', 'Draw', Pencil],
            ] as const).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => { setTool(key); setAnglePts([]); setDraftShape(null); }}
                className={`px-2 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1 transition-colors ${
                  tool === key ? 'bg-amber-400 text-black font-semibold' : 'bg-white/10 hover:bg-white/20 text-white/85'
                }`}
              >
                <Icon className="w-3 h-3" /> {label}
              </button>
            ))}

            {tool === 'pin' && (
              <input
                value={pinLabel}
                onChange={(e) => setPinLabel(e.target.value)}
                placeholder="Pin text..."
                className="h-7 px-2 rounded-md bg-white/15 border border-white/20 text-[11px] text-white placeholder:text-white/40 w-24 outline-none"
              />
            )}

            {annotations.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => setAnnotations((p) => p.slice(0, -1))}
                  className="px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] inline-flex items-center gap-1"
                  title="Undo last annotation"
                >
                  <Undo2 className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => { setAnnotations([]); setDraftShape(null); setAnglePts([]); }}
                  className="px-2 py-1 rounded-md bg-white/10 hover:bg-red-500/40 text-[11px] inline-flex items-center gap-1"
                  title="Clear annotations"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
                {onSaveAnnotatedImage && (
                  <button
                    type="button"
                    onClick={handleFlattenAndSave}
                    className="px-2.5 py-1 rounded-md bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-semibold inline-flex items-center gap-1 ml-1"
                  >
                    <Save className="w-3 h-3" /> Save Annotated Copy
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Main Canvas */}
      {compareMode && compareItem && !pdf ? (
        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3 p-4 overflow-hidden">
          {/* Left Panel (Active Study) */}
          <div className="flex flex-col rounded-xl border border-white/15 bg-black/60 overflow-hidden">
            <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between text-xs">
              <span className="font-semibold truncate">A: {current.name}</span>
              <span className="text-[11px] text-white/50">{current.projection || current.date || 'Primary'}</span>
            </div>
            <div className="flex-1 flex items-center justify-center overflow-auto p-3">
              <img
                src={current.url}
                alt={current.name}
                style={{ filter: filterCss, transform: transformCss }}
                className="max-h-[72vh] max-w-full object-contain select-none"
              />
            </div>
          </div>

          {/* Right Panel (Comparison Image) */}
          <div className="flex flex-col rounded-xl border border-white/15 bg-black/60 overflow-hidden">
            <div className="px-3 py-2 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
              <select
                value={compareIndex}
                onChange={(e) => setCompareIndex(Number(e.target.value))}
                className="h-7 px-2 rounded bg-white/10 border border-white/20 text-xs text-white outline-none max-w-[210px]"
              >
                {items.map((it, i) => (
                  <option key={it.id || i} value={i} className="text-black">
                    B: {it.name || `Scan ${i + 1}`}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCompareInvert((v) => !v)}
                  className={`px-2 py-1 rounded text-[11px] ${compareInvert ? 'bg-plum text-white' : 'bg-white/10'}`}
                >
                  Invert B
                </button>
                <input
                  type="range"
                  min={60}
                  max={220}
                  value={compareContrast}
                  onChange={(e) => setCompareContrast(Number(e.target.value))}
                  className="w-16 accent-plum"
                  title="Contrast B"
                />
                <input
                  type="range"
                  min={60}
                  max={180}
                  value={compareBrightness}
                  onChange={(e) => setCompareBrightness(Number(e.target.value))}
                  className="w-16 accent-plum"
                  title="Brightness B"
                />
              </div>
            </div>
            <div className="flex-1 flex items-center justify-center overflow-auto p-3">
              {isPdfDataUrl(compareItem.url) ? (
                <div className="text-xs text-white/60">PDF file cannot be compared side-by-side. Select an image scan.</div>
              ) : (
                <img
                  src={compareItem.url}
                  alt={compareItem.name}
                  style={{
                    filter: `${compareInvert ? 'invert(1) ' : ''}contrast(${compareContrast}%) brightness(${compareBrightness}%)`,
                  }}
                  className="max-h-[72vh] max-w-full object-contain select-none"
                />
              )}
            </div>
          </div>
        </div>
      ) : (
        <div
          className={`relative flex-1 overflow-hidden flex items-center justify-center p-4 ${
            tool === 'pan' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
          }`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
        >
          {items.length > 1 && index > 0 && (
            <button
              type="button"
              onClick={() => onIndexChange(index - 1)}
              className="fixed left-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
              aria-label="Previous image"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}

          {pdf ? (
            <iframe
              src={current.url}
              title={current.name}
              className="w-full max-w-4xl h-[82vh] rounded-xl bg-white"
            />
          ) : (
            <div
              style={{ transform: transformCss, transformOrigin: 'center center' }}
              className="relative inline-block transition-transform duration-75 select-none"
            >
              <img
                ref={imgRef}
                src={current.url}
                alt={current.name}
                draggable={false}
                style={{ filter: filterCss }}
                className="max-h-[76vh] max-w-[90vw] object-contain rounded-lg pointer-events-none select-none"
              />
              {allShapes.length > 0 && (
                <svg
                  viewBox="0 0 1000 1000"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full pointer-events-none"
                >
                  <defs>
                    <marker id="xray-arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
                      <polygon points="0 0, 10 3.5, 0 7" fill="#f97316" />
                    </marker>
                  </defs>
                  {renderSvgAnnotations(allShapes)}
                </svg>
              )}
            </div>
          )}

          {items.length > 1 && index < items.length - 1 && (
            <button
              type="button"
              onClick={() => onIndexChange(index + 1)}
              className="fixed right-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
              aria-label="Next image"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function ImagingGalleryGrid({
  items,
  emptyLabel,
  onSaveAnnotatedImage,
}: {
  items: ScanItem[];
  emptyLabel?: string;
  onSaveAnnotatedImage?: (index: number, dataUrl: string, annotationsCount: number) => void;
}) {
  const [viewerIdx, setViewerIdx] = useState<number | null>(null);

  if (!items || items.length === 0) {
    return emptyLabel ? (
      <div className="text-xs text-ink/45 py-2">{emptyLabel}</div>
    ) : null;
  }

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
        {items.map((img, i) => {
          const pdf = isPdfDataUrl(img.url);
          return (
            <button
              key={img.id || i}
              type="button"
              onClick={() => setViewerIdx(i)}
              className="group relative text-left rounded-xl overflow-hidden border border-line bg-surface hover:border-plum/50 transition-all"
            >
              <div className="h-24 w-full bg-black/90 flex items-center justify-center overflow-hidden">
                {pdf ? (
                  <div className="flex flex-col items-center gap-1 text-white/80">
                    <FileText className="w-6 h-6" />
                    <span className="text-[10px]">PDF File</span>
                  </div>
                ) : (
                  <img
                    src={img.url}
                    alt={img.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                  />
                )}
              </div>
              <div className="p-2">
                <div className="flex items-center justify-between gap-1">
                  <div className="text-[11px] font-semibold text-ink truncate">{img.name}</div>
                  {img.isDicom && (
                    <span className="text-[9px] font-semibold px-1 rounded bg-sky-100 text-sky-700 shrink-0">DCM</span>
                  )}
                </div>
                {img.description && (
                  <div className="text-[10px] text-ink/50 truncate">{img.description}</div>
                )}
              </div>
              <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <Maximize2 className="w-3 h-3" />
              </span>
            </button>
          );
        })}
      </div>

      <ImagingLightbox
        items={items}
        index={viewerIdx}
        onClose={() => setViewerIdx(null)}
        onIndexChange={setViewerIdx}
        onSaveAnnotatedImage={onSaveAnnotatedImage}
      />
    </>
  );
}

export function ImagingUploader({
  items,
  onChange,
  label = 'X-Ray / Ultrasound / Scan Files',
  allowPdf = false,
  allowDicom = false,
  onDicomMetaExtracted,
}: {
  items: ScanItem[];
  onChange: (next: ScanItem[]) => void;
  label?: string;
  allowPdf?: boolean;
  allowDicom?: boolean;
  onDicomMetaExtracted?: (meta: DicomMeta) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [dicomPreset, setDicomPreset] = useState<DicomWindowPreset>('default');
  const [viewerIdx, setViewerIdx] = useState<number | null>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    setUploadError('');
    try {
      const added: ScanItem[] = [];
      for (const f of Array.from(files).slice(0, 8)) {
        if (allowDicom && isDicomFile(f)) {
          const parsed = await parseDicomFile(f, dicomPreset);
          onDicomMetaExtracted?.(parsed.meta);
          added.push({
            id: `dcm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: f.name.replace(/\.[^.]+$/, '') || 'DICOM X-Ray',
            url: parsed.dataUrl,
            description: parsed.meta.studyDescription || [parsed.meta.bodyPart, parsed.meta.viewPosition].filter(Boolean).join(' • '),
            type: 'DICOM X-Ray',
            date: parsed.meta.studyDate || new Date().toISOString().slice(0, 10),
            projection: parsed.meta.viewPosition || '',
            windowPreset: dicomPreset,
            isDicom: true,
            dicomMeta: parsed.meta,
          });
        } else {
          const url = await compressMedicalImage(f);
          added.push({
            id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: f.name.replace(/\.[^.]+$/, '') || 'Scan',
            url,
            description: '',
            type: isPdfDataUrl(url) ? 'PDF' : 'X-Ray / Scan',
            date: new Date().toISOString().slice(0, 10),
          });
        }
      }
      if (added.length > 0) {
        onChange([...items, ...added]);
      }
    } catch (err) {
      setUploadError((err as Error).message || 'Could not process selected file.');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const updateDesc = (id: string, description: string) => {
    onChange(items.map((it) => (it.id === id ? { ...it, description } : it)));
  };

  const remove = (id: string) => {
    onChange(items.filter((it) => it.id !== id));
  };

  const handleSaveAnnotated = (idx: number, dataUrl: string, annotationsCount: number) => {
    const target = items[idx];
    if (!target) return;
    const copy: ScanItem = {
      ...target,
      id: `ann-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: `${target.name} (Annotated)`,
      url: dataUrl,
      annotationsCount,
      date: new Date().toISOString().slice(0, 10),
    };
    onChange([...items, copy]);
  };

  const acceptAttr = [
    'image/*',
    allowPdf ? 'application/pdf,.pdf' : '',
    allowDicom ? '.dcm,.dicom,application/dicom' : '',
  ]
    .filter(Boolean)
    .join(',');

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11.5px] font-medium text-ink/70 flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5 text-plum" /> {label} ({items.length})
        </span>
        <div className="flex items-center gap-2">
          {allowDicom && (
            <select
              value={dicomPreset}
              onChange={(e) => setDicomPreset(e.target.value as DicomWindowPreset)}
              className="h-8 px-2 rounded-lg border border-line bg-surface text-[11px] text-ink outline-none"
              title="DICOM Window/Level preset applied when importing .dcm files"
            >
              <option value="default">DICOM Window: Auto</option>
              <option value="bone">DICOM Window: Bone</option>
              <option value="lung">DICOM Window: Lung / Chest</option>
              <option value="soft">DICOM Window: Soft Tissue</option>
            </select>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            <Upload className="w-3.5 h-3.5" />
            {busy ? 'Processing...' : allowDicom ? 'Upload X-Ray / .DCM' : 'Upload Scans'}
          </Button>
        </div>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={acceptAttr}
          onChange={(e) => handleFiles(e.target.files)}
          className="hidden"
        />
      </div>

      {uploadError && (
        <div className="p-2.5 rounded-xl bg-coral/10 border border-coral/25 text-xs text-coral">
          {uploadError}
        </div>
      )}

      {items.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {items.map((img, i) => {
            const pdf = isPdfDataUrl(img.url);
            return (
              <div key={img.id} className="flex items-center gap-2.5 p-2 rounded-xl border border-line bg-canvas/50">
                <button
                  type="button"
                  onClick={() => setViewerIdx(i)}
                  className="w-14 h-14 rounded-lg overflow-hidden bg-black/90 shrink-0 flex items-center justify-center hover:ring-2 hover:ring-plum"
                  title="Open X-Ray / Scan viewer"
                >
                  {pdf ? (
                    <FileText className="w-5 h-5 text-white" />
                  ) : (
                    <img src={img.url} alt={img.name} className="w-full h-full object-cover" />
                  )}
                </button>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-ink truncate">{img.name}</span>
                    {img.isDicom && (
                      <span className="text-[9.5px] font-semibold px-1.5 py-0.5 rounded bg-sky-100 text-sky-700 shrink-0">DICOM</span>
                    )}
                  </div>
                  <input
                    value={img.description || ''}
                    onChange={(e) => updateDesc(img.id, e.target.value)}
                    placeholder="Notes (e.g. Chest PA / VD view)"
                    className="w-full h-7 px-2 rounded-lg border border-line bg-surface text-[11px] text-ink outline-none focus:border-plum"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => remove(img.id)}
                  className="w-7 h-7 rounded-full hover:bg-coral/15 text-ink/45 hover:text-coral flex items-center justify-center shrink-0"
                  aria-label="Remove scan"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <ImagingLightbox
        items={items}
        index={viewerIdx}
        onClose={() => setViewerIdx(null)}
        onIndexChange={setViewerIdx}
        onSaveAnnotatedImage={handleSaveAnnotated}
      />
    </div>
  );
}
