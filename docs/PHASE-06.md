# Phase 06 integration QA · 30 December 2026

Production build passed. Node 73/73, Python 14/14, Chromium 17/17 including one measuring latency. No merge or deployment. First regression attempt used an alternate local port and failed six origin assertions. All passed at the expected localhost:4173 without relaxing checks.

## NFR-03 synthetic desktop run

Use Node 24, project dependencies and Chromium. Run npm run build then CHROMIUM_PATH=/path/to/chromium npm run test:e2e -- performance.spec. The test reports timings without enforcing hardware-specific thresholds. Environment here used Linux Chromium 158 with 390 × 844 viewport and offline mode after service worker setup. Isolated database seeded by replicating one synthetic manual meal and its nutrient rows to 1,000 meals. Each of 30 warm reloads adds one 250 ml drink. Nearest-rank p95 uses observation 29 in sorted order. Opening ends after the water control is actionable. Saving includes button interaction through refreshed total on the day view.

| p95 in ms | Split build before projection | With projection | Proposed target |
|---|---:|---:|---:|
| Open | 4063 | 735 | 3000 |
| Save drink | 3502 | 507 | 1000 |

Independent runs, variable shared CPU. New writes include compact nutrient values in the item transaction. A journal containing legacy rows still reads full nutrient snapshots. Mixed format correction and restore passed, but these timing results apply only to newly written rows. Storage overhead was not measured. The largest JavaScript asset went from 557 to 222 kB. Initial JS totals about 534 kB. The offline shell still caches lazy modules.

## Remaining release checks

Repeat on Infinix Note 30 and Windows 11 i5-12450H, including virtual keyboard, screen reader, storage pressure and upgrades. Verify heavy process feedback within one second and independent AI latency. Prior vision qualification remains unresolved. No paid service, telemetry or external model integration added. Browser origin checks cover exercised flows only.
