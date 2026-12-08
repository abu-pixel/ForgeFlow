# ForgeFlow — Private Parallel Automation Studio

**Languages:** **English** · [አማርኛ (Amharic)](./README.am.md) · [العربية (Arabic)](./README.ar.md) · [Français (French)](./README.fr.md)

---

**ForgeFlow** is a free, offline-ready, privacy-first automation studio that runs completely inside your browser. It replaces expensive monthly automation subscriptions by automating repetitive office work, freelancing tasks, data cleanup, bulk document creation, privacy redaction, and image batch processing—all on your own device, with **zero cloud uploads** and **simultaneous multi-threaded execution**.

---

## Why ForgeFlow Exists

- **100% Free Forever:** Features that are normally locked behind expensive monthly SaaS plans (bulk pipelines, mail-merge invoices, PII redaction, batch image conversion, encrypted storage) are built in for free.
- **100% Private (Zero Cloud):** Your spreadsheets, client emails, financial figures, and images never leave your computer or phone. Everything processes locally in memory and saves in your browser's private IndexedDB.
- **Works Completely Offline (PWA):** Install ForgeFlow onto your computer or phone. Even without Wi-Fi or mobile data, every tool, formula, and batch export continues working seamlessly.
- **Simultaneous Multi-Tasking:** Powered by a multi-threaded **Web Worker Pool** (up to 8 parallel threads), ForgeFlow can run multiple automation pipelines at the exact same time without freezing your screen.
- **Built for Everyone:** No coding, no complex API keys, and no confusing webhook setup. Paste your data or load a file, pick a ready-made recipe, and click **Run**.

---

## Simple Guide for Non-Technical Users

You do not need any programming knowledge to use ForgeFlow. Each tool in the left sidebar solves a specific everyday chore:

### 1. Pipeline Studio (Automate Multi-Step Workflows)
Best for repeating the same multi-step cleanup or formatting job on lists of leads, orders, or logs.
1. Click one of the 4 starter recipe cards at the top (for example, **Lead List Scrubber** or **Invoice Ledger**).
2. Paste your spreadsheet text (CSV/JSON) into **1. Source Data Input**, or click **Load File** to pick a file from your computer.
3. Turn steps on or off, or add new steps from the dropdown (Trim, Deduplicate, Filter, Split/Merge Columns, Math Formula, Redact PII, Sort, Group & Summarize, Template).
4. Click **Run This Pipeline**, or click **Run All Simultaneously** (or **Run Parallel Batch** in the top-right) to execute every workflow at the exact same time.
5. View the clean result table at the bottom and click **Copy** or **Download**.

### 2. Sheet Scrubber (Fix Messy Spreadsheets in 1 Click)
Best for cleaning dirty CSV/Excel exports in seconds.
1. Paste data or click **Import File**.
2. Click any one-click action: **Trim Spaces**, **Remove Duplicates**, **Drop Blank Names**, **Fix Casing**, **Mask Emails & Phones**, or **Add Reference IDs**.
3. Made a mistake? Click **Undo**.
4. Export instantly as **CSV**, **TSV**, **JSON**, or a **Markdown** table—or click **Send to Doc Factory** to turn those rows directly into invoices or emails.

### 3. Doc & Invoice Factory (Bulk Invoices, Contracts & Outreach)
Best for creating dozens or hundreds of personalized documents from one list.
1. Pick a preset (**Client Invoice Pack**, **Personalized Cold Outreach Pack**, or **Freelance SOW**).
2. Edit the template text using `{{column_name}}` placeholders (for example `{{client_name}}` or `{{total}}`). Subtotal, tax, and grand total are calculated automatically.
3. Flip through the live preview on the right using the arrow buttons.
4. Click **Download ZIP** to save every document as its own file inside a single ZIP folder, or click **Print / PDF Pack** to save all pages as a multi-page PDF.

### 4. Text & PII Shield (Extract Data or Hide Sensitive Info)
Best for pulling emails/links/numbers out of messy text, or hiding private data before sharing files.
- **Entity Extractor:** Paste any raw email, webpage text, or log file and pull out all Emails, URLs, Phone Numbers, Currency Amounts, ISO Dates, IPv4 addresses, or Custom Regex matches.
- **PII Redactor:** Check what to hide (Emails, Phones, Card Numbers, SSNs, API Tokens, IPv4s) and copy a clean, safe version.
- **Bulk Line Tools:** Remove duplicate lines, strip empty lines, sort A–Z or Z–A, or wrap every line with a prefix and suffix.

### 5. Asset Batch Studio (Resize, Convert & Strip Photo Metadata)
Best for preparing batches of product photos or website images without uploading them anywhere.
1. Click **Add Images** (or **Load 4 Sample Assets** to test immediately).
2. Choose your **Max Width**, **Output Format** (`WebP`, `JPEG`, or `PNG`), **Quality**, and optional **Watermark** text.
3. Click **Process All**. Every image is resized, converted, watermarked, and stripped of hidden camera EXIF/GPS location data automatically.
4. Click **Download ZIP** to grab all optimized images in one archive.

### 6. Local Vault (Private AES-256 Encrypted Storage & Backups)
Best for storing sensitive client lists, notes, or automation setups safely on your device.
1. Enter a **Record Title**, paste your content, and enter a **Passphrase** with **Encrypt with AES-256-GCM** checked.
2. Click **Store in Local Vault**. Your data is encrypted inside your browser using native Web Crypto—nobody can read it without your passphrase.
3. Click **Export Full Workspace** anytime to save a portable JSON backup file of your pipelines and vault records.

---

## How It Works (Technical Architecture)

