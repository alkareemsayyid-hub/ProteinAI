# Phase 05A.1 checkpoint

Status: partial implementation, not accepted for release and not a replacement for the approved high-fidelity UI. Domain is independent of React and persistence. Root npm workspaces instantiate initial repository layout. The source snapshot API is only a preliminary domain contract and not a validator for arbitrary imported JSON. BigInt rational arithmetic was chosen as a dependency-free test reference in this checkpoint; actual persistence and the approved decimal arithmetic dependency require evaluation. Do not persist raw BigInt through JSON. Precision is limited to 6 fractional digits for numeric inputs and 12 integer digits. Refuse unsupported precision rather than silently round serving quantities.

Covered test cases (full paths still pending): T14, T25, T26, T30, T32, T33, T34, T39; additional unit validation and time-zone/duplicate guards. Not covered: actual journal transaction idempotency, stale revision, profile eligibility, target versions, OCR, AI quality, schema and DB migration, end-to-end UI, privacy and offline behavior, actual device performance.

Keep data local. Do not treat unknown as zero. No API provider, remote DB or paid service in the starter.
