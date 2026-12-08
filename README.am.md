# ForgeFlow — የግል እና ፈጣን አውቶሜሽን ስቱዲዮ (Private Parallel Automation Studio)

**ቋንቋዎች / Languages:** [English](./README.md) · **አማርኛ (Amharic)** · [العربية (Arabic)](./README.ar.md) · [Français (French)](./README.fr.md)

---

**ForgeFlow** ሙሉ በሙሉ በአሳሽዎ (Browser) ውስጥ የሚሰራ፣ ነፃ፣ ያለ ኢንተርኔት (Offline) መስራት የሚችል እና የተጠቃሚን ግላዊነት (Privacy) 100% የሚጠብቅ የአውቶሜሽን ስቱዲዮ ነው። ውድ ወርሃዊ ክፍያ የሚጠይቁ የሶፍትዌር አገልግሎቶችን በመተካት አሰልቺ የቢሮ ስራዎችን፣ የውሂብ (Data) ማጽዳትን፣ የደረሰኝ እና የኢሜይል ሰነዶችን በብዛት ማዘጋጀትን፣ የግል መረጃዎችን መደበቅን እና የምስሎችን መጠን በብዛት ማስተካከልን በአንድ ጊዜ እና በፍጥነት ያከናውናል።

---

## ForgeFlow ለምን ተዘጋጀ?

- **100% ነፃ:** በሌሎች ፕላትፎርሞች በወርሃዊ ክፍያ ብቻ የሚገኙ አገልግሎቶች (የጅምላ ዳታ ማጽዳት፣ የደረሰኝ እና የኮንትራት ማምረቻ፣ PII መደበቂያ፣ የምስል መቀየሪያ እና ኢንክሪፕት የተደረገ ማከማቻ) ያለምንም ክፍያ ተካተዋል።
- **100% ግላዊነት (Zero Cloud):** የእርስዎ ሰነዶች፣ የደንበኞች ስልክና ኢሜይል፣ የፋይናንስ ሰንጠረዦች እና ምስሎች ወደ ውጭ ሰርቨር አይላኩም። ሁሉም ነገር በራስዎ ኮምፒውተር ወይም ስልክ ውስጥ ይከናወናል።
- **ያለ ኢንተርኔት ይሰራል (Offline PWA):** አንዴ ከጫኑት በኋላ Wi-Fi ወይም ዳታ ባይኖርም ሙሉ በሙሉ መስራት ይችላል።
- **ብዙ ስራዎችን በአንድ ጊዜ (Parallel Execution):** በ **Web Worker Pool** (እስከ 8 ተጓዳኝ ክሮች / threads) በመታገዝ ብዙ ስራዎችን በአንድ ጊዜ ስክሪንዎ ሳይቆም ያከናውናል።
- **ለሁሉም ቀላል:** ምንም አይነት የኮዲንግ ወይም የፕሮግራሚንግ እውቀት አይጠይቅም።

---

## ለቴክኒካል ያልሆኑ ተጠቃሚዎች ቀላል መመሪያ

ይህንን ፕሮግራም ለመጠቀም ምንም አይነት የኮምፒውተር ባለሙያ መሆን አያስፈልግም። በግራ በኩል ያለው ማውጫ (Sidebar) 6 ዋና ዋና ክፍሎች አሉት፦

### 1. Pipeline Studio (ባለብዙ ደረጃ አውቶሜሽን)
ተደጋጋሚ የውሂብ ማጽዳት እና ማዘጋጀት ስራዎችን በአንድ ጠቅታ ለመጨረስ ይጠቅማል።
1. ከላይ ካሉት 4 ዝግጁ ምሳሌዎች አንዱን ይምረጡ (ለምሳሌ **Lead List Scrubber** ወይም **Invoice Ledger**)።
2. የራስዎን የCSV/JSON መረጃ በ **1. Source Data Input** ውስጥ ይለጥፉ ወይም **Load File** የሚለውን በመጫን ፋይል ያስገቡ።
3. ደረጃዎቹን (Steps) ማብራት/ማጥፋት ወይም አዲስ ደረጃ መጨመር ይችላሉ።
4. **Run This Pipeline** የሚለውን ይጫኑ፤ ወይም ሁሉንም በአንድ ጊዜ ለማስኬድ **Run All Simultaneously** (ወይም **Run Parallel Batch**) የሚለውን ይጫኑ።
5. ውጤቱን ከታች ይመልከቱ እና **Copy** ወይም **Download** ያድርጉ።

