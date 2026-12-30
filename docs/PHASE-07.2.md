# Phase 07.2 · Device testing & user feedback

**Status: QA in progress / HOLD for public release.** Test the existing private RC3, not RC2. The device baseline is immutable. This phase adds a test and QA documentation only; no runtime, database, pricing, access policy, or deployment change.

## Candidate & observed evidence

- RC3 source: PR [#15](https://github.com/alkareemsayyid-hub/ProteinAI/pull/15), head `47d6ee353db56f346485aedf4d216f28e9a80e4e` at start of testing (open and unmerged). This QA branch is stacked on it; merge #15 before this branch, or retarget after owner review.
- Site: [Protein AI Internal](https://protein-ai-internal.workspace-sa-9836.chatgpt.site), published version 2, deployment `appgdep_6b34b7ea33848191aaeb103d7be6a67e`. Metadata check confirms active owner-only audience (one account, zero groups, zero external visitors). This is a control-plane check, **not** an authenticated live HTTP check.
- Bundle SHA-256 `611fecf933ac717ad3d45a77230d420ad8e749b63cfc480ba4d2d26713cd9c90` (29 files, 12,925,043 bytes); `npm run rc:verify` passed and local production dist matches the staged candidate byte-for-byte.
- Previous RC3 evidence: 73 Node, 14 Python and 22 browser checks passed, including 30 iterations with 1,000 synthetic meals (p95 open 1473 ms, save 769 ms) and same-origin RC2 → RC3 upgrade. See [RC3 refinement](UI-REFINEMENT-RC3.md). These results are from the Linux host, not phones.
- New RC3 installability smoke: Chromium CDP installability errors empty; standalone manifest and icons, service worker control, offline reload and synthetic 250 ml save passed against local production preview.
- New device-emulation tests: mobile 390×844, 844×390, 320×568 and shortened 320×330 with touch enabled; centered add and rightmost Profile, 44 px minimum navbar targets, dark theme, short-height Coach compose/send after scrolling, offline water save and reload, no external application requests/errors. Desktop Tab order, Enter on Profile/Coach, short-height form submission and layout fit passed. Real virtual keyboard, TalkBack, Narrator, physical rotation and installation have not been verified.

### Issue log

| ID | Severity | Evidence | Next step |
|---|---|---|---|
| QA-072-01 | Medium; raise to High if navigation causes draft loss on device | In Chromium touch emulation, viewport 320×330 after focusing Coach input and filling a question: initial send-button center hits the fixed **Buka profil** button instead of **Tanya**. Scroll the composer into the visible region and the send succeeds; no horizontal overflow. This is not proof of real IME behavior. | Owner confirm using keyboard open on phone, including landscape. If reproduced, prioritize avoiding nav/composer overlap in next candidate; rerun the same test; do not mark physical keyboard gate passed based on workaround alone. |
| QA-072-02 | Release gate | Actual signed-in live headers, worker activation and cache behavior on managed hosting not yet observed. | Verify on owner laptop and phone before real personal data. |
| QA-072-03 | Release gate | Physical device performance, installation and screen reader evidence not provided. | Collect both verified worksheets and user feedback. |

The first device-emulation run caught QA-072-01. The revised test explicitly checks hit-testing after scrolling, rather than claiming direct visibility on the shortened screen. Keep the issue open; the runtime was not patched in this phase.

## Quick owner test (10–15 min per device)

Use the same private HTTPS origin. No sign-in details, personal meals, photos, encrypted backup, passwords or real profile data should be sent to maintainers. Do not clear site data or restore a synthetic backup into a real journal. Use a **separate empty QA browser profile** (or separate browser) for all writable tests; if there is personal data and isolation is unavailable, perform read-only UI checks and report the rest as pending. All amounts below are mock records, not instructions to consume anything.

1. **Version / install:** open online in Chrome Android (Infinix Note 30) or Chrome/Edge Windows 11. Sign in with the owner account if requested. Go to Profil → Data dan privasi → Kesiapan offline; verify `0.3.0-rc.3` and service worker status. Install from browser menu if offered; launch from home screen/Start. Record whether installed standalone, shortcut only, or not offered.
2. **Navigation / aesthetic:** open Hari Ini, Riwayat, **+**, Coach, Profil. Inspect red raised center action, rightmost Profile, readability, consistent gaps and light/dark themes. Rotate phone or resize laptop. Look for text clipping, excess empty space, overlaps and unexpected scroll.
3. **Coach keyboard:** open Coach, enter a synthetic question such as “Berapa air hari ini?” and send with the keyboard visible. Repeat in landscape. Check if input or send is overlapped by the nav, if a tap navigates to Profile, whether text is lost, and whether scrolling restores access. Do not mark keyboard passed if sending requires an unexpected workaround.
4. **Journal:** in the separate empty QA profile only, add one mock consumption via + → Catat konsumsi. Enter a synthetic name and label values (e.g. 100 kkal and 8 g protein for testing); ensure it appears once. Koreksi a value, verify the updated entry, and check Riwayat. Separately try Cek gizi without recording; journal count must not increase. Note unknown nutrients are displayed as unknown, not zero.
5. **Offline:** in that QA profile, create a mock 250 ml water record. Once service worker is ready, turn off network; close and relaunch the app. Verify the same record is present and can be revised/added to with another mock 250 ml (total 500 ml). Open Coach, Riwayat and Profil while offline. Reconnect afterwards. Initial sign-in and OCR assets may require connectivity.
6. **Read-only privacy check:** open Profil → Data dan privasi → Cadangan terenkripsi. Confirm accessible. If comfortable, in the synthetic profile only, export and restore the test backup following the full gates below; never share the file or passphrase. Check denial/cancellation of camera/file picker still leaves manual input available. Verify focus/labels by keyboard, TalkBack or Narrator.

## Complete physical release gates (not replaced by quick test)

Follow [Phase 06.2](PHASE-06.2.md) using the RC3 test build and its current SHA-256, not the older hash. Generate the 1,000-record encrypted **synthetic** fixture locally on the technical QA laptop (`node scripts/device-fixture.mjs`); its printed password belongs to that fixture only, keep it local. Use isolated browser profiles for restores and upgrade testing. Ensure the fixture matches the WIB testing day. Do not share or commit fixture, real backups, local worksheets, raw recordings or passphrases.

- Device/OS/browser exact versions, install/standalone, rotation, keyboard, screen readers, camera denied/fallback, update preserves history, backup/restore, offline restart and no unexpected app network requests must be observed per device.
- On Windows in the authenticated live site, DevTools → Network: inspect the document and /sw.js and /release.json (network responses, not merely cached responses). Confirm the intended security/CSP/noindex and cache policies from the staged `_headers` including `connect-src 'self'` and `Cache-Control: no-cache` for sw.js and release.json, actual RC3 release identity, static assets loading, and app runtime not sending journal data to external origins. Managed hosting may handle headers differently; report any mismatch without exposing cookies, auth headers or HAR files. Platform sign-in traffic is distinct from the app. A missing policy or live asset failure is an open gate.
- Measure with 1,000 mock meals, 30 raw samples for each metric: p95 open ≤ 3000 ms; save ≤ 1000 ms; visible heavy-process status ≤ 1000 ms. Time OCR separately. A quick owner test is not this benchmark and does not qualify any vision model.
- Create one blank worksheet per device from repository root:

```powershell
New-Item -ItemType Directory -Force private-data
node scripts/device-results.mjs | Set-Content -Encoding utf8 private-data/windows.json
node scripts/device-results.mjs | Set-Content -Encoding utf8 private-data/infinix.json
```

Fill `bundleSha256`, exact device, OS, browserVersion, and only mark checks `true` after they pass. Preserve `null` for untested and `false` for failures. Enter all 30 actual timings per metric (no invented values). Verify with:

```sh
npm run rc:verify
npm run rc:devices -- private-data/windows.json private-data/infinix.json
```

## Feedback — return this short form in chat

Repeat for phone and laptop; use **OK / GAGAL / BELUM** and short descriptions only. Screenshots optional: crop or hide personal data.

```text
Perangkat + OS + versi browser:
Versi aplikasi:
Instal PWA:
Navbar (+ tengah, Profil kanan):
Tampilan (gap / teks / dark mode):
Coach saat keyboard terbuka + landscape:
Catat / koreksi / riwayat:
Offline tutup-buka:
Backup / privasi:
Nilai kenyamanan UI (1–5):
Hal paling mengganggu:
Langkah untuk mengulang bug (tanpa data pribadi):
```

## Exit criteria

Hold until both real-device reports on RC3 (or an explicitly validated successor), authenticated hosting checks, acceptance of visual layout, and issue triage/retests are complete. Real-device testing results and user ratings are **not** recorded yet. No public release or merge performed by this phase. No real nutrition records, screenshots, sign-in details or usage telemetry collected.
