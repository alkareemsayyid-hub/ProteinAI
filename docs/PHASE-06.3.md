# Protein AI · 0.3.0-rc.1

Internal release candidate. Publication status **HOLD**. Branch `rc/0.3.0-rc.1` derives from the head of PR #12 (0be857d614542b4dc4f34e92db03341f7d06fe9a). At consolidation, that commit was 29 commits ahead of main (59cc88165d8f5805fc51f0571b4d80d94628bdc3), zero behind. PRs #7–#12 preserve the implementation history. The consolidated draft PR #13 targets main directly. Review that PR as a single integration unit. Do not also merge the stacked PRs independently. After an authorized merge, confirm ancestry before closing redundant PRs. No branches are deleted here.

## Build locally from the reviewed candidate

Use Node 24+, pinned npm lockfile, companion venv and a disposable Chromium test profile. Verify current hosting terms and account permissions before publishing.

```sh
npm ci
npx playwright install chromium
node scripts/release-check.mjs
npm run rc:prepare
npm run rc:verify
```

The first command installs dependencies. Follow [device setup](PHASE-06.2.md) for Python. The automated check builds production, checks static assets, runs the candidate packaging test, domain and integration suite, Python and Chromium tests. Review p95 values manually. The separate prepare command stages a static directory even when browser/device verification has not happened. It grants no release approval. Candidate staging is immutable for a given version and content. If verified bytes change, increment the RC version in the package manifests and lockfile, then repeat the checks.

The app shows its version under Kesiapan offline in Data dan privasi. `release.json` is included in the precache. Version 0.3.0-rc.1 uses unchanged IndexedDB schema and existing encrypted backup format.

Local staging lives in the ignored directory `private-data/candidates/0.3.0-rc.1/`.
- `site/` is the only deployable directory.
- `manifest.json` is kept beside the site as local verification evidence. It lists path, size and SHA-256 per file, plus a deterministic bundle hash.
- `npm run rc:verify` checks the whole staged directory against that manifest.
- `npm run rc:devices -- private-data/windows.json private-data/infinix.json` requires passing worksheets for distinct Windows 11 and Infinix Note 30 devices with matching bundle hashes. The tool validates declarations, not the authenticity of the measurements.

## Verified local package

Bundle SHA-256: `85dc17f5491cc4424ae476edc099c3dba01c14c43f4fa724dff6ceb362f9faac` (28 files, 12,850,097 bytes). Package was initially built from installed dependencies. A separate clean npm ci against the locked registry dependencies succeeded after the offline cache miss. The clean production build reproduced the same bundle SHA-256. Direct Playwright download failed, but a temporary pinned Chromium 158.0.8127.0 binary was recovered via the npm package @sparticuz/chromium@158.0.1 (not an application dependency). The release-check runner passed all 73 Node tests, 14 Python tests, 21 browser tests and the candidate packaging test. The independent same-origin upgrade smoke passed from the previous Phase 06.2 build, preserving 500 ml synthetic water and opening offline with the new version. Warm offline p95: 809 ms open and 573 ms save, 30 repetitions each with 1,000 new-format synthetic meals. These are Linux results. No claim of passing physical device checks.

## Upgrade check

Keep a copy of the previous reviewed build in an ignored local directory. The standalone browser smoke serves baseline and candidate at the same loopback origin, writes only synthetic water, updates the service worker, verifies the version and restarts offline with the existing total. It requires working Chromium.

```sh
node scripts/upgrade-check.mjs private-data/baseline-06-2 private-data/candidates/0.3.0-rc.1/site
```

The baseline directory must contain the old tested static build. Capture it by building the reviewed PR #12 commit in a separate checkout if it is unavailable. Do not use a personal browser profile. Run physical migration, screen reader and device performance tests using the candidate version and hash, as described in Phase 06.2. Heavy-task status and vision accuracy remain open.

## Deployment plan for Phase 07

Candidate host: Cloudflare Pages static Direct Upload. Review [limits](https://developers.cloudflare.com/pages/platform/limits/), [upload steps](https://developers.cloudflare.com/pages/get-started/direct-upload/), [static headers](https://developers.cloudflare.com/pages/configuration/headers/) and [rollback](https://developers.cloudflare.com/pages/configuration/rollbacks/) again at deployment. The staged site fits the single-file 25 MiB limit and contains fewer than 1,000 files. Do not enable Functions, billing, cloud storage, telemetry or model services. Before deployment review runtime third-party notices and licensing, account MFA, repository permissions and free plan terms. No account or project has been created.

After approval, use the Direct Upload dashboard with the staged `site/` folder only. Do not upload the repo root, manifest beside site, backup, fixture, node_modules or companion. Use a stable HTTPS origin for the personal installation. The static UI may be publicly accessible to anyone with the URL. The noindex response header is a crawler instruction, not access control. Preview and production origins have separate journal storage. Moving to another origin requires explicit backup and restore. Do not enter personal data until the approved origin is confirmed.

Check HTTPS, expected `release.json` version, CSP and response headers, hashed asset cache policy, and an updatable `sw.js`. Open the installed PWA and prepare OCR while connected. Verify local journal, offline restart with laptop off, encrypted backup and restoration with synthetic data. Confirm no external network routing during the tested features. Compare staged evidence and actual deployed content. If the service worker is waiting, close all tabs before reopening. If a fault is found, stop use, preserve encrypted backups, and only roll back to a compatible reviewed build at the same origin. Retain previous tested bundle locally. Do not clear site data or lower the database schema to force an update.

## Remaining release gates

- Review consolidation and merge with owner direction. Recheck final main head and build.
- Repeat clean build, browser suite and upgrade after an authorized merge if final integrated assets differ.
- Current Infinix/Windows worksheets, actual OCR timing, accessibility and storage pressure.
- Runtime notices/license review and host smoke. Experimental Companion remains manually controlled. Do not market automated visual estimates as validated.
- Explicit decision to publish. No deployment, paid service, public data upload, or automatic tag/release created during this phase.
