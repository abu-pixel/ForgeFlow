import React, { useMemo, useRef, useState } from 'react';
import {
  Play,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Upload,
  Copy,
  Download,
  Save,
  Check,
  Layers,
} from 'lucide-react';
import {
  AutomationJob,
  AutomationPipeline,
  PipelineStep,
  PipelineStepType,
} from '../types/automation';
import { parseRawData } from '../lib/csvParser';

interface PipelineStudioProps {
  pipelines: AutomationPipeline[];
  selectedPipelineId: string;
  onSelectPipeline: (id: string) => void;
  onUpdatePipeline: (pipeline: AutomationPipeline) => void;
  onCreatePipeline: () => void;
  onSavePipeline: (pipeline: AutomationPipeline) => Promise<void>;
  onDeletePipeline: (id: string) => Promise<void>;
  onRunPipeline: (pipeline: AutomationPipeline, rawInput: string) => void;
  onRunAllPipelines: () => void;
  latestJob?: AutomationJob;
  concurrency: number;
}

const STEP_CATALOG: { type: PipelineStepType; label: string; summary: string; defaultConfig: Record<string, string | boolean> }[] = [
  { type: 'trim_normalize', label: 'Trim & Normalize Spaces', summary: 'Clean extra whitespace', defaultConfig: { collapseSpaces: true } },
  { type: 'deduplicate', label: 'Deduplicate Rows', summary: 'Remove repeated records', defaultConfig: { column: '__ALL__', ignoreCase: true } },
  { type: 'filter_rows', label: 'Filter Rows', summary: 'Keep or drop by rule', defaultConfig: { column: '', operator: 'not_empty', value: '', action: 'keep' } },
  { type: 'format_case', label: 'Format Text Case / Slug', summary: 'Title, upper, lower, slug', defaultConfig: { column: '__ALL__', mode: 'title' } },
  { type: 'split_column', label: 'Split Column', summary: 'Break 1 column into 2', defaultConfig: { sourceColumn: '', delimiter: ' ', firstTarget: 'part_1', secondTarget: 'part_2' } },
  { type: 'merge_columns', label: 'Merge Columns', summary: 'Combine using {{col}}', defaultConfig: { targetColumn: 'combined', pattern: '' } },
  { type: 'regex_extract', label: 'Regex Extract', summary: 'Pull pattern into column', defaultConfig: { sourceColumn: '', targetColumn: 'extracted', pattern: '(\\d+)' } },
  { type: 'find_replace', label: 'Find & Replace', summary: 'Plain or regex replace', defaultConfig: { column: '__ALL__', find: '', replace: '', useRegex: false } },
  { type: 'compute_formula', label: 'Calculate Math Formula', summary: 'Evaluate row math safely', defaultConfig: { targetColumn: 'total', formula: '0' } },
  { type: 'redact_pii', label: 'Redact Sensitive PII', summary: 'Mask emails, cards, SSNs', defaultConfig: { column: '__ALL__', mode: 'all' } },
  { type: 'sort_rows', label: 'Sort Rows', summary: 'Order text or numbers', defaultConfig: { column: '', direction: 'asc', numeric: false } },
  { type: 'stamp_id', label: 'Stamp Sequential IDs', summary: 'Add batch reference ID', defaultConfig: { targetColumn: 'batch_id', prefix: 'FF-' } },
  { type: 'aggregate_group', label: 'Group & Summarize', summary: 'Sum, avg, min, max, count', defaultConfig: { groupColumn: '', valueColumn: '', operation: 'sum' } },
  { type: 'render_template', label: 'Render Text Template', summary: 'Generate copy per row', defaultConfig: { targetColumn: 'output', template: 'Item #{{_index}}' } },
];

