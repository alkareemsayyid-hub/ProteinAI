# Protein AI — repository development instructions

## Product
Personal nutrition and hypertrophy companion (Coach Sein). Follow PRD v1.0, Phase 03.4 design, and Phase 04 architecture. Mobile-first web app; preserve the distinct red visual identity. Do not add features or paid infrastructure without owner approval.

## Safety and privacy
- Target Rp0 additional service fees. Do not enable billing, paid APIs, cloud storage of personal nutrition or telemetry. Never commit credentials, real user data, photos, backups, or model weights.
- Local-first data; deterministic nutrition calculations with provenance. AI outputs are proposals, not authoritative figures or unrestricted database writes.
- Unknown nutrients are not zero; added sugar is separate from total sugar. Preserve distinction between nutrition consultation and actual consumption.
- Coach is direct and supportive; no compensatory exercise, punishment, unsafe restrictions, or diagnosis.
- Use synthetic fixtures and verify tests. State limitations honestly.

## Workflow
This repository is the canonical source for development. Inspect the current branch and code before editing. Keep focused commits; use branches and pull requests for substantive changes; do not overwrite unrelated work or merge without owner direction. Run applicable checks, document limitations and provide commit/PR URLs. Do not deliver development as ZIP files.

## Architecture and next work
See README.md and docs/IMPLEMENTATION.md. The manual local journal is implemented in Phase 05A. Validate the branch and pending gates in docs/IMPLEMENTATION.md. Next: Phase 05B nutrition catalog, label OCR, media lifecycle and local companion; preserve working journal and run regression tests. Preserve previously agreed requirements.
