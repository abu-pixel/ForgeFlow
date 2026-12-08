import { useEffect, useMemo, useState } from 'react';
import {
  AutomationJob,
  AutomationPipeline,
  StudioModule,
  VaultSnapshot,
} from './types/automation';
import { STARTER_PIPELINES } from './lib/presets';
import { parseRawData } from './lib/csvParser';
import { workerPool } from './lib/workerPool';
import {
  deletePipelineFromDB,
  deleteVaultItem,
  loadSavedPipelines,
  loadVaultItems,
  savePipelineToDB,
  saveVaultItem,
} from './lib/storage';
import { LayoutShell } from './components/LayoutShell';
import { PipelineStudio } from './components/PipelineStudio';
import { DataScrubber } from './components/DataScrubber';
import { DocFactory } from './components/DocFactory';
import { TextRegexShield } from './components/TextRegexShield';
import { AssetBatchStudio } from './components/AssetBatchStudio';
import { LocalVaultView } from './components/LocalVaultView';
import { TaskQueuePanel } from './components/TaskQueuePanel';

export default function App() {
  const [activeModule, setActiveModule] = useState<StudioModule>('pipelines');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('forgeflow_theme') === 'dark';
  });

  const [pipelines, setPipelines] = useState<AutomationPipeline[]>(STARTER_PIPELINES);
  const [selectedPipelineId, setSelectedPipelineId] = useState<string>(STARTER_PIPELINES[0].id);
  const [vaultItems, setVaultItems] = useState<VaultSnapshot[]>([]);
  const [jobs, setJobs] = useState<AutomationJob[]>([]);
  const [concurrency, setConcurrency] = useState<number>(() => workerPool.getConcurrency());
  const [queueOpen, setQueueOpen] = useState(false);
  const [latestPipelineJobId, setLatestPipelineJobId] = useState<string | null>(null);
  const [docExternalCsv, setDocExternalCsv] = useState<string | undefined>(undefined);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('forgeflow_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('forgeflow_theme', 'light');
    }
  }, [darkMode]);

  // Hydrate saved pipelines and vault items from local IndexedDB
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [savedPipelines, savedVault] = await Promise.all([
        loadSavedPipelines(),
        loadVaultItems(),
      ]);
      if (!mounted) return;
      if (savedPipelines.length > 0) {
        const mergedMap = new Map<string, AutomationPipeline>();
        STARTER_PIPELINES.forEach((p) => mergedMap.set(p.id, p));
        savedPipelines.forEach((p) => mergedMap.set(p.id, p));
        setPipelines(Array.from(mergedMap.values()));
      }
      if (savedVault.length > 0) {
        setVaultItems(savedVault.sort((a, b) => b.createdAt - a.createdAt));
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Subscribe to parallel Web Worker pool
  useEffect(() => {
    return workerPool.subscribe((nextJobs) => {
      setJobs(nextJobs);
    });
  }, []);

  const handleConcurrencyChange = (threads: number) => {
    setConcurrency(threads);
    workerPool.setConcurrency(threads);
  };

  const handleUpdatePipeline = (updated: AutomationPipeline) => {
    setPipelines((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleCreatePipeline = () => {
    const created: AutomationPipeline = {
      id: `custom_${Date.now()}`,
      name: `Custom Automation ${pipelines.length + 1}`,
      category: 'Operations',
      description: 'Custom multi-step local automation pipeline.',
      inputFormat: 'csv',
      outputFormat: 'csv',
      updatedAt: Date.now(),
      sampleInput: `name,email,amount\n  alex rivera ,alex@example.com,250\n  alex rivera ,alex@example.com,250\nsamira patel,samira@studio.io,480`,
      steps: [
        {
          id: `st_${Date.now()}_1`,
          type: 'trim_normalize',
          label: 'Trim & Normalize Whitespace',
          enabled: true,
          config: { collapseSpaces: true },
        },
        {
          id: `st_${Date.now()}_2`,
          type: 'deduplicate',
          label: 'Deduplicate Rows',
          enabled: true,
          config: { column: 'email', ignoreCase: true },
        },
      ],
    };
    setPipelines((prev) => [created, ...prev]);
    setSelectedPipelineId(created.id);
  };

  const handleSavePipeline = async (pipeline: AutomationPipeline) => {
    handleUpdatePipeline(pipeline);
    await savePipelineToDB(pipeline);
  };

  const handleDeletePipeline = async (id: string) => {
    const next = pipelines.filter((p) => p.id !== id);
    if (next.length === 0) return;
    setPipelines(next);
    if (selectedPipelineId === id) {
      setSelectedPipelineId(next[0].id);
    }
    await deletePipelineFromDB(id);
  };

  const handleRunPipeline = (pipeline: AutomationPipeline, rawInput: string) => {
    const parsed = parseRawData(rawInput);
    const jobId = workerPool.enqueue({
      title: pipeline.name,
      module: 'pipelines',
      rows: parsed.rows,
      headers: parsed.headers,
      steps: pipeline.steps,
      outputFormat: pipeline.outputFormat,
    });
    setLatestPipelineJobId(jobId);
  };

  const handleRunAllPipelines = () => {
    const ids = workerPool.enqueueBatch(
      pipelines.map((p) => {
        const parsed = parseRawData(p.sampleInput);
        return {
          title: p.name,
          module: 'pipelines',
          rows: parsed.rows,
          headers: parsed.headers,
          steps: p.steps,
          outputFormat: p.outputFormat,
        };
      })
    );
    if (ids[0]) setLatestPipelineJobId(ids[0]);
    setQueueOpen(true);
  };

  const handleSaveVaultItem = async (item: VaultSnapshot) => {
    await saveVaultItem(item);
    setVaultItems((prev) => [item, ...prev.filter((i) => i.id !== item.id)]);
  };

  const handleDeleteVaultItem = async (id: string) => {
    await deleteVaultItem(id);
    setVaultItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handleImportWorkspace = async (importedPipelines: AutomationPipeline[]) => {
    for (const p of importedPipelines) {
      await savePipelineToDB(p);
    }
    const mergedMap = new Map<string, AutomationPipeline>();
    pipelines.forEach((p) => mergedMap.set(p.id, p));
    importedPipelines.forEach((p) => mergedMap.set(p.id, p));
    setPipelines(Array.from(mergedMap.values()));
  };

  const latestJob = useMemo(
    () => jobs.find((j) => j.id === latestPipelineJobId) || jobs.find((j) => j.status === 'completed'),
    [jobs, latestPipelineJobId]
  );

  const activeJobCount = jobs.filter((j) => j.status === 'running' || j.status === 'queued').length;
  const totalCompletedJobs = jobs.filter((j) => j.status === 'completed').length;

  return (
    <>
      <LayoutShell
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((d) => !d)}
        activeJobCount={activeJobCount}
        totalCompletedJobs={totalCompletedJobs}
        onOpenQueue={() => setQueueOpen(true)}
        onRunAllParallel={handleRunAllPipelines}
      >
        {activeModule === 'pipelines' && (
          <PipelineStudio
            pipelines={pipelines}
            selectedPipelineId={selectedPipelineId}
            onSelectPipeline={setSelectedPipelineId}
            onUpdatePipeline={handleUpdatePipeline}
            onCreatePipeline={handleCreatePipeline}
            onSavePipeline={handleSavePipeline}
            onDeletePipeline={handleDeletePipeline}
            onRunPipeline={handleRunPipeline}
            onRunAllPipelines={handleRunAllPipelines}
            latestJob={latestJob}
            concurrency={concurrency}
          />
        )}

        {activeModule === 'scrubber' && (
          <DataScrubber
            onSendToDocFactory={(csv) => {
              setDocExternalCsv(csv);
              setActiveModule('documents');
            }}
          />
        )}

        {activeModule === 'documents' && <DocFactory externalCsv={docExternalCsv} />}

        {activeModule === 'text_privacy' && <TextRegexShield />}

        {activeModule === 'assets' && <AssetBatchStudio />}

        {activeModule === 'vault' && (
          <LocalVaultView
            pipelines={pipelines}
            vaultItems={vaultItems}
            onSaveVaultItem={handleSaveVaultItem}
            onDeleteVaultItem={handleDeleteVaultItem}
            onImportWorkspace={handleImportWorkspace}
          />
        )}
      </LayoutShell>

      <TaskQueuePanel
        open={queueOpen}
        onClose={() => setQueueOpen(false)}
        jobs={jobs}
        concurrency={concurrency}
        onConcurrencyChange={handleConcurrencyChange}
        onCancelJob={(id) => workerPool.cancelJob(id)}
        onClearCompleted={() => workerPool.clearCompleted()}
        onInspectResult={(job) => {
          setLatestPipelineJobId(job.id);
          setActiveModule('pipelines');
          setQueueOpen(false);
        }}
      />
    </>
  );
}
