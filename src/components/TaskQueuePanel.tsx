import React from 'react';
import { X, Download, Ban, Trash2, CheckCircle2, AlertCircle, Loader2, Clock } from 'lucide-react';
import { AutomationJob } from '../types/automation';

interface TaskQueuePanelProps {
  open: boolean;
  onClose: () => void;
  jobs: AutomationJob[];
  concurrency: number;
  onConcurrencyChange: (threads: number) => void;
  onCancelJob: (id: string) => void;
  onClearCompleted: () => void;
  onInspectResult: (job: AutomationJob) => void;
}

export const TaskQueuePanel: React.FC<TaskQueuePanelProps> = ({
  open,
  onClose,
  jobs,
  concurrency,
  onConcurrencyChange,
  onCancelJob,
  onClearCompleted,
  onInspectResult,
}) => {
  if (!open) return null;

  const runningCount = jobs.filter((j) => j.status === 'running').length;
  const queuedCount = jobs.filter((j) => j.status === 'queued').length;
  const completedCount = jobs.filter((j) => j.status === 'completed').length;

  const downloadJobOutput = (job: AutomationJob) => {
    if (!job.result) return;
    const ext = job.result.format === 'json' ? 'json' : job.result.format === 'markdown' ? 'md' : 'csv';
    const blob = new Blob([job.result.exportedText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${job.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 no-print">
      <div className="w-full max-w-lg h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Parallel Task Queue
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
              {runningCount} running · {queuedCount} queued · {completedCount} finished
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close task queue"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <label htmlFor="worker-threads-select" className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
              Simultaneous Workers
            </label>
            <select
              id="worker-threads-select"
              value={concurrency}
              onChange={(e) => onConcurrencyChange(Number(e.target.value))}
              className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
            >
              {[1, 2, 4, 6, 8].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'Thread' : 'Threads'}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onClearCompleted}
            disabled={completedCount === 0}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Finished</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
          {jobs.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No parallel tasks queued yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                Run any pipeline or launch multiple automations simultaneously to monitor worker throughput here.
              </p>
            </div>
          ) : (
            jobs.map((job) => (
              <div key={job.id} className="px-6 py-4 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {job.status === 'running' && <Loader2 className="w-4 h-4 text-blue-600 animate-spin shrink-0" />}
                      {job.status === 'queued' && <Clock className="w-4 h-4 text-amber-600 shrink-0" />}
                      {job.status === 'completed' && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                      {(job.status === 'failed' || job.status === 'cancelled') && (
                        <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                      )}
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {job.title}
                      </p>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      Worker #{job.workerThread} · {job.status.charAt(0).toUpperCase() + job.status.slice(1)}
                      {job.result && (
                        <>
                          {' '}· {job.result.stats.outputRows.toLocaleString()} rows · {job.result.stats.durationMs}ms ·{' '}
                          {job.result.stats.rowsPerSecond.toLocaleString()} rows/s
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {(job.status === 'queued' || job.status === 'running') && (
                      <button
                        type="button"
                        onClick={() => onCancelJob(job.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Ban className="w-3 h-3" />
                        <span>Cancel</span>
                      </button>
                    )}
                    {job.status === 'completed' && job.result && (
                      <>
                        <button
                          type="button"
                          onClick={() => onInspectResult(job)}
                          className="rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          Inspect
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadJobOutput(job)}
                          aria-label="Download job output"
                          className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer"
                        >
                          <Download className="w-3 h-3" />
                          <span>Save</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {(job.status === 'running' || job.status === 'queued') && (
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-blue-600 transition-all duration-150"
                      style={{ width: `${job.progress}%` }}
                    />
                  </div>
                )}

                {job.error && (
                  <p className="text-xs text-red-600 dark:text-red-400">{job.error}</p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
