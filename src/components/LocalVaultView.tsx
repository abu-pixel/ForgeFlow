import React, { useRef, useState } from 'react';
import { Lock, Unlock, Download, Upload, Trash2, Plus, KeyRound } from 'lucide-react';
import { AutomationPipeline, VaultSnapshot } from '../types/automation';
import { decryptLocalText, encryptLocalText } from '../lib/storage';

interface LocalVaultViewProps {
  pipelines: AutomationPipeline[];
  vaultItems: VaultSnapshot[];
  onSaveVaultItem: (item: VaultSnapshot) => Promise<void>;
  onDeleteVaultItem: (id: string) => Promise<void>;
  onImportWorkspace: (pipelines: AutomationPipeline[]) => Promise<void>;
}

export const LocalVaultView: React.FC<LocalVaultViewProps> = ({
  pipelines,
  vaultItems,
  onSaveVaultItem,
  onDeleteVaultItem,
  onImportWorkspace,
}) => {
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [encryptEnabled, setEncryptEnabled] = useState(true);
  const [unlockPass, setUnlockPass] = useState('');
  const [unlockedMap, setUnlockedMap] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const handleCreateVaultItem = async () => {
    setErrorMsg(null);
    if (!noteTitle.trim() || !noteBody.trim()) {
      setErrorMsg('Enter both a title and content to store locally.');
      return;
    }
    if (encryptEnabled && passphrase.length < 4) {
      setErrorMsg('Use a passphrase of at least 4 characters for AES-256-GCM encryption.');
      return;
    }
    const payload = encryptEnabled ? await encryptLocalText(noteBody, passphrase) : noteBody;
    const item: VaultSnapshot = {
      id: `vault_${Date.now()}`,
      name: noteTitle.trim(),
      kind: 'dataset',
      encrypted: encryptEnabled,
      payload,
      createdAt: Date.now(),
      itemCount: noteBody.split(/\r?\n/).length,
    };
    await onSaveVaultItem(item);
    setNoteTitle('');
    setNoteBody('');
  };

  const handleUnlock = async (item: VaultSnapshot) => {
    setErrorMsg(null);
    if (!unlockPass) {
      setErrorMsg('Enter your decryption passphrase first.');
      return;
    }
    try {
      const plain = await decryptLocalText(item.payload, unlockPass);
      setUnlockedMap((prev) => ({ ...prev, [item.id]: plain }));
    } catch {
      setErrorMsg(`Incorrect passphrase for "${item.name}".`);
    }
  };

  const handleExportWorkspace = () => {
    const bundle = {
      exportedAt: new Date().toISOString(),
      pipelines,
      vaultItems,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `forgeflow-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        let importedCount = 0;
        if (Array.isArray(parsed.pipelines)) {
          await onImportWorkspace(parsed.pipelines);
          importedCount += parsed.pipelines.length;
        }
        if (Array.isArray(parsed.vaultItems)) {
          for (const item of parsed.vaultItems) {
            await onSaveVaultItem(item);
            importedCount += 1;
          }
        }
        setErrorMsg(null);
        setSuccessMsg(`Imported ${importedCount} workspace records locally.`);
      } catch {
        setSuccessMsg(null);
        setErrorMsg('Invalid workspace backup JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Encrypted Local Vault & Offline Backups
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Store sensitive datasets, client lists, and scripts in IndexedDB with optional AES-256-GCM local encryption—zero servers, zero telemetry.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input ref={importRef} type="file" accept=".json" onChange={handleImportFile} className="hidden" />
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import Backup</span>
          </button>
          <button
            type="button"
            onClick={handleExportWorkspace}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Full Workspace</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs font-medium text-red-700 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          {successMsg}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Create Encrypted Entry */}
        <section className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Save Sensitive Data Locally
          </h2>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Record Title
            </label>
            <input
              type="text"
              placeholder="e.g. Q4 VIP Client Contacts"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Payload (CSV, JSON, or Notes)
            </label>
            <textarea
              rows={7}
              placeholder="Paste sensitive CSV, keys, or notes..."
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-xs"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={encryptEnabled}
                onChange={(e) => setEncryptEnabled(e.target.checked)}
              />
              <span>Encrypt with AES-256-GCM</span>
            </label>
            {encryptEnabled && (
              <input
                type="password"
                placeholder="Passphrase..."
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs"
              />
            )}
          </div>
          <button
            type="button"
            onClick={handleCreateVaultItem}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Store in Local Vault</span>
          </button>
        </section>

        {/* Vault List */}
        <section className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Stored Local Records ({vaultItems.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Saved in browser IndexedDB · {pipelines.length} saved pipelines
              </p>
            </div>
            <div className="flex items-center gap-2">
              <KeyRound className="w-3.5 h-3.5 text-slate-400" />
              <input
                type="password"
                placeholder="Unlock passphrase..."
                value={unlockPass}
                onChange={(e) => setUnlockPass(e.target.value)}
                className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 text-xs"
              />
            </div>
          </div>

          {vaultItems.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Your local vault is empty
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Encrypt and save sensitive client lists or templates on the left—they never leave your device.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {vaultItems.map((item) => {
                const decrypted = unlockedMap[item.id];
                const isReadable = !item.encrypted || decrypted !== undefined;
                return (
                  <div key={item.id} className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        {item.encrypted && !decrypted ? (
                          <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                        ) : (
                          <Unlock className="w-4 h-4 text-emerald-600 shrink-0" />
                        )}
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {item.name}
                        </p>
                        <span className="text-xs text-slate-500 font-mono tabular-nums shrink-0">
                          · {item.itemCount} lines
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {item.encrypted && decrypted === undefined && (
                          <button
                            type="button"
                            onClick={() => handleUnlock(item)}
                            className="rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            Decrypt
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteVaultItem(item.id)}
                          aria-label="Delete vault record"
                          className="p-1.5 rounded-md text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {isReadable ? (
                      <pre className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 font-mono text-xs text-slate-800 dark:text-slate-200 max-h-40 overflow-auto whitespace-pre-wrap">
                        {decrypted ?? item.payload}
                      </pre>
                    ) : (
                      <p className="text-xs font-mono text-slate-400 truncate">
                        AES-256-GCM Ciphertext: {item.payload.slice(0, 64)}...
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
