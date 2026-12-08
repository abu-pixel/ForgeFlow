export type StudioModule =
  | 'pipelines'
  | 'scrubber'
  | 'documents'
  | 'text_privacy'
  | 'assets'
  | 'vault';

export type DataRow = Record<string, string>;

export type PipelineStepType =
  | 'trim_normalize'
  | 'deduplicate'
  | 'filter_rows'
  | 'format_case'
  | 'split_column'
  | 'merge_columns'
  | 'regex_extract'
  | 'find_replace'
  | 'compute_formula'
  | 'redact_pii'
  | 'sort_rows'
  | 'stamp_id'
  | 'render_template'
  | 'aggregate_group';

export interface PipelineStep {
  id: string;
  type: PipelineStepType;
  label: string;
  enabled: boolean;
  config: Record<string, string | boolean>;
}

export interface AutomationPipeline {
  id: string;
  name: string;
  category: 'Operations' | 'Outreach' | 'Finance' | 'Privacy' | 'E-Commerce';
  description: string;
  sampleInput: string;
  inputFormat: 'csv' | 'json' | 'lines';
  steps: PipelineStep[];
  outputFormat: 'csv' | 'json' | 'markdown' | 'rendered_text';
  updatedAt: number;
}

export type JobStatus = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';

export interface JobResultPayload {
  rows: DataRow[];
  headers: string[];
  renderedOutputs: string[];
  exportedText: string;
  format: string;
  stats: {
    inputRows: number;
    outputRows: number;
    stepsExecuted: number;
    durationMs: number;
    rowsPerSecond: number;
  };
}

export interface AutomationJob {
  id: string;
  title: string;
  module: StudioModule;
  status: JobStatus;
  progress: number; // 0 to 100
  workerThread: number;
  startedAt: number;
  finishedAt?: number;
  error?: string;
  result?: JobResultPayload;
}

export interface DocTemplatePreset {
  id: string;
  name: string;
  kind: 'invoice' | 'outreach' | 'contract' | 'report';
  subjectTemplate: string;
  bodyTemplate: string;
  sampleCsv: string;
  currency: string;
  taxRate: number;
}

export interface VaultSnapshot {
  id: string;
  name: string;
  kind: 'pipeline' | 'dataset' | 'template';
  encrypted: boolean;
  payload: string;
  createdAt: number;
  itemCount: number;
}
