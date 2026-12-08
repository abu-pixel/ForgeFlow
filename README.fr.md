# ForgeFlow — Studio d'Automatisation Parallèle & Privé

**Langues / Languages:** [English](./README.md) · [አማርኛ (Amharic)](./README.am.md) · [العربية (Arabic)](./README.ar.md) · **Français (French)**

---

**ForgeFlow** est un studio d'automatisation gratuit, prêt pour le mode hors ligne et respectueux de la vie privée qui s'exécute entièrement dans votre navigateur. Il remplace les abonnements mensuels coûteux en automatisant les tâches répétitives de bureau, le nettoyage de tableaux, la génération de factures et d'e-mails en masse, le masquage des données sensibles et le traitement d'images par lots—directement sur votre appareil, avec **zéro envoi vers le cloud** et une **exécution simultanée multi-threads**.

---

## Pourquoi choisir ForgeFlow ?

- **100 % Gratuit pour toujours :** Des fonctionnalités habituellement payantes (pipelines multi-étapes, publipostage de factures, anonymisation PII, conversion d'images par lots, coffre-fort chiffré) sont incluses gratuitement sans limite.
- **100 % Privé (Zéro Cloud) :** Vos tableaux, contacts clients, chiffres financiers et images ne quittent jamais votre ordinateur ou téléphone. Tout est traité localement en mémoire et enregistré dans l'`IndexedDB` privée de votre navigateur.
- **Fonctionne totalement hors ligne (PWA) :** Installez ForgeFlow sur ordinateur ou mobile. Même sans Wi-Fi ni réseau mobile, chaque outil reste 100 % opérationnel.
- **Multi-tâches simultanées :** Grâce à un **Pool de Web Workers** (jusqu'à 8 threads parallèles), ForgeFlow exécute plusieurs automatisations en même temps sans ralentir l'interface.
- **Accessible à tous :** Aucune compétence en programmation, aucune clé API, aucune configuration complexe.

---

## Guide simple pour utilisateurs non techniques

Aucune connaissance technique n'est requise. Le menu latéral gauche regroupe 6 outils pratiques :

### 1. Pipeline Studio (Automatisation multi-étapes)
Idéal pour répéter le même nettoyage ou formatage sur des listes de prospects, commandes ou journaux.
1. Choisissez l'un des 4 modèles prêts à l'emploi en haut (par exemple **Lead List Scrubber** ou **Invoice Ledger**).
2. Collez vos données CSV/JSON dans **1. Source Data Input** ou cliquez sur **Load File** pour importer un fichier.
3. Activez, désactivez ou ajoutez des étapes (nettoyage d'espaces, dédoublonnage, filtrage, division/fusion de colonnes, formules mathématiques, anonymisation PII, tri, regroupement, modèle de texte).
4. Cliquez sur **Run This Pipeline**, ou sur **Run All Simultaneously** (ou **Run Parallel Batch** en haut à droite) pour lancer tous les workflows en même temps.
5. Consultez le résultat en bas puis cliquez sur **Copy** ou **Download**.

### 2. Sheet Scrubber (Nettoyage de tableurs en 1 clic)
1. Collez vos données Excel/CSV ou cliquez sur **Import File**.
2. Cliquez sur les actions instantanées : **Trim Spaces**, **Remove Duplicates**, **Drop Blank Names**, **Fix Casing**, **Mask Emails & Phones** ou **Add Reference IDs**.
3. En cas d'erreur, cliquez sur **Undo**.
4. Exportez en **CSV**, **TSV**, **JSON** ou **Markdown**, ou cliquez sur **Send to Doc Factory** pour générer directement vos factures ou messages.

### 3. Doc & Invoice Factory (Factures, Contrats & Publipostage en masse)
1. Sélectionnez un modèle (**Client Invoice Pack**, **Personalized Cold Outreach Pack** ou **Freelance SOW**).
2. Personnalisez le texte avec des variables `{{nom_colonne}}` (ex. `{{client_name}}` ou `{{total}}`). Le sous-total, la TVA et le total TTC sont calculés automatiquement.
3. Parcourez l'aperçu en direct à droite à l'aide des flèches.
4. Cliquez sur **Download ZIP** pour télécharger chaque document dans une archive ZIP unique, ou sur **Print / PDF Pack** pour imprimer ou enregistrer en PDF multi-pages.

### 4. Text & PII Shield (Extraction & Protection des données personnelles)
- **Entity Extractor :** Extrayez automatiquement les adresses e-mail, URL, numéros de téléphone, montants, dates ISO, adresses IPv4 ou motifs Regex personnalisés.
- **PII Redactor :** Masquez les e-mails, téléphones, cartes bancaires, numéros de sécurité sociale et clés API avant de partager un document.
- **Bulk Line Tools :** Supprimez les doublons ou lignes vides, triez de A à Z / Z à A, ou ajoutez un préfixe/suffixe à chaque ligne.

### 5. Asset Batch Studio (Redimensionnement & Nettoyage EXIF d'images hors ligne)
1. Cliquez sur **Add Images** (ou **Load 4 Sample Assets** pour tester immédiatement).
2. Réglez la largeur maximale (**Max Width**), le format (**WebP**, **JPEG**, **PNG**), la qualité et un éventuel filigrane (**Watermark**).
3. Cliquez sur **Process All**. Les métadonnées cachées de caméra/GPS (EXIF) sont automatiquement supprimées.
4. Cliquez sur **Download ZIP** pour tout récupérer en une seule archive.

### 6. Local Vault (Coffre-fort local chiffré AES-256 & Sauvegardes)
1. Saisissez un titre, collez vos données sensibles, cochez **Encrypt with AES-256-GCM** et choisissez une phrase secrète.
2. Cliquez sur **Store in Local Vault** pour chiffrer et stocker localement dans votre navigateur.
3. Cliquez sur **Export Full Workspace** à tout moment pour sauvegarder l'ensemble de votre espace de travail en JSON.

---

## Fonctionnement Technique

- **Pool de Web Workers parallèles (`src/lib/workerPool.ts` & `src/workers/automation.worker.ts`) :** Les tâches sont réparties entre 1 et 8 threads Web Workers ES modules sans bloquer le thread principal.
- **Évaluateur mathématique sécurisé :** Les formules utilisent un parseur **Shunting-Yard** déterministe, sans jamais recourir à `eval()` ni `new Function()`.
- **Persistance & Cryptographie locales (`src/lib/storage.ts`) :** Stockage dans `IndexedDB` et chiffrement via l'API native `crypto.subtle` (**PBKDF2** 120 000 itérations SHA-256 + **AES-256-GCM**).
- **Mode hors ligne PWA (`vite-plugin-pwa`) :** Mise en cache Workbox complète des scripts, styles, polices et icônes.

---

## Structure du Projet

```text
.
├── index.html                          # Page d'entrée, polices et métadonnées PWA
├── metadata.json                       # Métadonnées de l'application
├── package.json                        # Scripts (dev, build, preview, start, lint) & dépendances
├── tsconfig.json                       # Configuration TypeScript
├── vite.config.ts                      # Configuration Vite, Tailwind CSS v4 & VitePWA
├── README.md                           # Documentation (English)
├── README.am.md                        # Documentation (አማርኛ)
├── README.ar.md                        # Documentation (العربية)
├── README.fr.md                        # Documentation (Français)
├── public/                             # Icônes PWA (SVG, PNG) et robots.txt
└── src/
    ├── main.tsx                        # Point d'entrée React 19, ErrorBoundary & Service Worker
    ├── App.tsx                         # État global, hydratation IndexedDB & orchestration
    ├── index.css                       # Styles Tailwind CSS v4, thème sombre & impression
    ├── types/automation.ts             # Interfaces TypeScript partagées
    ├── hooks/                          # Hooks statut hors ligne & installation PWA
    ├── lib/                            # Parseur CSV/JSON, préréglages, stockage chiffré & pool workers
    ├── workers/automation.worker.ts    # Moteur d'exécution en arrière-plan (14 types d'étapes)
    └── components/                     # Composants UI (PipelineStudio, DataScrubber, DocFactory, etc.)
```

---

## Installation & Exécution en Production

### Prérequis
- **Node.js 18 ou supérieur** (avec `npm`).
- Aucune base de données externe ni clé API requise.

### 1. Installer les dépendances
```bash
npm install
```

### 2. Lancer en développement
```bash
npm run dev
```
Ouvrez `http://localhost:3000` dans votre navigateur.

### 3. Vérifier TypeScript et compiler pour la production
```bash
npm run lint
npm run build
```

### 4. Démarrer le serveur de production
```bash
npm start
```
L'application optimisée est servie sur `http://localhost:3000`.

---

## Dépannage rapide

- **Le port 3000 est déjà utilisé :** Fermez l'autre application ou lancez `npx vite --port=3001`.
- **Mot de passe du coffre-fort oublié :** Le chiffrement AES-256-GCM étant strictement local et sans porte dérobée, il est impossible de récupérer une phrase secrète perdue. Conservez-la précieusement.
