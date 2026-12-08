import React, { useMemo, useState } from 'react';
import JSZip from 'jszip';
import {
  FileDown,
  Printer,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  Archive,
} from 'lucide-react';
import { DOC_TEMPLATE_PRESETS } from '../lib/presets';
import { parseRawData } from '../lib/csvParser';

interface DocFactoryProps {
  externalCsv?: string;
}

export const DocFactory: React.FC<DocFactoryProps> = ({ externalCsv }) => {
  const [presetId, setPresetId] = useState(DOC_TEMPLATE_PRESETS[0].id);
  const activePreset = DOC_TEMPLATE_PRESETS.find((p) => p.id === presetId) || DOC_TEMPLATE_PRESETS[0];

  const [csvText, setCsvText] = useState(externalCsv || activePreset.sampleCsv);
  const [subjectTpl, setSubjectTpl] = useState(activePreset.subjectTemplate);
  const [bodyTpl, setBodyTpl] = useState(activePreset.bodyTemplate);
  const [currency, setCurrency] = useState(activePreset.currency);
  const [taxRate, setTaxRate] = useState(activePreset.taxRate);
  const [previewIdx, setPreviewIdx] = useState(0);
  const [copied, setCopied] = useState(false);
  const [zipping, setZipping] = useState(false);
  const [lastExternal, setLastExternal] = useState(externalCsv);

  if (externalCsv && externalCsv !== lastExternal) {
    setLastExternal(externalCsv);
    setCsvText(externalCsv);
    setPreviewIdx(0);
  }

  const selectPreset = (id: string) => {
    const found = DOC_TEMPLATE_PRESETS.find((p) => p.id === id);
    if (!found) return;
    setPresetId(id);
    setCsvText(found.sampleCsv);
    setSubjectTpl(found.subjectTemplate);
    setBodyTpl(found.bodyTemplate);
    setCurrency(found.currency);
    setTaxRate(found.taxRate);
    setPreviewIdx(0);
  };

  const parsed = useMemo(() => parseRawData(csvText), [csvText]);

  const renderedDocs = useMemo(() => {
    return parsed.rows.map((row, idx) => {
      const qty = parseFloat((row.qty || row.hours || '1').replace(/[^0-9.-]/g, '')) || 1;
      const unitPrice = parseFloat((row.unit_price || row.rate || row.amount || '0').replace(/[^0-9.-]/g, '')) || 0;
      const discount = parseFloat((row.discount || '0').replace(/[^0-9.-]/g, '')) || 0;
      const subtotal = Math.max(0, qty * unitPrice - discount);
      const taxAmount = (subtotal * taxRate) / 100;
      const total = subtotal + taxAmount;

      const enriched: Record<string, string> = {
        ...row,
        currency,
        tax_rate: String(taxRate),
        subtotal: subtotal.toFixed(2),
        tax_amount: taxAmount.toFixed(2),
        total: total.toFixed(2),
        _index: String(idx + 1),
      };

      const renderStr = (tpl: string) =>
        tpl.replace(/\{\{([^}]+)\}\}/g, (_, k) => enriched[k.trim()] ?? '');

      return {
        index: idx + 1,
        subject: renderStr(subjectTpl),
        body: renderStr(bodyTpl),
        totalFormatted: `${currency}${total.toFixed(2)}`,
      };
    });
  }, [parsed.rows, subjectTpl, bodyTpl, currency, taxRate]);

  const safeIdx = Math.min(previewIdx, Math.max(0, renderedDocs.length - 1));
  const currentDoc = renderedDocs[safeIdx];

  const handleCopyAll = async () => {
    const combined = renderedDocs
      .map((d) => `=== ${d.subject} ===\n\n${d.body}`)
      .join('\n\n----------------------------------------\n\n');
    await navigator.clipboard.writeText(combined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleDownloadZip = async () => {
    if (renderedDocs.length === 0) return;
    setZipping(true);
    try {
      const zip = new JSZip();
      renderedDocs.forEach((doc) => {
        const safeName = doc.subject.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48);
        zip.file(`${String(doc.index).padStart(3, '0')}-${safeName || 'document'}.txt`, `${doc.subject}\n\n${doc.body}\n`);
      });
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${activePreset.kind}-batch-${renderedDocs.length}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setZipping(false);
    }
  };

  const handleDownloadAllText = () => {
    const combined = renderedDocs
      .map((d) => `=== ${d.subject} ===\n\n${d.body}`)
      .join('\n\n========================================\n\n');
    const blob = new Blob([combined], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activePreset.kind}-pack.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800 no-print">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Document & Invoice Factory
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Generate hundreds of invoices, client contracts, or personalized outreach drafts at once with automatic line-item math.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyAll}
            disabled={renderedDocs.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied Pack' : 'Copy All'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadAllText}
            disabled={renderedDocs.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Export Combined</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={renderedDocs.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / PDF Pack</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={renderedDocs.length === 0 || zipping}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <Archive className="w-3.5 h-3.5" />
            <span>{zipping ? 'Packing ZIP...' : `Download ZIP (${renderedDocs.length})`}</span>
          </button>
        </div>
      </div>

      {/* Preset Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
          {DOC_TEMPLATE_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => selectPreset(p.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                p.id === presetId
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {p.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            <span>Currency</span>
            <input
              type="text"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-14 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono text-center"
            />
          </label>
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            <span>Tax %</span>
            <input
              type="number"
              step="0.5"
              value={taxRate}
              onChange={(e) => setTaxRate(Number(e.target.value) || 0)}
              className="w-16 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono tabular-nums text-right"
            />
          </label>
        </div>
      </div>

      {/* Editor + Live Document Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start no-print">
        <div className="xl:col-span-6 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Template Editor
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate max-w-xs">
                Tokens: {parsed.headers.slice(0, 5).map((h) => `{{${h}}}`).join(' ')}
              </span>
            </div>
            <div className="p-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Subject / Document Title
                </label>
                <input
                  type="text"
                  value={subjectTpl}
                  onChange={(e) => setSubjectTpl(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Document Body
                </label>
                <textarea
                  rows={10}
                  value={bodyTpl}
                  onChange={(e) => setBodyTpl(e.target.value)}
                  spellCheck={false}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200"
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Records CSV / JSON
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {parsed.rows.length} records
              </span>
            </div>
            <textarea
              rows={7}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              spellCheck={false}
              className="w-full p-3 font-mono text-xs leading-relaxed bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none"
            />
          </div>
        </div>

        {/* Right: Document Sheet Preview */}
        <div className="xl:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Live Document Preview
              </span>
              <p className="text-xs text-slate-500 font-mono tabular-nums">
                Record {renderedDocs.length > 0 ? safeIdx + 1 : 0} of {renderedDocs.length}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPreviewIdx((i) => Math.max(0, i - 1))}
                disabled={safeIdx === 0}
                aria-label="Previous document"
                className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setPreviewIdx((i) => Math.min(renderedDocs.length - 1, i + 1))}
                disabled={safeIdx >= renderedDocs.length - 1}
                aria-label="Next document"
                className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {currentDoc ? (
            <div className="p-6 sm:p-8 bg-slate-50 dark:bg-slate-950 min-h-[480px]">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-4">
                <div className="pb-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    {currentDoc.subject}
                  </h3>
                  <span className="font-mono text-xs tabular-nums text-slate-500 shrink-0">
                    #{currentDoc.index}
                  </span>
                </div>
                <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                  {currentDoc.body}
                </pre>
              </div>
            </div>
          ) : (
            <div className="p-12 text-center text-xs text-slate-500">
              Add at least one CSV row to preview generated documents.
            </div>
          )}
        </div>
      </div>

      {/* Print-Only Multi-Page Output */}
      <div className="hidden print-only space-y-8">
        {renderedDocs.map((doc) => (
          <div key={doc.index} className="p-8 border border-slate-300 break-after-page">
            <h2 className="text-lg font-bold mb-4">{doc.subject}</h2>
            <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed">{doc.body}</pre>
          </div>
        ))}
      </div>
    </div>
  );
};
