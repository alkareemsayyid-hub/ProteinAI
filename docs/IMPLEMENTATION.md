# Phase 05A.1 / 05A.2 — implementation checkpoint

## Architecture

Repository root has npm workspaces. `packages/domain/src` is pure TypeScript domain logic. `apps/web/src/infra` owns Dexie transactions and Web Crypto; UI features call those interfaces. No public backend or remote inference endpoint. The manual journal is usable independently of any model.

Phase 05A.1 closes the bootstrap build, dependency lockfile, initial domain engine and UI tokens/routes. Phase 05A.2 implements the working core journal before food intelligence. The manual pathways and storage protections are implemented; full P0 acceptance remains pending.

### Explicit design choices

- The earlier BigInt rational evaluator is retained instead of introducing a decimal dependency: inputs and source values are decimal strings, calculations in memory are exact rational numbers, and formatting/rounding is presentation-only. Raw BigInt is **never serialized** into a backup. Source basis and user-provided conditions are persisted; derived totals can be regenerated. This is an implementation variation on the planned decimal.js/big.js candidate, not a change in rounding rules.
- Journal DB schema v1: meals, items, nutrientValues, drinks, targets, analyses, processedOps, tombstones, dayReviews, settings. Items have ordered positions and namespaced IDs. The remaining AI/media/profile/memory stores are introduced with versioned migrations when those features arrive.
- Target versions retain history and the effective date. Same-date revisions are ordered by monotonic creation timestamp; no auto target adjustment. The versioned EER formula engine and eligibility guard are tested with synthetic data; target UI is manual only.
- Check-only analysis has its own store and no journal contribution. Converting an analysis creates one meal atomically; subsequent conversion attempts reuse that meal, never duplicate it. Revision/correction guards apply on journal updates and deletion. Separate consultations remain available after a linked consumption is deleted; they are not consumption.
- Unknown source values, unknown portions, estimates and partial totals are distinct. Source is manually entered; there is no verified reference catalog or inference yet. Only selected source values are averaged/aggregated from exact snapshots (no model-created numbers).
- Encrypted backup uses PBKDF2-HMAC-SHA256 600,000 iterations, AES-256-GCM with random 16-byte salt/12-byte IV and authenticated header. It includes current journal, standalone drinks, target versions, check analyses, preferences, reviews and deletion markers, no media or transient operation receipts. Linked drinks are reconstructed from meals. Validate in staging before one replacement transaction. The backup format is versioned separately from the future companion transport. Loss of password means no recovery.
- PWA build plugin creates versioned precache from static output; no user data cached by service worker. Cached same-origin allowlisted assets ignore HTTP Vary to support offline cross-origin-mode module requests. No immediate service-worker takeover of older clients.
- The UI follows Phase 03.4 palette, DM Sans, segmented kcal ring, macro lines, hydration/sugar card, Coach card, journal and bottom navigation. No photo placeholder falsely represented as real food recognition.

## PRD traceability

| Group | Current implementation / remaining |
|---|---|
| PRO, NUT | optional profile/name, manual dated targets, EER math tested; full eligibility intake and target review UI pending |
| FLOW, LOG, INT | explicit log/check modes, transactional idempotency, revision, correction/delete, date/category; general conversational intent and clarification pending |
| CAL, LBL, SRC | exact multi-component manual basis, provenance, label serving helper, unknown and partial; OCR/reference pack/automatic source resolution next |
| DAY, TRD, HYD, SUG, MIC | day summary, basic history and review, water/other classification, added sugar only, available secondary nutrients; trends and full reference micro targets pending |
| COA, MEM, REM | rule-based local summary only; LLM/structured memory/reminders follow |
| OFF, PRI, BAK | offline static shell, local DB, encrypted backup/restore, storage status; physical device QA, app-level lock, migration drill and deployment pending |
| VIS, QA, EXT | image/label recognition and benchmarks, laptop companion, on-device read-aloud in RC6, live voice/WhatsApp later |

## Testing

