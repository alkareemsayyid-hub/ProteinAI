# Protein AI — Phase 05A.1 starter v0.1.0

Baseline architecture: PRD v1.0, Phase 03.4 visual specification and Phase 04 Technical Design v1.0. The project is a **starter**, not a functional journal or a release.

## Run tests (no dependency install)
Node.js 24 or later:
```sh
npm test
```
15 deterministic test cases executed with Node 24.24.0 and passed. All values are synthetic fixtures; none are a personal recommendation.

## Run the UI shell on your laptop (internet for dependency install)
```sh
npm install
npm run dev
```
The React+Vite shell is not tested in this environment; npm registry access is not available. Dependency versions are initial candidates, not a verified lockfile. A fresh install may resolve newer versions. Before implementation continues, verify versions, licenses, install, compile, browser test, and commit the resulting lockfile. No hosting, external AI API, or deployment has been configured.

## Implemented
- Dependency-free TypeScript reference arithmetic using exact rationals (BigInt), strict bounded decimal input, per-mass/volume/serving/package computation, explicit provenance, unknown and incomplete nutrient states, duplicate ID guards.
- Jakarta local date and meal category boundaries.
- Hydration fraction helper and serving conversion.
- Lightweight React shell with Phase 03.4 colors, responsive CSS, no fabricated counts or targets.

## Next
- Confirm arithmetic storage representation (decimal snapshots as Phase 04 or exact rational serialization plus basis; current BigInt objects are in-memory only), compare to decimal.js/big.js, add serialization and domain validators before persisting.
- Install and typecheck scaffold, add actual UI assets/fonts, design S01–S16 based on Phase 03.4 and 03.5, not the starter layout.
- Add Dexie schema/versioned migrations, repository transaction boundaries, event ownership, idempotency, edit/delete, and tests.
- Add target version and water logging, local reference sources, PWA service worker and offline tests. No OCR or AI yet.
- Implement companion transport later, after security/availability decision and real device benchmarks.

No records are stored or uploaded by the shell. No service-worker/PWA install, camera, reminders, backup, chat, live inference or database implementation yet.
