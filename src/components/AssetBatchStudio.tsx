import React, { useRef, useState } from 'react';
import JSZip from 'jszip';
import { Upload, Play, Archive, Trash2, Sparkles, Download } from 'lucide-react';

interface AssetItem {
  id: string;
  name: string;
  originalSize: number;
  originalWidth: number;
  originalHeight: number;
  srcUrl: string;
  processedUrl?: string;
  processedSize?: number;
  processedBlob?: Blob;
  processedExt?: string;
}

export const AssetBatchStudio: React.FC = () => {
  const [items, setItems] = useState<AssetItem[]>([]);
  const [maxWidth, setMaxWidth] = useState(1200);
  const [format, setFormat] = useState<'image/webp' | 'image/jpeg' | 'image/png'>('image/webp');
  const [quality, setQuality] = useState(0.85);
  const [watermark, setWatermark] = useState('');
  const [processing, setProcessing] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadFiles = async (files: FileList | null) => {
    if (!files) return;
    const added: AssetItem[] = [];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) continue;
      const srcUrl = URL.createObjectURL(file);
      const dims = await getImageDimensions(srcUrl);
      added.push({
        id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        originalSize: file.size,
        originalWidth: dims.w,
        originalHeight: dims.h,
        srcUrl,
      });
    }
    setItems((prev) => [...prev, ...added]);
  };

  const generateSampleBatch = async () => {
    const colors = [
      ['#1E293B', '#2563EB', 'Product Hero 01'],
      ['#0F172A', '#0D9488', 'Catalog Card 02'],
      ['#1E1B4B', '#4F46E5', 'Store Banner 03'],
      ['#18181B', '#D97706', 'Social Square 04'],
    ];
    const generated: AssetItem[] = [];
    for (let i = 0; i < colors.length; i++) {
      const [bg, accent, label] = colors[i];
      const canvas = document.createElement('canvas');
      canvas.width = 1600;
      canvas.height = 1000;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = accent;
      ctx.fillRect(100, 120, 420, 760);
      ctx.fillStyle = '#F8FAFC';
      ctx.font = 'bold 64px sans-serif';
      ctx.fillText(label, 580, 470);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '32px monospace';
      ctx.fillText('1600 x 1000 · Local Test Asset', 580, 540);

      const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!), 'image/png'));
      const srcUrl = URL.createObjectURL(blob);
      generated.push({
        id: `sample_${Date.now()}_${i}`,
        name: `sample-asset-0${i + 1}.png`,
        originalSize: blob.size,
        originalWidth: 1600,
        originalHeight: 1000,
        srcUrl,
      });
    }
    setItems((prev) => [...prev, ...generated]);
  };

  const processAllSimultaneously = async () => {
    if (items.length === 0) return;
    setProcessing(true);
    try {
      const ext = format === 'image/webp' ? 'webp' : format === 'image/jpeg' ? 'jpg' : 'png';
      const updated = await Promise.all(
        items.map(async (item) => {
          const img = new Image();
          img.src = item.srcUrl;
          const loaded = await new Promise<boolean>((res) => {
            img.onload = () => res(true);
            img.onerror = () => res(false);
          });
          if (!loaded) return item;

          const scale = item.originalWidth > maxWidth ? maxWidth / item.originalWidth : 1;
          const w = Math.max(1, Math.round(item.originalWidth * scale));
          const h = Math.max(1, Math.round(item.originalHeight * scale));

          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) return item;
          // Drawing onto Canvas strips all EXIF/GPS metadata automatically for privacy
          ctx.drawImage(img, 0, 0, w, h);

          if (watermark.trim()) {
            ctx.font = `600 ${Math.max(14, Math.round(w * 0.024))}px sans-serif`;
            ctx.fillStyle = 'rgba(255,255,255,0.75)';
            ctx.textAlign = 'right';
            ctx.fillText(watermark.trim(), w - 24, h - 24);
          }

          const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob((b) => resolve(b), format, quality)
          );
          if (!blob) return item;
          if (item.processedUrl) URL.revokeObjectURL(item.processedUrl);
          return {
            ...item,
            processedUrl: URL.createObjectURL(blob),
            processedSize: blob.size,
            processedBlob: blob,
            processedExt: ext,
          };
        })
      );
      setItems(updated);
    } finally {
      setProcessing(false);
    }
  };

  const downloadZip = async () => {
    const ready = items.filter((i) => i.processedBlob);
    if (ready.length === 0) return;
    const zip = new JSZip();
    ready.forEach((item) => {
      const base = item.name.replace(/\.[^.]+$/, '');
      zip.file(`${base}.${item.processedExt}`, item.processedBlob!);
    });
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `forgeflow-assets-${ready.length}.zip`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const clearAll = () => {
    items.forEach((i) => {
      URL.revokeObjectURL(i.srcUrl);
      if (i.processedUrl) URL.revokeObjectURL(i.processedUrl);
    });
    setItems([]);
  };

  const processedCount = items.filter((i) => i.processedBlob).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Offline Asset Batch Studio
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Batch resize, convert to WebP/JPEG/PNG, watermark, and strip hidden EXIF/GPS metadata simultaneously in your browser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileRef}
            type="file"
            multiple
            accept="image/*"
            onChange={(e) => loadFiles(e.target.files)}
            className="hidden"
          />
          <button
            type="button"
            onClick={generateSampleBatch}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            <span>Load 4 Sample Assets</span>
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Add Images</span>
          </button>
          <button
            type="button"
            onClick={processAllSimultaneously}
            disabled={items.length === 0 || processing}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{processing ? 'Processing...' : `Process All (${items.length})`}</span>
          </button>
          <button
            type="button"
            onClick={downloadZip}
            disabled={processedCount === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <Archive className="w-3.5 h-3.5" />
            <span>Download ZIP ({processedCount})</span>
          </button>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            Max Width (px)
          </label>
          <input
            type="number"
            value={maxWidth}
            onChange={(e) => setMaxWidth(Math.max(64, Number(e.target.value) || 1200))}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 font-mono text-xs tabular-nums"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            Output Format
          </label>
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value as typeof format)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs"
          >
            <option value="image/webp">WebP (Smallest)</option>
            <option value="image/jpeg">JPEG</option>
            <option value="image/png">PNG (Lossless)</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            Quality ({Math.round(quality * 100)}%)
          </label>
          <input
            type="range"
            min={0.4}
            max={1}
            step={0.05}
            value={quality}
            onChange={(e) => setQuality(Number(e.target.value))}
            className="w-full accent-blue-600"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            Optional Watermark
          </label>
          <input
            type="text"
            placeholder="e.g. © Studio"
            value={watermark}
            onChange={(e) => setWatermark(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs"
          />
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={clearAll}
            disabled={items.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-40 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Queue</span>
          </button>
        </div>
      </div>

      {/* Asset List */}
      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-14 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            Drop or select images to batch process offline
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            All resizing, compression, watermarking, and EXIF metadata stripping happen locally in memory—zero server uploads.
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              Select Images
            </button>
            <button
              type="button"
              onClick={generateSampleBatch}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Use 4 Sample Assets
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {items.map((item) => {
            const savings =
              item.processedSize !== undefined
                ? Math.round(((item.originalSize - item.processedSize) / item.originalSize) * 100)
                : null;
            return (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
              >
                <div className="aspect-video bg-slate-100 dark:bg-slate-950 overflow-hidden">
                  <img
                    src={item.processedUrl || item.srcUrl}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-3.5 space-y-1.5">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {item.name}
                  </p>
                  <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {item.originalWidth}×{item.originalHeight} · {formatBytes(item.originalSize)}
                    {item.processedSize !== undefined && (
                      <> → {formatBytes(item.processedSize)} ({savings && savings > 0 ? `-${savings}%` : 'done'})</>
                    )}
                  </p>
                  {item.processedUrl && (
                    <a
                      href={item.processedUrl}
                      download={`${item.name.replace(/\.[^.]+$/, '')}.${item.processedExt}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline pt-1"
                    >
                      <Download className="w-3 h-3" />
                      <span>Download {item.processedExt?.toUpperCase()}</span>
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

function getImageDimensions(url: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => resolve({ w: 800, h: 600 });
    img.src = url;
  });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
