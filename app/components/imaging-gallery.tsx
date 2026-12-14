'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Upload, X, ZoomIn, ZoomOut, Contrast, SunMedium, RefreshCw,
  ChevronLeft, ChevronRight, Download, FileText, Maximize2, Image as ImageIcon,
} from 'lucide-react';
import { Button } from './ui';

export type ScanItem = {
  id: string;
  name: string;
  url: string;
  description?: string;
  type?: string;
  date?: string;
};

async function compressMedicalImage(file: File, maxPx = 1400): Promise<string> {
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
      resolve(canvas.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function isPdfDataUrl(url: string): boolean {
  return url.startsWith('data:application/pdf') || url.toLowerCase().endsWith('.pdf');
}

export function ImagingLightbox({
  items,
  index,
  onClose,
  onIndexChange,
}: {
  items: ScanItem[];
  index: number | null;
  onClose: () => void;
  onIndexChange: (next: number) => void;
}) {
  const [zoom, setZoom] = useState(1);
  const [invert, setInvert] = useState(false);
  const [contrast, setContrast] = useState(100);
  const [brightness, setBrightness] = useState(100);

  const open = index !== null && items[index] !== undefined;
  const current = open && index !== null ? items[index] : null;

  useEffect(() => {
    setZoom(1);
    setInvert(false);
    setContrast(100);
    setBrightness(100);
  }, [index, open]);

  useEffect(() => {
    if (!open || index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && index < items.length - 1) onIndexChange(index + 1);
      if (e.key === 'ArrowLeft' && index > 0) onIndexChange(index - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, index, items.length, onClose, onIndexChange]);

  if (!open || !current || index === null) return null;

  const pdf = isPdfDataUrl(current.url);

  return (
    <div className="fixed inset-0 z-[110] bg-black/92 backdrop-blur-md flex flex-col text-white">
      {/* Top viewer bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-white/10 bg-black/50">
        <div className="min-w-0">
          <div className="text-sm font-semibold truncate">{current.name || 'Imaging Scan'}</div>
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
                className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs inline-flex items-center gap-1"
                title="Zoom out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-mono px-1.5 min-w-[44px] text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3.5, Number((z + 0.25).toFixed(2))))}
                className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs inline-flex items-center gap-1"
                title="Zoom in"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setInvert((v) => !v)}
                className={`h-8 px-2.5 rounded-lg text-xs inline-flex items-center gap-1.5 font-medium transition-colors ${
                  invert ? 'bg-plum text-white' : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
                title="Invert negative/positive X-Ray view"
              >
                <Contrast className="w-3.5 h-3.5" /> Invert
              </button>

              <div className="hidden md:flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-white/10 text-[11px]">
                <span>Contrast</span>
                <input
                  type="range"
                  min={60}
                  max={220}
                  value={contrast}
                  onChange={(e) => setContrast(Number(e.target.value))}
                  className="w-20 accent-plum"
                />
              </div>

              <div className="hidden md:flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-white/10 text-[11px]">
                <SunMedium className="w-3.5 h-3.5" />
                <input
                  type="range"
                  min={60}
                  max={180}
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="w-20 accent-plum"
                />
              </div>

              <button
                type="button"
                onClick={() => { setZoom(1); setInvert(false); setContrast(100); setBrightness(100); }}
                className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs inline-flex items-center gap-1"
                title="Reset view"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <a
            href={current.url}
            download={current.name || 'scan'}
            className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs inline-flex items-center gap-1"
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

      {/* Main Canvas */}
      <div className="relative flex-1 overflow-auto flex items-center justify-center p-4">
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
          <img
            src={current.url}
            alt={current.name}
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: 'center center',
              filter: `${invert ? 'invert(1) ' : ''}contrast(${contrast}%) brightness(${brightness}%)`,
            }}
            className="max-h-[82vh] max-w-full object-contain transition-transform duration-150 select-none rounded-lg"
          />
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
    </div>
  );
}

export function ImagingGalleryGrid({
  items,
  emptyLabel,
}: {
  items: ScanItem[];
  emptyLabel?: string;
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
                <div className="text-[11px] font-semibold text-ink truncate">{img.name}</div>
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
      />
    </>
  );
}

export function ImagingUploader({
  items,
  onChange,
  label = 'X-Ray / Ultrasound / Scan Files',
  allowPdf = false,
}: {
  items: ScanItem[];
  onChange: (next: ScanItem[]) => void;
  label?: string;
  allowPdf?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [viewerIdx, setViewerIdx] = useState<number | null>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    try {
      const added: ScanItem[] = [];
      for (const f of Array.from(files).slice(0, 8)) {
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
      onChange([...items, ...added]);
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

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11.5px] font-medium text-ink/70 flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5 text-plum" /> {label} ({items.length})
        </span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          <Upload className="w-3.5 h-3.5" />
          {busy ? 'Processing...' : 'Upload Scans'}
        </Button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={allowPdf ? 'image/*,application/pdf' : 'image/*'}
          onChange={(e) => handleFiles(e.target.files)}
          className="hidden"
        />
      </div>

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
                  <div className="text-xs font-semibold text-ink truncate">{img.name}</div>
                  <input
                    value={img.description || ''}
                    onChange={(e) => updateDesc(img.id, e.target.value)}
                    placeholder="Notes (e.g. Chest PA view)"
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
      />
    </div>
  );
}