1. **Multi-Threaded Web Worker Pool (`src/lib/workerPool.ts` & `src/workers/automation.worker.ts`):**
   Jobs are queued and dispatched across parallel ES module Web Workers (defaulting to your CPU thread count, configurable from 1 to 8 threads in the **Task Queue** drawer). Progress events stream back to the UI without blocking main-thread rendering.
2. **Safe Formula Evaluation:**
   `compute_formula` steps evaluate arithmetic (`+`, `-`, `*`, `/`, `%`, parentheses, and column variables) using a deterministic **Shunting-Yard parser**—never `eval()` or `new Function()`.
3. **Zero-Server Persistence & Cryptography (`src/lib/storage.ts`):**
   Pipelines and vault snapshots are stored locally in **IndexedDB**. Vault encryption uses **PBKDF2** (120,000 SHA-256 iterations) + **AES-256-GCM** via the browser's built-in `crypto.subtle` API.
4. **Offline PWA Runtime (`vite-plugin-pwa`):**
   Service Worker precaching stores the HTML, scripts, stylesheets, icons, and fonts locally so the full application boots and executes offline.

---

## Project Structure

```text
.
├── index.html                          # Entry HTML, Google Fonts, and PWA meta tags
├── metadata.json                       # Application metadata
├── package.json                        # Scripts (dev, build, preview, start, lint) & dependencies
├── tsconfig.json                       # TypeScript configuration (includes vite-plugin-pwa types)
├── vite.config.ts                      # Vite, Tailwind CSS v4, ES worker & VitePWA config
├── README.md                           # Documentation (English)
├── README.am.md                        # Documentation (Amharic / አማርኛ)
├── README.ar.md                        # Documentation (Arabic / العربية)
├── README.fr.md                        # Documentation (French / Français)
├── public/
│   ├── icon.svg                        # Vector app icon
│   ├── apple-touch-icon.png            # 180x180 iOS Safari home screen icon
│   ├── pwa-192x192.png                 # 192x192 PWA icon
│   ├── pwa-512x512.png                 # 512x512 PWA icon
│   ├── pwa-maskable-512x512.png        # 512x512 Android maskable icon (safe-zone padded)
│   └── robots.txt                      # Search crawler rules
└── src/
    ├── main.tsx                        # React 19 entry point, StrictMode, ErrorBoundary, SW registration
    ├── App.tsx                         # Root state, IndexedDB hydration, worker pool orchestration
    ├── index.css                       # Tailwind CSS v4, @custom-variant dark, typography & print rules
    ├── types/
    │   └── automation.ts               # Shared TypeScript interfaces for pipelines, jobs, and vault
    ├── hooks/
    │   ├── useOnlineStatus.ts          # Live browser online/offline connectivity hook
    │   └── usePWAInstall.ts            # Cross-platform PWA install prompt & iOS Safari detector
    ├── lib/
    │   ├── csvParser.ts                # RFC-4180 CSV/TSV/JSON parser & CSV/JSON/Markdown serializers
    │   ├── presets.ts                  # Built-in automation recipes, doc presets, and sample datasets
    │   ├── storage.ts                  # IndexedDB wrapper & Web Crypto AES-256-GCM encryption/decryption
    │   └── workerPool.ts               # Concurrent Web Worker queue manager (1–8 threads)
    ├── workers/
    │   └── automation.worker.ts        # Background execution engine for all 14 pipeline step types
    └── components/
        ├── ErrorBoundary.tsx           # Production crash-recovery UI preserving local IndexedDB data
        ├── LayoutShell.tsx             # Sidebar, 3-zone top bar, dark mode toggle & offline banner
        ├── PWAInstallButton.tsx        # In-app install button & iOS guide modal
        ├── TaskQueuePanel.tsx          # Live parallel worker queue drawer & thread count control
        ├── PipelineStudio.tsx          # Visual multi-step pipeline builder & parallel batch runner
        ├── DataScrubber.tsx            # One-click spreadsheet cleaner & multi-format exporter
        ├── DocFactory.tsx              # Bulk invoice/contract/mail-merge factory + ZIP & PDF print
        ├── TextRegexShield.tsx         # Entity extractor, custom regex, PII redactor & line tools
        ├── AssetBatchStudio.tsx        # Offline batch image resizer, converter, EXIF stripper & ZIP
        └── LocalVaultView.tsx          # AES-256-GCM encrypted local vault & workspace backup/restore
```

---

## How to Run Locally & in Production

### Prerequisites
- **Node.js 18 or newer** (includes `npm`). Check by running `node -v` in your terminal.
- No database, no Docker, and no API keys required.

### 1. Install Dependencies
```bash
npm install
```

### 2. Run in Development Mode
```bash
npm run dev
```
Open `http://localhost:3000` in your browser.

### 3. Verify TypeScript & Production Build
Run the type-checker and build the optimized production bundle:
```bash
npm run lint
npm run build
```
This compiles everything (including the Web Worker and offline Service Worker) into the `dist/` folder.

### 4. Start the Production Server
```bash
npm start
```
(Or `npm run preview`) — Serves the production `dist/` bundle at `http://localhost:3000`.

### 5. Install as an Offline App (Optional)
- **Desktop Chrome / Edge:** Click **Install Offline App** in the bottom-left sidebar (or the install icon in your address bar).
- **iPhone / iPad Safari:** Tap **Install on iOS** in the sidebar and follow the **Share → Add to Home Screen** prompt.

---

## Troubleshooting

- **Port 3000 is already in use:** Stop the other process using port 3000, or run `npx vite --port=3001`.
- **Forgot your Local Vault passphrase:** Because encryption happens strictly on your device using AES-256-GCM with zero backdoors, forgotten passphrases cannot be recovered. Keep a copy of your passphrase or export an unencrypted backup when needed.
- **Changes not appearing after updating:** Clear the Service Worker cache in browser DevTools (**Application → Storage → Clear site data**) and reload once.