### 2. Sheet Scrubber (የተዝረከረኩ ሰንጠረዦችን በአንድ ጠቅታ ማጽዳት)
1. የExcel/CSV መረጃዎን ይለጥፉ ወይም **Import File** ይጫኑ።
2. ከሚከተሉት አንዱን ይጫኑ፦ **Trim Spaces** (ትርፍ ክፍተት ማጥፋት)፣ **Remove Duplicates** (ተደጋጋሚ መስመሮችን ማጥፋት)፣ **Drop Blank Names**፣ **Fix Casing**፣ **Mask Emails & Phones** ወይም **Add Reference IDs**።
3. ከተሳሳቱ **Undo** የሚለውን በመጫን መመለስ ይችላሉ።
4. ውጤቱን በ **CSV**፣ **TSV**፣ **JSON** ወይም **Markdown** ያውርዱ፤ ወይም በቀጥታ ደረሰኝ ለመስራት **Send to Doc Factory** ይጫኑ።

### 3. Doc & Invoice Factory (ደረሰኞችን፣ ኮንትራቶችን እና ኢሜይሎችን በጅምላ ማዘጋጀት)
1. ቅጽ ይምረጡ (**Client Invoice Pack**፣ **Cold Outreach Pack** ወይም **Freelance SOW**)።
2. የራስዎን ጽሑፍ በ `{{column_name}}` (ለምሳሌ `{{client_name}}` ወይም `{{total}}`) በመጠቀም ያስተካክሉ። ታክስ እና ጠቅላላ ድምር በራሱ ይሰላል።
3. በቀኝ በኩል ያሉትን ቀስቶች በመጠቀም እያንዳንዱን ሰነድ አስቀድመው ይመልከቱ።
4. **Download ZIP** በመጫን ሁሉንም በአንድ ZIP ፋይል ያውርዱ ወይም **Print / PDF Pack** በመጫን እንደ PDF ያትሙ።

### 4. Text & PII Shield (መረጃ ማውጣት እና የግል መረጃ መደበቅ)
- **Entity Extractor:** ከተዝረከረከ ጽሑፍ ውስጥ ሁሉንም ኢሜይሎች፣ ሊንኮች (URLs)፣ ስልክ ቁጥሮች፣ ገንዘቦች፣ ቀኖች ወይም IP አድራሻዎችን በአንድ ጊዜ ያወጣል።
- **PII Redactor:** ፋይሎችን ለሌላ ሰው ከመላክዎ በፊት ኢሜይል፣ ስልክ፣ ካርድ ቁጥር፣ SSN እና API ቁልፎችን ይደብቃል።
- **Bulk Line Tools:** ተደጋጋሚ መስመሮችን ማጥፋት፣ ባዶ መስመሮችን ማስወገድ እና በፊደል ቅደም ተከተል (A–Z) ማስተካከል።

### 5. Asset Batch Studio (የምስሎችን መጠን እና አይነት በብዛት መቀየር)
1. **Add Images** በመጫን ምስሎችን ይምረጡ (ወይም ለመሞከር **Load 4 Sample Assets** ይጫኑ)።
2. ከፍተኛውን ስፋት (Max Width)፣ የፋይል አይነት (`WebP`, `JPEG`, `PNG`)፣ ጥራት (Quality) እና ከፈለጉ Watermark ያስገቡ።
3. **Process All** ይጫኑ። የምስሎቹ ድብቅ የካሜራ/ቦታ መረጃ (EXIF/GPS) በራሱ ይጸዳል።
4. **Download ZIP** በመጫን ሁሉንም በአንድ ጊዜ ያውርዱ።

### 6. Local Vault (በAES-256 ኢንክሪፕት የተደረገ የግል ማከማቻ)
1. የመዝገብ ርዕስ እና ሚስጥራዊ ይዘት ያስገቡ፤ **Encrypt with AES-256-GCM** የሚለውን መርጠው የይለፍ ቃል (Passphrase) ያስገቡ።
2. **Store in Local Vault** ይጫኑ። ያለ እርስዎ የይለፍ ቃል ማንም ሊያነበው አይችልም።
3. **Export Full Workspace** በመጫን የሁሉንም ስራዎችዎን Backup ፋይል ማስቀመጥ ይችላሉ።

