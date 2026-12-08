import { AutomationJob, DataRow, PipelineStep, StudioModule } from '../types/automation';
import { executePipelineSync, WorkerRequest, WorkerResponse } from '../workers/automation.worker';

export interface EnqueueJobOptions {
  title: string;
  module: StudioModule;
  rows: DataRow[];
  headers: string[];
  steps: PipelineStep[];
  outputFormat: 'csv' | 'json' | 'markdown' | 'rendered_text';
}

type JobListener = (jobs: AutomationJob[]) => void;

class ParallelWorkerPool {
  private maxConcurrency: number;
  private jobs: AutomationJob[] = [];
  private listeners = new Set<JobListener>();
  private queue: { jobId: string; request: WorkerRequest }[] = [];
  private activeWorkers = new Map<string, Worker>();
  private threadCounter = 0;

  constructor() {
    const hw = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 4;
    this.maxConcurrency = Math.min(8, Math.max(2, hw));
  }

  public getConcurrency(): number {
    return this.maxConcurrency;
  }

  public setConcurrency(threads: number): void {
    this.maxConcurrency = Math.min(8, Math.max(1, threads));
    this.drainQueue();
  }

  public subscribe(listener: JobListener): () => void {
    this.listeners.add(listener);
    listener([...this.jobs]);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snapshot = [...this.jobs];
    this.listeners.forEach((fn) => fn(snapshot));
  }

  public enqueue(opts: EnqueueJobOptions): string {
    const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const job: AutomationJob = {
      id: jobId,
      title: opts.title,
      module: opts.module,
      status: 'queued',
      progress: 0,
      workerThread: (this.threadCounter++ % this.maxConcurrency) + 1,
      startedAt: Date.now(),
    };

    this.jobs = [job, ...this.jobs].slice(0, 40);
    this.queue.push({
      jobId,
      request: {
        jobId,
        rows: opts.rows,
        headers: opts.headers,
        steps: opts.steps,
        outputFormat: opts.outputFormat,
      },
    });
    this.emit();
    this.drainQueue();
    return jobId;
  }

  public enqueueBatch(items: EnqueueJobOptions[]): string[] {
    return items.map((item) => this.enqueue(item));
  }

  public cancelJob(jobId: string): void {
    this.queue = this.queue.filter((q) => q.jobId !== jobId);
    const worker = this.activeWorkers.get(jobId);
    if (worker) {
      worker.terminate();
      this.activeWorkers.delete(jobId);
    }
    this.jobs = this.jobs.map((j) =>
      j.id === jobId && (j.status === 'queued' || j.status === 'running')
        ? { ...j, status: 'cancelled', finishedAt: Date.now() }
        : j
    );
    this.emit();
    this.drainQueue();
  }

  public clearCompleted(): void {
    this.jobs = this.jobs.filter((j) => j.status === 'queued' || j.status === 'running');
    this.emit();
  }

  private drainQueue(): void {
    while (this.activeWorkers.size < this.maxConcurrency && this.queue.length > 0) {
      const next = this.queue.shift()!;
      this.runJob(next.jobId, next.request);
    }
  }

  private runJob(jobId: string, request: WorkerRequest): void {
    this.updateJob(jobId, { status: 'running', progress: 8 });

    // Use real parallel Web Worker when supported
    if (typeof Worker !== 'undefined') {
      try {
        const worker = new Worker(new URL('../workers/automation.worker.ts', import.meta.url), {
          type: 'module',
        });
        this.activeWorkers.set(jobId, worker);

        worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
          const msg = e.data;
          if (msg.type === 'progress') {
            this.updateJob(jobId, { progress: msg.progress ?? 50 });
          } else if (msg.type === 'complete') {
            const durationMs = msg.durationMs ?? 1;
            const outRows = msg.rows ?? [];
            this.updateJob(jobId, {
              status: 'completed',
              progress: 100,
              finishedAt: Date.now(),
              result: {
                rows: outRows,
                headers: msg.headers ?? [],
                renderedOutputs: msg.renderedOutputs ?? [],
                exportedText: msg.exportedText ?? '',
                format: request.outputFormat,
                stats: {
                  inputRows: request.rows.length,
                  outputRows: outRows.length,
                  stepsExecuted: msg.stepsExecuted ?? 0,
                  durationMs,
                  rowsPerSecond: Math.round((request.rows.length / Math.max(durationMs, 1)) * 1000),
                },
              },
            });
            worker.terminate();
            this.activeWorkers.delete(jobId);
            this.drainQueue();
          } else if (msg.type === 'error') {
            this.updateJob(jobId, {
              status: 'failed',
              finishedAt: Date.now(),
              error: msg.error || 'Execution error',
            });
            worker.terminate();
            this.activeWorkers.delete(jobId);
            this.drainQueue();
          }
        };

        worker.onerror = () => {
          worker.terminate();
          this.activeWorkers.delete(jobId);
          this.fallbackSync(jobId, request);
        };

        worker.postMessage(request);
        return;
      } catch {
        this.fallbackSync(jobId, request);
        return;
      }
    }

    this.fallbackSync(jobId, request);
  }

  private fallbackSync(jobId: string, request: WorkerRequest): void {
    setTimeout(() => {
      try {
        const res = executePipelineSync(request);
        const durationMs = res.durationMs ?? 1;
        const outRows = res.rows ?? [];
        this.updateJob(jobId, {
          status: 'completed',
          progress: 100,
          finishedAt: Date.now(),
          result: {
            rows: outRows,
            headers: res.headers ?? [],
            renderedOutputs: res.renderedOutputs ?? [],
            exportedText: res.exportedText ?? '',
            format: request.outputFormat,
            stats: {
              inputRows: request.rows.length,
              outputRows: outRows.length,
              stepsExecuted: res.stepsExecuted ?? 0,
              durationMs,
              rowsPerSecond: Math.round((request.rows.length / Math.max(durationMs, 1)) * 1000),
            },
          },
        });
      } catch (err) {
        this.updateJob(jobId, {
          status: 'failed',
          finishedAt: Date.now(),
          error: err instanceof Error ? err.message : 'Failed',
        });
      }
      this.drainQueue();
    }, 10);
  }

  private updateJob(jobId: string, patch: Partial<AutomationJob>): void {
    this.jobs = this.jobs.map((j) => (j.id === jobId ? { ...j, ...patch } : j));
    this.emit();
  }
}

export const workerPool = new ParallelWorkerPool();