export const PipelineStudio: React.FC<PipelineStudioProps> = ({
  pipelines,
  selectedPipelineId,
  onSelectPipeline,
  onUpdatePipeline,
  onCreatePipeline,
  onSavePipeline,
  onDeletePipeline,
  onRunPipeline,
  onRunAllPipelines,
  latestJob,
  concurrency,
}) => {
  const active = pipelines.find((p) => p.id === selectedPipelineId) || pipelines[0];
  const [rawInput, setRawInput] = useState<string>(active?.sampleInput || '');
  const [lastPipelineId, setLastPipelineId] = useState<string>(active?.id || '');
  const [outputTab, setOutputTab] = useState<'table' | 'raw'>('table');
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [newStepType, setNewStepType] = useState<PipelineStepType>('trim_normalize');
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (active && active.id !== lastPipelineId) {
    setLastPipelineId(active.id);
    setRawInput(active.sampleInput);
  }

  const parsedInput = useMemo(() => parseRawData(rawInput), [rawInput]);

  if (!active) return null;

  const updateStep = (stepId: string, patch: Partial<PipelineStep>) => {
    onUpdatePipeline({
      ...active,
      updatedAt: Date.now(),
      steps: active.steps.map((s) => (s.id === stepId ? { ...s, ...patch } : s)),
    });
  };

  const updateStepConfig = (stepId: string, key: string, value: string | boolean) => {
    onUpdatePipeline({
      ...active,
      updatedAt: Date.now(),
      steps: active.steps.map((s) =>
        s.id === stepId ? { ...s, config: { ...s.config, [key]: value } } : s
      ),
    });
  };

  const moveStep = (index: number, dir: -1 | 1) => {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= active.steps.length) return;
    const copy = [...active.steps];
    const [removed] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, removed);
    onUpdatePipeline({ ...active, updatedAt: Date.now(), steps: copy });
  };

  const removeStep = (stepId: string) => {
    onUpdatePipeline({
      ...active,
      updatedAt: Date.now(),
      steps: active.steps.filter((s) => s.id !== stepId),
    });
  };

  const addStep = () => {
    const template = STEP_CATALOG.find((c) => c.type === newStepType)!;
    const defaultCol = parsedInput.headers[0] || '';
    const config = { ...template.defaultConfig };
    if ('column' in config && config.column === '') config.column = defaultCol;
    if ('sourceColumn' in config && config.sourceColumn === '') config.sourceColumn = defaultCol;
    if ('groupColumn' in config && config.groupColumn === '') config.groupColumn = defaultCol;
    if ('valueColumn' in config && config.valueColumn === '') config.valueColumn = parsedInput.headers[1] || defaultCol;

    const step: PipelineStep = {
      id: `step_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: template.type,
      label: template.label,
      enabled: true,
      config,
    };
    onUpdatePipeline({
      ...active,
      updatedAt: Date.now(),
      steps: [...active.steps, step],
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawInput(reader.result);
        onUpdatePipeline({ ...active, sampleInput: reader.result, updatedAt: Date.now() });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSave = async () => {
    await onSavePipeline({ ...active, sampleInput: rawInput, updatedAt: Date.now() });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleCopyOutput = async () => {
    if (!latestJob?.result?.exportedText) return;
    await navigator.clipboard.writeText(latestJob.result.exportedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleDownloadOutput = () => {
    if (!latestJob?.result) return;
    const ext = active.outputFormat === 'json' ? 'json' : active.outputFormat === 'markdown' ? 'md' : active.outputFormat === 'rendered_text' ? 'txt' : 'csv';
    const blob = new Blob([latestJob.result.exportedText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${active.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const result = latestJob?.result;

  return (
    <div className="space-y-6">
      {/* Intro & Recipe Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1 max-w-2xl">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Parallel Pipeline Studio
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Chain multi-step automations and execute them simultaneously across {concurrency} local Web Worker threads with zero cloud uploads.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onCreatePipeline}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Pipeline</span>
          </button>
          <button
            type="button"
            onClick={onRunAllPipelines}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>Run All ({pipelines.length}) Simultaneously</span>
          </button>
          <button
            type="button"
            onClick={() => onRunPipeline({ ...active, sampleInput: rawInput }, rawInput)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run This Pipeline</span>
          </button>
        </div>
      </div>

      {/* Pipeline Selector Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
        {pipelines.map((p) => {
          const isSelected = p.id === active.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPipeline(p.id)}
              className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                isSelected
                  ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {p.category} · {p.steps.filter((s) => s.enabled).length} active steps
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white line-clamp-1">
                {p.name}
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                {p.description}
              </p>
            </button>
          );
        })}
      </div>

      <datalist id="pipeline-col-list">
        {parsedInput.headers.map((h) => (
          <option key={h} value={h} />
        ))}
      </datalist>

      {/* Main 2-Column Workbench: Input + Steps */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Source Input & Metadata */}
        <section className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                1. Source Data Input
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {parsedInput.rows.length.toLocaleString()} rows · {parsedInput.headers.length} cols · {parsedInput.detectedFormat.toUpperCase()}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.tsv,.json,.txt,.log"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Load File</span>
              </button>
            </div>
          </div>

          <div className="p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Pipeline Name
                </label>
                <input
                  type="text"
                  value={active.name}
                  onChange={(e) => onUpdatePipeline({ ...active, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Output Format
                </label>
                <select
                  value={active.outputFormat}
                  onChange={(e) =>
                    onUpdatePipeline({
                      ...active,
                      outputFormat: e.target.value as AutomationPipeline['outputFormat'],
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="csv">Clean CSV</option>
                  <option value="json">Structured JSON</option>
                  <option value="markdown">Markdown Table</option>
                  <option value="rendered_text">Rendered Templates</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="pipeline-raw-input" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Paste CSV, TSV, JSON array, or raw lines
              </label>
              <textarea
                id="pipeline-raw-input"
                rows={13}
                value={rawInput}
                onChange={(e) => setRawInput(e.target.value)}
                spellCheck={false}
                placeholder="Paste CSV, JSON, or raw text lines here..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                {savedNotice ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Save className="w-3.5 h-3.5" />}
                <span>{savedNotice ? 'Saved Locally' : 'Save to Local DB'}</span>
              </button>

              {pipelines.length > 1 && (
                <button
                  type="button"
                  onClick={() => onDeletePipeline(active.id)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Pipeline</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Right: Step Builder */}
        <section className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                2. Automation Steps ({active.steps.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Steps execute sequentially in a dedicated background worker thread
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="Choose step to add"
                value={newStepType}
                onChange={(e) => setNewStepType(e.target.value as PipelineStepType)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              >
                {STEP_CATALOG.map((s) => (
                  <option key={s.type} value={s.type}>
                    {s.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={addStep}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 dark:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Step</span>
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[540px] overflow-y-auto">
            {active.steps.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  No steps configured yet
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Pick a transformation above and click Add Step to build your automation.
                </p>
              </div>
            ) : (
              active.steps.map((step, idx) => (
                <div
                  key={step.id}
                  className={`p-4 space-y-3 transition-opacity ${step.enabled ? '' : 'opacity-50'}`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={step.enabled}
                        onChange={(e) => updateStep(step.id, { enabled: e.target.checked })}
                        aria-label={`Enable ${step.label}`}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 cursor-pointer"
                      />
                      <span className="font-mono text-xs tabular-nums text-slate-400 shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <input
                        type="text"
                        value={step.label}
                        onChange={(e) => updateStep(step.id, { label: e.target.value })}
                        className="text-sm font-semibold text-slate-900 dark:text-white bg-transparent border-b border-transparent focus:border-blue-600 focus:outline-none truncate"
                      />
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveStep(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Move step up"
                        className="p-1.5 rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveStep(idx, 1)}
                        disabled={idx === active.steps.length - 1}
                        aria-label="Move step down"
                        className="p-1.5 rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeStep(step.id)}
                        aria-label="Remove step"
                        className="p-1.5 rounded text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Step-specific configuration fields */}
                  <StepConfigFields
                    step={step}
                    headers={parsedInput.headers}
                    onChange={(k, v) => updateStepConfig(step.id, k, v)}
                  />
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Live Output Inspector */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              3. Automation Output
            </h2>
            {result ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                {result.stats.inputRows.toLocaleString()} in → {result.stats.outputRows.toLocaleString()} out ·{' '}
                {result.stats.stepsExecuted} steps · {result.stats.durationMs}ms ·{' '}
                {result.stats.rowsPerSecond.toLocaleString()} rows/s
              </p>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Click Run This Pipeline to execute in a background worker thread
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setOutputTab('table')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  outputTab === 'table'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Table View
              </button>
              <button
                type="button"
                onClick={() => setOutputTab('raw')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  outputTab === 'raw'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Export Text
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopyOutput}
              disabled={!result}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadOutput}
              disabled={!result}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </button>
          </div>
        </div>

        {!result ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Ready to automate {parsedInput.rows.length.toLocaleString()} records
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Press Run This Pipeline above or Run Parallel Batch in the header to execute all workflows at once.
            </p>
          </div>
        ) : outputTab === 'raw' ? (
          <pre className="p-4 max-h-96 overflow-auto font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-950">
            {result.exportedText}
          </pre>
        ) : (
          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 sticky top-0 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-3 py-2.5 font-mono text-slate-400 w-10">#</th>
                  {result.headers.map((h) => (
                    <th key={h} className="px-3 py-2.5 font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {result.rows.slice(0, 200).map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2 font-mono tabular-nums text-slate-400">{idx + 1}</td>
                    {result.headers.map((h) => (
                      <td key={h} className="px-3 py-2 text-slate-800 dark:text-slate-200 max-w-xs truncate font-mono tabular-nums">
                        {row[h]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

interface StepConfigProps {
  step: PipelineStep;
  headers: string[];
  onChange: (key: string, value: string | boolean) => void;
}

const StepConfigFields: React.FC<StepConfigProps> = ({ step, headers, onChange }) => {
  const cfg = step.config;
  const colOptions = (includeAll: boolean) => (
    <>
      {includeAll && <option value="__ALL__">All Columns</option>}
      {headers.map((h) => (
        <option key={h} value={h}>
          {h}
        </option>
      ))}
    </>
  );

  const inputCls =
    'w-full rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100';

  switch (step.type) {
    case 'trim_normalize':
      return (
        <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <input
            type="checkbox"
            checked={cfg.collapseSpaces !== false}
            onChange={(e) => onChange('collapseSpaces', e.target.checked)}
            className="rounded border-slate-300"
          />
          <span>Collapse repeated inner spaces into single space</span>
        </label>
      );

    case 'deduplicate':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <select value={String(cfg.column || '__ALL__')} onChange={(e) => onChange('column', e.target.value)} className={inputCls}>
            {colOptions(true)}
          </select>
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={cfg.ignoreCase !== false}
              onChange={(e) => onChange('ignoreCase', e.target.checked)}
            />
            <span>Case-insensitive match</span>
          </label>
        </div>
      );

    case 'filter_rows':
      return (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <select value={String(cfg.action || 'keep')} onChange={(e) => onChange('action', e.target.value)} className={inputCls}>
            <option value="keep">Keep matching</option>
            <option value="drop">Drop matching</option>
          </select>
          <input
            type="text"
            placeholder="Column"
            value={String(cfg.column || '')}
            onChange={(e) => onChange('column', e.target.value)}
            list="pipeline-col-list"
            className={inputCls}
          />
          <select value={String(cfg.operator || 'not_empty')} onChange={(e) => onChange('operator', e.target.value)} className={inputCls}>
            <option value="not_empty">Is Not Empty</option>
            <option value="equals">Equals</option>
            <option value="contains">Contains</option>
            <option value="gt">Greater Than (&gt;)</option>
            <option value="lt">Less Than (&lt;)</option>
            <option value="regex">Matches Regex</option>
          </select>
          <input
            type="text"
            placeholder="Value"
            value={String(cfg.value || '')}
            onChange={(e) => onChange('value', e.target.value)}
            className={inputCls}
          />
        </div>
      );

    case 'format_case':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <select value={String(cfg.column || '__ALL__')} onChange={(e) => onChange('column', e.target.value)} className={inputCls}>
            {colOptions(true)}
          </select>
          <select value={String(cfg.mode || 'title')} onChange={(e) => onChange('mode', e.target.value)} className={inputCls}>
            <option value="title">Title Case</option>
            <option value="lower">lowercase</option>
            <option value="upper">UPPERCASE</option>
            <option value="slug">url-slug-format</option>
          </select>
        </div>
      );

    case 'split_column':
      return (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <input type="text" placeholder="Source col" value={String(cfg.sourceColumn || '')} onChange={(e) => onChange('sourceColumn', e.target.value)} className={inputCls} />
          <input type="text" placeholder="Delimiter" value={String(cfg.delimiter || ' ')} onChange={(e) => onChange('delimiter', e.target.value)} className={inputCls} />
          <input type="text" placeholder="First target" value={String(cfg.firstTarget || '')} onChange={(e) => onChange('firstTarget', e.target.value)} className={inputCls} />
          <input type="text" placeholder="Second target" value={String(cfg.secondTarget || '')} onChange={(e) => onChange('secondTarget', e.target.value)} className={inputCls} />
        </div>
      );

    case 'merge_columns':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input type="text" placeholder="Target column" value={String(cfg.targetColumn || '')} onChange={(e) => onChange('targetColumn', e.target.value)} className={inputCls} />
          <input
            type="text"
            placeholder="Pattern e.g. {{first}} {{last}}"
            value={String(cfg.pattern || '')}
            onChange={(e) => onChange('pattern', e.target.value)}
            className={`${inputCls} sm:col-span-2 font-mono`}
          />
        </div>
      );

    case 'regex_extract':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input type="text" placeholder="Source column" value={String(cfg.sourceColumn || '')} onChange={(e) => onChange('sourceColumn', e.target.value)} className={inputCls} />
          <input type="text" placeholder="Target column" value={String(cfg.targetColumn || '')} onChange={(e) => onChange('targetColumn', e.target.value)} className={inputCls} />
          <input type="text" placeholder="Regex e.g. TKT-(\d+)" value={String(cfg.pattern || '')} onChange={(e) => onChange('pattern', e.target.value)} className={`${inputCls} font-mono`} />
        </div>
      );

    case 'find_replace':
      return (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 items-center">
          <select value={String(cfg.column || '__ALL__')} onChange={(e) => onChange('column', e.target.value)} className={inputCls}>
            {colOptions(true)}
          </select>
          <input type="text" placeholder="Find" value={String(cfg.find || '')} onChange={(e) => onChange('find', e.target.value)} className={`${inputCls} font-mono`} />
          <input type="text" placeholder="Replace" value={String(cfg.replace || '')} onChange={(e) => onChange('replace', e.target.value)} className={`${inputCls} font-mono`} />
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            <input type="checkbox" checked={Boolean(cfg.useRegex)} onChange={(e) => onChange('useRegex', e.target.checked)} />
            <span>Regex</span>
          </label>
        </div>
      );

    case 'compute_formula':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input type="text" placeholder="Target column" value={String(cfg.targetColumn || '')} onChange={(e) => onChange('targetColumn', e.target.value)} className={inputCls} />
          <input
            type="text"
            placeholder="Formula e.g. hours * rate - discount"
            value={String(cfg.formula || '')}
            onChange={(e) => onChange('formula', e.target.value)}
            className={`${inputCls} sm:col-span-2 font-mono`}
          />
        </div>
      );

    case 'redact_pii':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <select value={String(cfg.column || '__ALL__')} onChange={(e) => onChange('column', e.target.value)} className={inputCls}>
            {colOptions(true)}
          </select>
          <select value={String(cfg.mode || 'all')} onChange={(e) => onChange('mode', e.target.value)} className={inputCls}>
            <option value="all">Mask All PII (Emails, Phones, Cards, SSNs, Keys)</option>
            <option value="emails">Emails Only</option>
            <option value="phones">Phones Only</option>
            <option value="cards_ssn">Cards & SSNs Only</option>
            <option value="keys">API Tokens & Secrets Only</option>
          </select>
        </div>
      );

    case 'sort_rows':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
          <input type="text" placeholder="Sort column" value={String(cfg.column || '')} onChange={(e) => onChange('column', e.target.value)} className={inputCls} />
          <select value={String(cfg.direction || 'asc')} onChange={(e) => onChange('direction', e.target.value)} className={inputCls}>
            <option value="asc">Ascending</option>
            <option value="desc">Descending</option>
          </select>
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <input type="checkbox" checked={Boolean(cfg.numeric)} onChange={(e) => onChange('numeric', e.target.checked)} />
            <span>Numeric Sort</span>
          </label>
        </div>
      );

    case 'stamp_id':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input type="text" placeholder="Target column" value={String(cfg.targetColumn || 'batch_id')} onChange={(e) => onChange('targetColumn', e.target.value)} className={inputCls} />
          <input type="text" placeholder="Prefix e.g. INV-2026-" value={String(cfg.prefix || 'FF-')} onChange={(e) => onChange('prefix', e.target.value)} className={`${inputCls} font-mono`} />
        </div>
      );

    case 'aggregate_group':
      return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input type="text" placeholder="Group by column" value={String(cfg.groupColumn || '')} onChange={(e) => onChange('groupColumn', e.target.value)} className={inputCls} />
          <input type="text" placeholder="Value column" value={String(cfg.valueColumn || '')} onChange={(e) => onChange('valueColumn', e.target.value)} className={inputCls} />
          <select value={String(cfg.operation || 'sum')} onChange={(e) => onChange('operation', e.target.value)} className={inputCls}>
            <option value="sum">Sum</option>
            <option value="avg">Average</option>
            <option value="min">Minimum</option>
            <option value="max">Maximum</option>
          </select>
        </div>
      );

    case 'render_template':
      return (
        <div className="space-y-2">
          <input type="text" placeholder="Target column" value={String(cfg.targetColumn || 'rendered_output')} onChange={(e) => onChange('targetColumn', e.target.value)} className={inputCls} />
          <textarea
            rows={2}
            placeholder="Use {{column_name}} placeholders..."
            value={String(cfg.template || '')}
            onChange={(e) => onChange('template', e.target.value)}
            className={`${inputCls} font-mono`}
          />
        </div>
      );
  }
};
