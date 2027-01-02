# Protein AI — v0.3.0-rc.6

Personal nutrition and hypertrophy journal, mobile-first and local-first. RC6 adds page transitions, an animated brand introduction, personalized Coach replies and optional on-device read-aloud. Use synthetic data during QA. Physical device validation, signed-in checks, model qualification and owner review remain open.

- [Coach Sein generative AI and Live Voice feasibility, research only (Phase 08.1)](docs/PHASE-08.1.md)
- [RC6 motion and personalized Coach (Phase 07.3G)](docs/PHASE-07.3G.md)
- [RC5 security headers and device validation (Phase 07.3F)](docs/PHASE-07.3F.md)
- [RC4 internal deployment and device validation (Phase 07.3E)](docs/PHASE-07.3E.md)
- [RC4 bug fixes, UI/UX polishing & optimization (Phase 07.3)](docs/PHASE-07.3.md)
- [Device testing & user feedback (Phase 07.2)](docs/PHASE-07.2.md)
- [RC3 UI/UX refinement](docs/UI-REFINEMENT-RC3.md)
- [Internal deployment & PWA installation](docs/PHASE-07.1.md)
- [Release candidate & deployment preparation](docs/PHASE-06.3.md)
- [Physical device QA](docs/PHASE-06.2.md)
- [Performance and integration evidence](docs/PHASE-06.md)

## Development

Requires Node.js 24 or later. The npm lockfile is committed.

```sh
npm ci
npm test
npm run dev
```

Use a production build to validate PWA/offline behavior:

```sh
npm run build
npm run preview --workspace @protein-ai/web
```

Open the preview from localhost. For phone installation use the device QA instructions or an approved HTTPS static deployment in Phase 07. Plain HTTP LAN origins do not offer all required browser capabilities. First load and service worker activation are required before offline use. The journal is stored per browser/device/origin, not synchronized.

### End-to-end tests

```sh
npx playwright install chromium
npm run build
npm run test:e2e
```

An existing Chrome/Chromium executable can be supplied through `CHROMIUM_PATH`. Do not use real meal or health data as fixtures. No GitHub Actions, paid service, API provider, cloud database, telemetry, or deployment is configured.

## Implemented

- Responsive red dashboard, DM Sans packaged locally, light/dark themes, empty/unknown/partial states, and review by day.
- Manual consumption and Cek Gizi (separate from journal), multi-component input, per-serving/per-package/per-weight/per-volume computation, source/basis metadata, correction and deletion.
- Exact calculation, added sugar distinct from total sugar, hydration with separate water/all-drink basis, date-based manual target versions, local profile name.
- Dexie/IndexedDB transactions, idempotent operation receipts, revision guards, atomic conversion, history.
- PWA manifest and versioned precache for static assets; local journal available without a connection after initialization.
- Encrypted backup export and restore preview; explicit replacement, no plaintext backup; storage persistence status.
- Rule-based Coach Sein chat, explicit preferences, active in-app reminders, daily review and weekly trends grounded in local journal data.
- Source-backed catalog, manual portions, mixed-dish worksheet, local OCR and experimental encrypted laptop Companion.

## Important limitations

This is an internal candidate. No personal records in the repository. Browser storage can be cleared and is not an encrypted vault. Use device screen lock and encrypted backups. Free-form AI conversation, app-level PIN, automatic target suggestions and direct paired transport are unfinished. OCR requires user review, and visual model qualification has failed its initial benchmark. No automatic journal writes from AI proposals. No diagnosis, compensation, or automatic calorie adjustment. See [implementation notes](docs/IMPLEMENTATION.md) and the phase-specific notes below.

### Phase 05B.1: catalog and label OCR

In the manual journal use **Cari bahan di database gizi** for a source-backed per-100-g reference. In **Tambah → Foto makanan / label**, choose consumption or check-only, add a label photo, and use **Baca label**. Check the extracted values against the photo before continuing; enter the actual quantity. For offline OCR, use **Siapkan OCR offline** once the production PWA is installed/controlled while online. Photos are temporary (72 hours), not part of the encrypted backup. See [Phase 05B.1](docs/PHASE-05B.1.md) for data sources, licensing, privacy, and limitations.

### Phase 05B.2: local AI Companion (experimental)

Open **Coach Sein → AI Companion**, **Data dan privasi → AI Companion** or a saved meal/check detail. Select the text and catalog candidates, export a password-protected .proteinjob, process on the laptop, then import the encrypted .proteinresult. No network inference or automatic journal writes. Model setup and benchmark instructions: [Phase 05B.2](docs/PHASE-05B.2.md).

### Phase 05B.2R: reliability refinement

The companion now suggests matching catalog terms from typed text locally, with explicit selection. The v2 model prompt uses small indexed outputs and deterministic clarification rules; the model remains experimental, with no automatic nutrition estimates or journal changes. See [integration and benchmark notes](docs/PHASE-05B.2R.md).

### Phase 05B.3: visual food intelligence (experimental)

Saved food/check detail offers **Analisis foto via laptop**. Select up to five same-meal angles and catalog candidates; only selected images are exported in the encrypted local packet. Importing an AI proposal never updates the journal; manually review the candidates and enter the portion. The catalog also offers source-backed household weight estimates for matching measures (146 USDA references). The initial visual model failed semantic evaluation and is not approved or required. See [Phase 05B.3](docs/PHASE-05B.3.md).

### Phase 05B.4: mixed dishes and portion intelligence

The food form offers five editable Indonesian menu worksheets, explicit unknown/confirmed/covered ingredients, measured edible weight subtraction, homogeneous recipe share, and user-supplied portion scenarios. No automatic ingredient quantities or nutrient values are invented; the result is computed from selected source and quantity. Check-only drafts can be corrected without logging. New backups use payload v2 and accept prior v1 (envelope unchanged). See [Phase 05B.4](docs/PHASE-05B.4.md).
