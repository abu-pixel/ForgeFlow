import React, { useState } from 'react';
import {
  Workflow,
  Table2,
  FileText,
  ShieldCheck,
  Images,
  Lock,
  Layers,
  Sun,
  Moon,
  Menu,
  X,
  WifiOff,
} from 'lucide-react';
import { StudioModule } from '../types/automation';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { PWAInstallButton } from './PWAInstallButton';

interface LayoutShellProps {
  activeModule: StudioModule;
  onSelectModule: (mod: StudioModule) => void;
  darkMode: boolean;
  onToggleDark: () => void;
  activeJobCount: number;
  totalCompletedJobs: number;
  onOpenQueue: () => void;
  onRunAllParallel: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: StudioModule; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'pipelines', label: 'Pipeline Studio', icon: Workflow },
  { id: 'scrubber', label: 'Sheet Scrubber', icon: Table2 },
  { id: 'documents', label: 'Doc & Invoice Pack', icon: FileText },
  { id: 'text_privacy', label: 'Text & PII Shield', icon: ShieldCheck },
  { id: 'assets', label: 'Asset Batch Studio', icon: Images },
  { id: 'vault', label: 'Local Vault', icon: Lock },
];

const MODULE_TITLES: Record<StudioModule, string> = {
  pipelines: 'Workspace / Parallel Pipeline Studio',
  scrubber: 'Workspace / Spreadsheet & CSV Scrubber',
  documents: 'Workspace / Document & Invoice Factory',
  text_privacy: 'Workspace / Text Extractor & PII Shield',
  assets: 'Workspace / Offline Asset Batch Studio',
  vault: 'Workspace / Encrypted Local Vault',
};

export const LayoutShell: React.FC<LayoutShellProps> = ({
  activeModule,
  onSelectModule,
  darkMode,
  onToggleDark,
  activeJobCount,
  totalCompletedJobs,
  onOpenQueue,
  onRunAllParallel,
  children,
}) => {
  const isOnline = useOnlineStatus();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="px-5 h-16 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectModule('pipelines');
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
        >
          ForgeFlow
        </a>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Automation modules">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeModule === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectModule(item.id);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
        <button
          type="button"
          onClick={() => {
            onOpenQueue();
            setMobileNavOpen(false);
          }}
          className="w-full flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 whitespace-nowrap">
            <Layers className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>Task Queue</span>
          </span>
          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {activeJobCount > 0 ? `${activeJobCount} active` : `${totalCompletedJobs} done`}
          </span>
        </button>

        <PWAInstallButton />

        <div className="flex items-center justify-between pt-1">
          <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {isOnline ? 'Local · Zero Cloud' : 'Offline Ready'}
          </span>
          <button
            type="button"
            onClick={onToggleDark}
            aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 no-print">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex bg-slate-950/50 no-print">
          <aside className="w-64 h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
            {sidebarContent}
          </aside>
          <div className="flex-1" onClick={() => setMobileNavOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Strict 3-Zone Top Bar Contract */}
        <header className="sticky top-0 z-30 h-16 px-4 lg:px-8 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm flex items-center justify-between gap-8 no-print">
          {/* Zone 1: Single-line breadcrumb / title */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="text-sm font-semibold text-slate-900 dark:text-white truncate whitespace-nowrap">
              {MODULE_TITLES[activeModule]}
            </span>
          </div>

          {/* Zone 2: Concise single-line quick navigation links */}
          <nav className="hidden xl:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300" aria-label="Quick module switch">
            <button
              type="button"
              onClick={() => onSelectModule('pipelines')}
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeModule === 'pipelines' ? 'text-blue-600 dark:text-blue-400 underline underline-offset-4' : ''
              }`}
            >
              Pipelines
            </button>
            <button
              type="button"
              onClick={() => onSelectModule('scrubber')}
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeModule === 'scrubber' ? 'text-blue-600 dark:text-blue-400 underline underline-offset-4' : ''
              }`}
            >
              Scrubber
            </button>
            <button
              type="button"
              onClick={() => onSelectModule('documents')}
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeModule === 'documents' ? 'text-blue-600 dark:text-blue-400 underline underline-offset-4' : ''
              }`}
            >
              Invoices
            </button>
            <button
              type="button"
              onClick={() => onSelectModule('text_privacy')}
              className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeModule === 'text_privacy' ? 'text-blue-600 dark:text-blue-400 underline underline-offset-4' : ''
              }`}
            >
              PII Shield
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={onRunAllParallel}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              Run Parallel Batch
            </button>
          </div>
        </header>

        {!isOnline && (
          <div className="px-4 lg:px-8 py-2 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-900 flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-200 no-print">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>Offline Mode Active — All automation engines, Web Workers, and local storage continue running seamlessly.</span>
          </div>
        )}

        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
