# RC3 — UI/UX refinement

Owner feedback: simplify visual hierarchy and copy, keep intentional spacing and red branding, center and elevate the main add action, and expose Profile at the right edge of the navigation.

## Changes

- Five equally sized bottom navigation slots: Hari Ini, Riwayat, Tambah, Coach, Profil. The red add control projects above the bar, with safe-area clearance and visible focus. Primary navigation remains on the four roots; detail/edit forms retain back navigation to avoid accidental interruption.
- Shared 4/8/12/16/24 px spacing rhythm, restrained heading sizes and card radii, consistent input and button styling. Light, dark and system themes remain.
- Dashboard prioritizes measured data; daily evaluation uses collapsible, aligned rows and displays missing data as a dash with an explanatory legend (never zero). Nutrient subtotals, target differences, source gaps and hydration basis remain available.
- History shows the current weekly summary and collapses the four-week drilldown, preserving day links, coverage and methodology.
- Coach has chronological message bubbles, compact suggested prompts, an input/send composer, on-demand chat limitations and a dedicated memory settings screen. A conversation still stores at most ten turns in session memory and clears when leaving Coach, including entering its settings; preferences persist separately on the device.
- Profile is a navbar destination with name, theme and a settings menu for nutritional targets, Coach memory, daily reminders and local data/privacy. Existing target editing, confirmation, scheduling, backup, OCR and Companion flows are retained.

No schema change, nutrition algorithm change, new network service or dependency. Same-origin deployment keeps the existing device-local IndexedDB namespace; do not clear browser storage to update. Real data is not used for automated tests.

## Verification

- TypeScript production build and candidate staging/verification passed. Bundle SHA-256: `611fecf933ac717ad3d45a77230d420ad8e749b63cfc480ba4d2d26713cd9c90`; 29 files, 12,925,043 bytes.
- 73 Node domain/repository/companion tests, 14 Python tests, candidate packaging test passed. The first browser run exposed duplicate empty-state text (six strict locator failures); it was corrected before staging and the final complete run passed all 22 tests, including the added 320/360/390/768/1366 px navigation, disclosure and chat checks.
- 30-run 1000-meal warm offline Chromium benchmark: p95 open 1473 ms, water save 769 ms. This is host evidence, not hardware evidence.
- Loopback same-origin RC2 → RC3 test preserved synthetic journal water and reopened offline. Desktop browser preview inspected light and dark themes. Physical mobile/desktop PWA install, keyboard inset behavior and authenticated live asset/header/worker verification remain pending.
- Candidate archive matched all 29 per-file hashes; the only extra file was the required Sites hosting manifest.

## Internal publication

- Public release is not authorized. RC3 was deployed to the existing owner-private site on 30 December 2026 (no change of audience, origin or database schema); no real journal data in the source or deployed assets.
- URL: https://protein-ai-internal.workspace-sa-9836.chatgpt.site
- Sites version: appgprj_6b34b22e996881919e075ea774c00cc1~appgver_5718f91eb97c819186656c42b5e68825
- Deployment: appgdep_6b34b7ea33848191aaeb103d7be6a67e (succeeded).
- Hosting snapshot commit: 2a092e9661dbe94854c8564d1794921d5dde6e2c.
- To update an installed PWA, reconnect, close all app windows/tabs on this origin and reopen; refresh again if the old service worker is still active. Verify `0.3.0-rc.3` in Profil → Data dan privasi → Kesiapan offline. Never clear site data just to update. See physical QA guidance in [Phase 07.1](PHASE-07.1.md).