---

## እንዴት ይሰራል? (ቴክኒካዊ መግለጫ)

- **Parallel Web Worker Pool (`src/lib/workerPool.ts`):** ስራዎች እስከ 8 በሚደርሱ Background Web Worker ክሮች ተከፋፍለው በአንድ ጊዜ ይሰራሉ።
- **Safe Formula Evaluator (`src/workers/automation.worker.ts`):** የሂሳብ ቀመሮች ያለ `eval()` ደህንነቱ በተጠበቀ የ **Shunting-Yard** ዘዴ ይሰላሉ።
- **IndexedDB እና Web Crypto (`src/lib/storage.ts`):** መረጃዎች በአሳሹ IndexedDB ውስጥ ይቀመጣሉ፤ ኢንክሪፕሽን በ **PBKDF2 (SHA-256)** እና **AES-256-GCM** ይከናወናል።
- **Offline PWA (`vite-plugin-pwa`):** አፕሊኬሽኑን ከመስመር ውጭ (Offline) ለመጠቀም ሁሉንም ፋይሎች በመሳሪያዎ ላይ ያስቀምጣል።

---

## የፕሮጀክቱ መዋቅር (Project Structure)

```text
.
├── index.html                          # ዋና HTML፣ ፎንቶች እና PWA መለያዎች
├── metadata.json                       # የመተግበሪያው መግለጫ
├── package.json                        # የማስኬጃ ትዕዛዞች (dev, build, start, lint)
├── tsconfig.json                       # የTypeScript ቅንብር
├── vite.config.ts                      # የVite፣ Tailwind CSS v4 እና VitePWA ቅንብር
├── README.md                           # ሰነድ (English)
├── README.am.md                        # ሰነድ (አማርኛ)
├── README.ar.md                        # ሰነድ (العربية)
├── README.fr.md                        # ሰነድ (Français)
├── public/                             # የPWA አይከኖች (SVG, PNG) እና robots.txt
└── src/
    ├── main.tsx                        # የReact መነሻ፣ ErrorBoundary እና Service Worker
    ├── App.tsx                         # ዋና የመተግበሪያው አስተዳዳሪ
    ├── index.css                       # የTailwind CSS ቅጥ እና Dark Mode ድጋፍ
    ├── types/automation.ts             # የTypeScript ዳታ አይነቶች
    ├── hooks/                          # የOffline ሁኔታ እና የPWA መጫኛ Hooks
    ├── lib/                            # CSV Parser፣ Presets፣ IndexedDB/Crypto እና WorkerPool
    ├── workers/automation.worker.ts    # የBackground አውቶሜሽን ሞተር
    └── components/                     # ሁሉም የUI ክፍሎች (PipelineStudio, DataScrubber, DocFactory, ወዘተ)
```

---

## ፕሮጀክቱን እንዴት ማስኬድ ይቻላል? (How to Run)

### ቅድመ ሁኔታዎች (Prerequisites)
- **Node.js 18 ወይም ከዚያ በላይ** (ከ `npm` ጋር) በኮምፒውተርዎ ላይ መጫን አለበት።
- ምንም የውጭ ዳታቤዝ ወይም API Key አያስፈልግም።

### 1. አስፈላጊ ፓኬጆችን መጫን
```bash
npm install
```

### 2. በልማት ሁኔታ (Development Mode) ማስኬድ
```bash
npm run dev
```
በአሳሽዎ `http://localhost:3000` ይክፈቱ።

### 3. ለProduction ማረጋገጥ እና መገንባት (Build)
```bash
npm run lint
npm run build
```

### 4. የProduction ሰርቨር ማስጀመር
```bash
npm start
```
ከዚያም `http://localhost:3000` ላይ ይጠቀሙ።

---

## የችግር መፍቻ (Troubleshooting)

- **Port 3000 ተይዟል ካለ:** ሌላውን ፕሮግራም ያቁሙ ወይም `npx vite --port=3001` ይጠቀሙ።
- **የLocal Vault የይለፍ ቃል ከረሱ:** መረጃው 100% በመሳሪያዎ ላይ በAES-256-GCM ስለተቆለፈ የይለፍ ቃሉን መልሶ ማግኘት አይቻልም፤ ስለዚህ የይለፍ ቃልዎን በጥንቃቄ ያስቀምጡ።
