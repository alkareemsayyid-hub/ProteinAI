# Phase 07.1 · Internal deployment and PWA installation

Release `0.3.0-rc.2` is a private QA candidate. PR #13 was already merged before this phase; no merge from this phase was performed. The branch is based on main at 9b43ffab22dca8596699c23cecc5ac4c68ceec64, whose tree matched the RC1 source. RC2 changes the release identity and includes reproducible third-party notices generated from installed runtime packages. The embedded worker buffer/base64-js/ieee754 source-map entries exactly matched npm tarballs 6.0.3/1.5.1/1.2.1. Original licenses are preserved. OCR language asset attribution and engine licenses are included. This is a dependency notice review, not a legal certification. There is no change to journal schema, rules or model qualification.

## Local validation

- `npm run rc:verify`: 29 static files, 12,915,607 bytes; SHA-256 `a7bebfd542bf55d1e915c8c13db046174612d129431910ff016404c6fcd8ec95`.
- Production build; packaging test (1), domain/database (73), Python (14), Chromium (21) all passed. Warm Linux offline p95 open 977 ms, save 516 ms for 1,000 synthetic meals and 30 repetitions.
- Standalone upgrade test RC1 → RC2 on loopback preserved synthetic water total and reopened offline.
- Standalone `scripts/pwa-install-check.mjs` passed Chromium CDP installability diagnostics (zero errors), 192/512 icons, standalone manifest, service worker, reload offline and synthetic water save. Physical installation remains untested.
- The host source checkout contains only verified site files and hosting metadata. The deployment tar contains 29 byte-identical assets plus one hosting manifest. No repository private-data, backup, photos, personal records, model files, dependencies, companion, credentials, database services or Functions were uploaded.

## Hosting decision

The planned direct Cloudflare Pages account was unavailable in this session. As an internal test, use the existing workspace's managed static Sites hosting (Cloudflare provider) with owner-only sign-in. Do not switch to a public audience, activate paid services, or grant users/groups. The canonical development source is still GitHub. The distinct hosting origin is meaningful: browser storage is per origin and per profile. A future move to direct Pages requires a verified backup and explicit restore. Do not enter personal data before checking the authenticated deployed headers and device behavior. No cloud journal storage or telemetry has been implemented. Site sign-in and infrastructure may have platform logs independent of the app.

## Install on Infinix Note 30

1. Open the verified private HTTPS URL in Chrome on Android while online. Sign in to the same ChatGPT workspace/account when prompted. Avoid in-app webviews.
2. In Profil → Data dan privasi → Kesiapan offline check version 0.3.0-rc.2 and service worker status. Use synthetic data until validation is complete.
3. Open Chrome's three-dot menu. Select **Install app** / **Add to Home screen** if available, then confirm. The wording varies by browser version. Open the new home-screen icon. If only a shortcut is offered, record that and keep the browser version for follow-up. Do not install from an unverified URL.
4. If OCR is needed, use Tambah → Foto makanan / label → Siapkan OCR offline while connected. Confirm that the assets are available.
5. In the installed app, record 250 ml synthetic water. Enable airplane mode, close and reopen from the icon. Verify 250 ml persists, and add another 250 ml. Confirm 500 ml. Open Coach, Riwayat and backup offline. If offline start fails, restore connection and report without clearing browser storage.
6. Return online. Verify encrypted backup in the QA profile. Retain it locally. Only after passing privacy and device checks move to a real journal.

## Install on Windows 11

Open the same URL in Chrome or Edge and sign in. Use browser install icon/menu (e.g. Chrome Install Protein AI or Edge Apps → Install this site as an app). Launch from Start or Apps. Repeat the synthetic offline checklist and record OS/browser version. Data does not automatically sync between Windows and Android. See Phase 06.2 for the separate physical QA worksheet and the 30-run performance check. Use RC2 bundle hash above. The user must physically select install and confirm; a headless diagnostic is not device installation.

## Rollback

Keep the prior tested source and RC1 artifact. If authentication or asset loading fails, stop and report. Do not clear data, overwrite journals or change the audience. Prefer a verified compatible redeployment on the same origin; preserve encrypted backups before changing origins. Report actual sign-in, header/worker, physical QA and deployment status separately.

## Deployment record · 30 December 2026

- Live internal URL: https://protein-ai-internal.workspace-sa-9836.chatgpt.site
- Sites project ID: appgprj_6b34b22e996881919e075ea774c00cc1
- Saved version: appgprj_6b34b22e996881919e075ea774c00cc1~appgver_4ae5e6463fd481919fbd2b98ef10bd6e
- Deployment ID: appgdep_6b34b3296c788191ab28f6ffbd085e54
- Hosting snapshot commit: c82a496f02c50213e8324d2c5fe32e08596b8997
- Status: succeeded. Re-read confirmed Cloudflare provider, live URL and custom allowlist of one account, zero groups or external visitors. No change to access policy.
- Deployed archive verified locally against RC2 SHA-256; no unverified files other than required Sites hosting manifest. The authenticated live HTTP headers, per-asset responses, service worker activation and real home-screen installation were not observed from this session. Complete those checks on the signed-in owner device before using personal journal data.

Chrome help: https://support.google.com/chrome/answer/9658361 (Android and desktop installation instructions). The platform's owner sign-in requires network for initial access. Offline behavior after sign-in on the live host remains a device QA item.
