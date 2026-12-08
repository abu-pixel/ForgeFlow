import React, { useMemo, useState } from 'react';
import { Copy, Check, Download, ShieldAlert, ListFilter } from 'lucide-react';
import { SAMPLE_TEXT_PII } from '../lib/presets';

type EntityKind = 'emails' | 'urls' | 'phones' | 'amounts' | 'dates' | 'ips' | 'custom';

const ENTITY_PATTERNS: Record<Exclude<EntityKind, 'custom'>, { label: string; regex: RegExp }> = {
  emails: { label: 'Emails', regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g },
  urls: { label: 'URLs', regex: /https?:\/\/[^\s<>"{}|\\^`[\]]+/g },
  phones: { label: 'Phone Numbers', regex: /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}/g },
  amounts: { label: 'Currency ($/€)', regex: /[$€£]\s?\d{1,3}(?:,\d{3})*(?:\.\d{2})?/g },
  dates: { label: 'ISO Dates', regex: /\b\d{4}-\d{2}-\d{2}\b/g },
  ips: { label: 'IPv4 Addresses', regex: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g },
};

export const TextRegexShield: React.FC = () => {
  const [sourceText, setSourceText] = useState(SAMPLE_TEXT_PII);
  const [mode, setMode] = useState<'extract' | 'redact' | 'lines'>('extract');
  const [entityKind, setEntityKind] = useState<EntityKind>('emails');
  const [customRegex, setCustomRegex] = useState('\\bTKT-\\d+\\b');
  const [dedupeExtracted, setDedupeExtracted] = useState(true);

  const [redactOpts, setRedactOpts] = useState({
    emails: true,
    phones: true,
    cards: true,
    ssn: true,
    keys: true,
    ips: true,
  });

  const [prefix, setPrefix] = useState('');
  const [suffix, setSuffix] = useState('');
  const [copied, setCopied] = useState(false);

  const extractedItems = useMemo(() => {
    let rx: RegExp | null = null;
    if (entityKind === 'custom') {
      try {
        rx = customRegex ? new RegExp(customRegex, 'g') : null;
      } catch {
        rx = null;
      }
    } else {
      rx = new RegExp(ENTITY_PATTERNS[entityKind].regex.source, 'g');
    }
    if (!rx) return [];
    const matches = sourceText.match(rx) || [];
    return dedupeExtracted ? Array.from(new Set(matches)) : matches;
  }, [sourceText, entityKind, customRegex, dedupeExtracted]);

  const redactedText = useMemo(() => {
    let out = sourceText;
    if (redactOpts.emails) {
      out = out.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[REDACTED_EMAIL]');
    }
    if (redactOpts.phones) {
      out = out.replace(/(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}/g, '[REDACTED_PHONE]');
    }
    if (redactOpts.ssn) {
      out = out.replace(/\b\d{3}-\d{2}-\d{4}\b/g, '[REDACTED_SSN]');
    }
    if (redactOpts.cards) {
      out = out.replace(/\b(?:\d[ -]*?){13,16}\b/g, '[REDACTED_CARD]');
    }
    if (redactOpts.keys) {
      out = out.replace(/\b(?:sk|pk|api|tok|ghp|AIza)[_-]?[A-Za-z0-9_-]{12,}\b/g, '[REDACTED_TOKEN]');
    }
    if (redactOpts.ips) {
      out = out.replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[REDACTED_IP]');
    }
    return out;
  }, [sourceText, redactOpts]);

  const applyLineTransform = (op: 'dedupe' | 'sort_asc' | 'sort_desc' | 'strip_empty' | 'trim' | 'wrap') => {
    let lines = sourceText.split(/\r?\n/);
    if (op === 'trim') lines = lines.map((l) => l.trim());
    else if (op === 'strip_empty') lines = lines.filter((l) => l.trim().length > 0);
    else if (op === 'dedupe') lines = Array.from(new Set(lines));
    else if (op === 'sort_asc') lines = [...lines].sort((a, b) => a.localeCompare(b));
    else if (op === 'sort_desc') lines = [...lines].sort((a, b) => b.localeCompare(a));
    else if (op === 'wrap') lines = lines.map((l) => `${prefix}${l}${suffix}`);
    setSourceText(lines.join('\n'));
  };

  const currentOutput = mode === 'extract' ? extractedItems.join('\n') : redactedText;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(currentOutput);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDownload = () => {
    const blob = new Blob([currentOutput], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = mode === 'extract' ? `extracted-${entityKind}.txt` : 'redacted-clean.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Text Extractor & PII Privacy Shield
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Pull structured emails, URLs, amounts, and phones from messy text—or strip sensitive PII before sharing files externally.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => setMode('extract')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
              mode === 'extract' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Entity Extractor
          </button>
          <button
            type="button"
            onClick={() => setMode('redact')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
              mode === 'redact' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            PII Redactor
          </button>
          <button
            type="button"
            onClick={() => setMode('lines')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
              mode === 'lines' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Bulk Line Tools
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Source Text Input */}
        <div className="xl:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Source Text / Logs / Email Dump
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {sourceText.split(/\r?\n/).length} lines · {sourceText.length.toLocaleString()} chars
            </span>
          </div>
          <textarea
            rows={18}
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            spellCheck={false}
            className="w-full p-4 font-mono text-xs leading-relaxed bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none"
          />
        </div>

        {/* Right Controls & Output */}
        <div className="xl:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {mode === 'extract' && <ListFilter className="w-4 h-4 text-blue-600" />}
              {mode === 'redact' && <ShieldAlert className="w-4 h-4 text-blue-600" />}
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {mode === 'extract'
                  ? `Extracted Matches (${extractedItems.length})`
                  : mode === 'redact'
                  ? 'Sanitized Safe Output'
                  : 'Line Operations (Edits Source Directly)'}
              </span>
            </div>

            {mode !== 'lines' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Save</span>
                </button>
              </div>
            )}
          </div>

          {mode === 'extract' && (
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50/50 dark:bg-slate-950/40">
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(ENTITY_PATTERNS) as Exclude<EntityKind, 'custom'>[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setEntityKind(k)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                      entityKind === k
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900'
                    }`}
                  >
                    {ENTITY_PATTERNS[k].label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setEntityKind('custom')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                    entityKind === 'custom'
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900'
                  }`}
                >
                  Custom Regex
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                {entityKind === 'custom' && (
                  <input
                    type="text"
                    value={customRegex}
                    onChange={(e) => setCustomRegex(e.target.value)}
                    placeholder="Enter regex pattern..."
                    className="flex-1 min-w-[200px] rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono text-xs"
                  />
                )}
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={dedupeExtracted}
                    onChange={(e) => setDedupeExtracted(e.target.checked)}
                  />
                  <span>Deduplicate matches</span>
                </label>
              </div>
            </div>
          )}

          {mode === 'redact' && (
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {(
                [
                  ['emails', 'Mask Emails'],
                  ['phones', 'Mask Phones'],
                  ['cards', 'Mask Card Numbers'],
                  ['ssn', 'Mask SSNs'],
                  ['keys', 'Mask API Tokens'],
                  ['ips', 'Mask IPv4s'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={redactOpts[key]}
                    onChange={(e) => setRedactOpts((prev) => ({ ...prev, [key]: e.target.checked }))}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          )}

          {mode === 'lines' ? (
            <div className="p-5 space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => applyLineTransform('dedupe')}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Deduplicate Lines
                </button>
                <button
                  type="button"
                  onClick={() => applyLineTransform('strip_empty')}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Remove Empty Lines
                </button>
                <button
                  type="button"
                  onClick={() => applyLineTransform('trim')}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Trim Each Line
                </button>
                <button
                  type="button"
                  onClick={() => applyLineTransform('sort_asc')}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Sort A → Z
                </button>
                <button
                  type="button"
                  onClick={() => applyLineTransform('sort_desc')}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Sort Z → A
                </button>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Wrap Every Line with Prefix / Suffix
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Prefix e.g. '- '"
                    value={prefix}
                    onChange={(e) => setPrefix(e.target.value)}
                    className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 font-mono text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Suffix e.g. ','"
                    value={suffix}
                    onChange={(e) => setSuffix(e.target.value)}
                    className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => applyLineTransform('wrap')}
                    className="rounded-md bg-slate-900 dark:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 cursor-pointer"
                  >
                    Apply Wrap
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <pre className="p-4 min-h-[340px] max-h-[440px] overflow-auto font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-950 whitespace-pre-wrap">
              {currentOutput || 'No matches found for current pattern.'}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
};
