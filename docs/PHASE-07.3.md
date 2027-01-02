# Phase 07.3 · Bug fixing, UI/UX polishing & final optimization

**RC4 checkpoint.** For current status see [RC5 validation](PHASE-07.3F.md). See [Phase 07.3E](PHASE-07.3E.md) for deployment evidence, the header mismatch and device validation. Public release remains on hold.

## Changes

- **QA-072-01:** share the navbar clearance with the Coach composer; on short screens (height ≤ 500 CSS px) keep Coach navigation in normal page flow instead of overlaying the send control. Restore fixed navigation on return to a full-height screen.
- Request content-resizing virtual keyboard behavior where supported by the browser and provide a visual-viewport resize fallback. When the focused form is outside the shortened viewport, scroll it into view. This is not proof of physical IME compatibility.
- Honor safe-area insets, keep text inputs readable on coarse-pointer devices, wrap long greeting/history/detail labels and preserve keyboard focus feedback, dark mode, DM Sans and the existing red visual identity. No redesign, new dependency or database migration.
- Group meals and reviews by date for history rendering/search rather than repeatedly scanning all meals and reviews; reuse Indonesian date/number formatters. Preserve full-day totals even when filtered by a matching food name.
- Align root, workspace packages, lockfile and production release metadata at `0.3.0-rc.4`.
- Regression: short-viewport test must hit the send button without test-side scrolling, verify nav layout recovery, and retain offline water persistence. History search/date regression verifies whole-day totals. Benchmark now fails if p95 open > 3,000 ms or save > 1,000 ms.

## Local evidence (30 Dec 2026)

| Check | Result |
|---|---|
| Node domain/repository/companion tests | 73/73 passed |
| Python companion tests | 14/14 passed |
| TypeScript + Vite production build | Passed |
| Short-viewport Coach and desktop keyboard tests | 2/2 passed, including direct 320×330 send hit target |
| Full Playwright suite | Passed per retained `test-results/.last-run.json` with zero failed tests; suite lists 25 tests in 7 files |
| Performance test (1,000 synthetic meals, 30 samples per metric) | Suite passed with enforced thresholds p95 open ≤ 3,000 ms and save ≤ 1,000 ms |
| Candidate fail-closed test | 1/1 passed against final RC4 build |
| Same-origin upgrade from local hosted RC3 dist | Passed; synthetic journal retained, offline restart worked |
| Staged bundle inventory and hash | Verified again on 31 Dec; production dist matches all 29 staged assets |

All observations above are Linux/Chromium development-host results using synthetic fixtures. The original benchmark stdout (exact p95 and 30 raw samples) and installability smoke stdout were not retained across the executor restart; do not substitute prior RC3 numbers or claim an independent new PWA installability pass. The retained Playwright suite status and its enforced thresholds establish the benchmark gate **in emulation only**. Physical installation, screen reader and actual keyboard behavior are still unverified. The first baseline browser launch using the system wrapper failed because that executable was absent; the subsequent successful device and full suite used the available standalone Chromium 158.0.8127.0.

## Immutable candidate

- Version: `0.3.0-rc.4`
- SHA-256: `745090a47ce2622cebc187213d8b164974cb17eafe5e3ccdcf11c0073a3ae184`
- 29 files, 12,927,996 bytes (includes optional offline OCR assets).
- RC3 comparison: 29 files, 12,925,043 bytes. RC4 adds 2,953 bytes; no claim of bundle-size reduction.
- Local stage: `private-data/candidates/0.3.0-rc.4/site` (ignored by Git).

Reproduce:
```sh
npm ci
npm test
npm run build
node --test scripts/candidate.test.mjs
npm run test:e2e
npm run rc:prepare
npm run rc:verify
```
Use Node 24+, a working Chromium executable (or Playwright Chromium), and the companion environment for Python tests. Run the same-origin upgrade smoke with separately staged RC3 and RC4 directories; do not point it at a real user's browser profile or personal data.

## Remaining gates / next steps

| Issue | Disposition |
|---|---|
| QA-072-01 | Browser regression passed; verify on Infinix Note 30 and Windows 11 with genuine keyboard, rotation and standalone mode before closing. |
| QA-072-02 | Internal deployment succeeded. HTTP checks found missing headers and different cache directives. Verify the browser session and resolve the mismatch before public release. |
| QA-072-03 | Device worksheets, physical 30-sample benchmarks, heavy-process status, screen-reader, backup/restore, camera fallback and owner feedback pending. |
| Model qualification | Experimental companion/vision restrictions unchanged. No AI journal writes. |

Follow the isolated synthetic QA protocol in [Phase 07.2](PHASE-07.2.md) and [Phase 06.2](PHASE-06.2.md), using the [RC4 bundle and device worksheets](PHASE-07.3E.md). No real records, credentials, backups, telemetry or model weights are included. No billing, external API or schema change. Do not merge stacked branches or publish publicly without owner direction.
