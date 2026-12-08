import React, { useMemo, useRef, useState } from 'react';
import {
  Upload,
  Download,
  Copy,
  Check,
  Undo2,
  RotateCcw,
  Sparkles,
  Search,
  Send,
} from 'lucide-react';
import {
  parseRawData,
  serializeToCsv,
  serializeToJson,
  serializeToMarkdownTable,
} from '../lib/csvParser';
import { SAMPLE_SCRUBBER_CSV } from '../lib/presets';
import { executePipelineSync } from '../workers/automation.worker';
import { PipelineStep } from '../types/automation';

interface DataScrubberProps {
  onSendToDocFactory: (csvText: string) => void;
}

export const DataScrubber: React.FC<DataScrubberProps> = ({ onSendToDocFactory }) => {
  const [rawText, setRawText] = useState(SAMPLE_SCRUBBER_CSV);
  const [history, setHistory] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [copiedFmt, setCopiedFmt] = useState<string | null>(null);
  const [lastActionNote, setLastActionNote] = useState<string>('Loaded sample order dataset');
  const fileRef = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => parseRawData(rawText), [rawText]);

  const filteredRows = useMemo(() => {
    if (!search.trim()) return parsed.rows;
    const q = search.toLowerCase();
    return parsed.rows.filter((row) =>
      parsed.headers.some((h) => (row[h] ?? '').toLowerCase().includes(q))
    );
  }, [parsed, search]);

  const applyQuickStep = (label: string, step: PipelineStep) => {
    setHistory((prev) => [rawText, ...prev].slice(0, 15));
    const res = executePipelineSync({
      jobId: 'quick_scrub',
      rows: parsed.rows,
      headers: parsed.headers,
      steps: [step],
      outputFormat: 'csv',
    });
    if (res.exportedText !== undefined) {
      setRawText(res.exportedText);
      setLastActionNote(`${label}: ${parsed.rows.length} → ${(res.rows || []).length} rows (${res.durationMs}ms)`);
    }
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const [prev, ...rest] = history;
    setRawText(prev);
    setHistory(rest);
    setLastActionNote('Reverted last transformation');
  };

  const handleReset = () => {
    setHistory([]);
    setRawText(SAMPLE_SCRUBBER_CSV);
    setLastActionNote('Reset to sample dataset');
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setHistory((prev) => [rawText, ...prev].slice(0, 15));
        setRawText(reader.result);
        setLastActionNote(`Imported ${file.name}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const exportText = (fmt: 'csv' | 'tsv' | 'json' | 'md') => {
    if (fmt === 'csv') return serializeToCsv(parsed.headers, parsed.rows, ',');
    if (fmt === 'tsv') return serializeToCsv(parsed.headers, parsed.rows, '\t');
    if (fmt === 'json') return serializeToJson(parsed.rows);
    return serializeToMarkdownTable(parsed.headers, parsed.rows);
  };

  const handleCopy = async (fmt: 'csv' | 'tsv' | 'json' | 'md') => {
    await navigator.clipboard.writeText(exportText(fmt));
    setCopiedFmt(fmt);
    setTimeout(() => setCopiedFmt(null), 1500);
  };

  const handleDownload = (fmt: 'csv' | 'tsv' | 'json' | 'md') => {
    const content = exportText(fmt);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cleaned-sheet.${fmt}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Spreadsheet & CSV Scrubber
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Fix messy spreadsheets in one click—deduplicate, clean spaces, normalize casing, redact PII, and export to any format offline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.tsv,.json,.txt"
            onChange={handleFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import File</span>
          </button>
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Undo</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Sample</span>
          </button>
          <button
            type="button"
            onClick={() => onSendToDocFactory(serializeToCsv(parsed.headers, parsed.rows))}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send to Doc Factory</span>
          </button>
        </div>
      </div>

      {/* One-Click Automation Toolbar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            One-Click Cleanup Actions
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {lastActionNote}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              applyQuickStep('Trim & Collapse Spaces', {
                id: 'q1',
                type: 'trim_normalize',
                label: 'Trim',
                enabled: true,
                config: { collapseSpaces: true },
              })
            }
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Trim Spaces
          </button>
          <button
            type="button"
            onClick={() =>
              applyQuickStep('Deduplicate Rows', {
                id: 'q2',
                type: 'deduplicate',
                label: 'Deduplicate',
                enabled: true,
                config: { column: parsed.headers[0] || '__ALL__', ignoreCase: true },
              })
            }
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Remove Duplicates ({parsed.headers[0] || 'Row'})
          </button>
          <button
            type="button"
            onClick={() =>
              applyQuickStep('Drop Empty Rows', {
                id: 'q3',
                type: 'filter_rows',
                label: 'Drop Empty',
                enabled: true,
                config: { column: parsed.headers[1] || parsed.headers[0] || '', operator: 'not_empty', value: '', action: 'keep' },
              })
            }
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Drop Blank Names
          </button>
          <button
            type="button"
            onClick={() =>
              applyQuickStep('Title Case Names & Cities', {
                id: 'q4',
                type: 'format_case',
                label: 'Title Case',
                enabled: true,
                config: { column: parsed.headers[1] || '__ALL__', mode: 'title' },
              })
            }
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Fix Casing
          </button>
          <button
            type="button"
            onClick={() =>
              applyQuickStep('Redact PII', {
                id: 'q5',
                type: 'redact_pii',
                label: 'Redact PII',
                enabled: true,
                config: { column: '__ALL__', mode: 'all' },
              })
            }
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Mask Emails & Phones
          </button>
          <button
            type="button"
            onClick={() =>
              applyQuickStep('Stamp Row IDs', {
                id: 'q6',
                type: 'stamp_id',
                label: 'Stamp ID',
                enabled: true,
                config: { targetColumn: 'row_ref', prefix: 'REC-' },
              })
            }
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Add Reference IDs
          </button>
        </div>
      </div>

      {/* Split Raw Input + Live Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Raw Sheet Input ({parsed.detectedFormat.toUpperCase()})
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {parsed.rows.length} rows
            </span>
          </div>
          <textarea
            rows={16}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            spellCheck={false}
            aria-label="Raw CSV or JSON data"
            className="w-full p-4 font-mono text-xs leading-relaxed bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none"
          />
        </div>

        <div className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter rows..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['csv', 'tsv', 'json', 'md'] as const).map((fmt) => (
                <div key={fmt} className="inline-flex rounded-md border border-slate-200 dark:border-slate-700 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => handleCopy(fmt)}
                    className="px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedFmt === fmt ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    <span className="uppercase">{fmt}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(fmt)}
                    aria-label={`Download ${fmt.toUpperCase()}`}
                    className="px-1.5 py-1 border-l border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto max-h-[420px]">
            {filteredRows.length === 0 ? (
              <div className="px-6 py-16 text-center">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No matching rows</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Clear your search filter or paste CSV/JSON data on the left.
                </p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950 sticky top-0 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3 py-2.5 font-mono text-slate-400 w-10">#</th>
                    {parsed.headers.map((h) => (
                      <th key={h} className="px-3 py-2.5 font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredRows.slice(0, 250).map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 h-10">
                      <td className="px-3 py-2 font-mono tabular-nums text-slate-400">{idx + 1}</td>
                      {parsed.headers.map((h) => (
                        <td key={h} className="px-3 py-2 text-slate-800 dark:text-slate-200 font-mono tabular-nums whitespace-nowrap max-w-[220px] truncate">
                          {row[h]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