Use `npm test`, `npm run build`, `npm run test:e2e` after installing browser binaries (see README). Test coverage is a checkpoint, not a claim of full PRD test matrix. All test data are synthetic only.

- Node 24.24; 31 passing unit and fake-IndexedDB integration tests, including exact math, missing vs zero, T14/T25/T26/T30/T32/T33/T34/T35/T37/T39, date, conversion, concurrency/idempotency, stale revision, target history, linked drink, deletion, encrypted backup authentication and atomic restoration.
- Production React/Vite/TypeScript build succeeds.
- Chromium browser tests cover actual IndexedDB through form actions, reload, check-to-log, correction/deletion, target/water/theme, responsive 360/390/768/1366, offline reload/save, backup UI. Browser installed in QA environment via temporary headless executable; no runtime dependence on that browser package.
- Need actual Infinix Note 30 and Lenovo hardware measurements, installed PWA on device, accessibility review, real food/OCR/model accuracy, crypto interoperability (future companion), security review, performance benchmark at 1,000 records and complete PRD T01–T64 before release.

## Next Phase 05B

Rights-verified nutrition reference pack, actual label OCR browser worker, photo capture/grouping and temporary media TTL, food candidates with provenance. No paid API fallback or personal data upload. Separate AI pipeline implementation from transaction boundary; all outputs remain proposals.

## Phase 05B.1 checkpoint

See [Nutrition database & local label OCR](PHASE-05B.1.md). This supersedes the Phase 05A notes that reference catalog/OCR/media are pending. Source-backed catalog, local OCR and temporary photo lifecycle are implemented; no food-image recognition or AI nutrient invention. Further Phase 05B work includes local companion and validated vision/portion/ingredient inference.

## Phase 05B.2 checkpoint

See [Local AI Companion](PHASE-05B.2.md). Experimental text classification and candidate proposals via encrypted offline file transfer, original protocol v1, one CPU worker and no AI journal writes. Model quality gate, visual model and real-device validation remain open.

## Phase 05B.2R checkpoint

See [Companion integration and text reliability](PHASE-05B.2R.md). Reintegrates the stacked Phase 05B.2 review into main's baseline and improves local reference suggestions, prompt and bounded clarifications. Text semantic qualification remains gated separately from vision, portion and numeric nutrition accuracy.

## Phase 05B.3 checkpoint

See [Visual food intelligence](PHASE-05B.3.md). Encrypted photo jobs, multi-view candidate proposals, explicit correction and check-only revision handling, source-backed household portion estimates and image privacy guards are implemented. Actual initial visual smoke test fails semantic qualification (0/5 exact), so model remains explicitly experimental. No image-derived weight or nutrition claims; measured nutrition benchmark and real-device QA remain open.

## Phase 05B.4 checkpoint

See [Mixed Dish & Portion Intelligence](PHASE-05B.4.md). Five deterministic menu worksheets, explicit component/extra-ingredient decisions, weighed edible-minus-leftover, precisely computed homogeneous recipe fractions, user-defined conditional portion scenarios, and check-only correction are implemented locally. IndexedDB v4 preserves previous stores; backup payload v2 accepts v1. The visual model is still not qualified; no invented recipe/weight values or hidden-ingredient estimates. Representative measured nutrition validation, personal portion learning, Coach Sein structured memory/reminders, real-device QA, and release remain open.

## Phase 07.3 checkpoint

[RC4 polishing](PHASE-07.3.md) addresses the Coach send target on short viewports. [RC4 deployment](PHASE-07.3E.md) revealed missing response headers. [RC5 security and device validation](PHASE-07.3F.md) supersedes that deployment. The live HTTP checks now pass. Signed-in browser behavior, physical keyboard, standalone installation, accessibility, device performance, owner review and model qualification remain open. The pull request is still a draft.

[RC6 motion and Coach personalization](PHASE-07.3G.md) adds navigation feedback, an animated launch, optional Indonesian read-aloud and personal greetings. The single-owner display configuration stays outside Git. Signed-in checks and physical validation must use the new candidate.
