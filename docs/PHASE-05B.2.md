# Phase 05B.2 — Local AI Companion

## Implemented scope

This is the **experimental text-first companion foundation**, not a production-validated coach or food-photo recognizer. It follows Phase 04's v1 schema, local-only job transport, deterministic journal and separation of consultation from consumption.

- Browser: AI Companion from Coach Sein, Data dan privasi, or an existing meal / check result. Select the owner and explicitly type the text to analyze; select zero to 30 catalog candidates. The confirm/export screen contains only those selected inputs, opaque owner/job IDs, version, clarification metadata and deadline. No automatic journal/history/target/profile/photo transfer.
- AES-256-GCM with 128-bit tag, random salt 16 B and IV 12 B; PBKDF2-HMAC-SHA256 exactly 600,000 iterations; UTF-8 canonical JSON (RFC 8785 subset covering the contract's integer/string domain). Request SHA-256 over all fields except inputDigest. The authenticated header includes kind, salt, IV, KDF and version. Browser and Python share the original Phase 04 structural JSON Schema; validators additionally enforce owner, revision, date, media cap/hash/magic, input digest, duplicate IDs and deadlines.
- DB v3 adds jobs and questionBudgets. Browser persists **metadata only** for an exported job (no passphrase, input text, encrypted file or copy of media). Result is a temporary reviewable proposal. Expiry is 72 h; stale, cancelled, unknown, wrong-device, replayed, wrong-digest and wrong-revision results are refused. Editing/deleting a meal, converting analysis and restoring a backup invalidate/cancel pending work. Result content purged when the app runs after expiry; metadata expires seven days later. No timed task while browser is closed. The active job records the latest observed clock (updated during app activity); a backward jump over five minutes blocks import/display until corrected. This is a wall-clock safeguard, not a tamper-proof clock or protection against time manipulation while the app is completely closed. Backups omit jobs/results; store only bounded clarification key metadata (optional backwards-compatible v1 field). Bedrock journal nutrition and original encrypted backup field `data` remain compatible; companion job/result envelope uses schema's `ciphertext`.
- Three clarification keys per owner across jobs and same analysis converted to meal. Repeated key refused. Questions are counted on successful import, not just when answered, and passed as small non-sensitive key metadata to later jobs. If all three spent, additional questions are refused.
- Python `protein_companion`: doctor, process, benchmark. Starts a self-owned llama.cpp server on 127.0.0.1 only, random port and ephemeral API key, CPU-only, one slot, no web UI, no proxy, no stdout/stderr content logging, terminates child on exit/error. No shell invocation, no executable paths from packet, no prompt written to temp/plaintext files, no model download at runtime, no database access. Verify local GGUF magic, full model SHA-256 and server executable SHA-256 before startup. A chosen local binary/model must be obtained from trusted source; checksums do not prove a compromised system safe.
- Qwen3-0.6B (official Q8_0) is a **candidate**, not the final chosen model. Its generated JSON is restricted to intent, allowlisted candidate IDs and bounded question keys. Server constrained JSON plus Python validation; adapter builds safe proposal fields and question wording deterministically. Browser resolves IDs via its local source/versioned catalog; portions stay unknown and values do not come from the model. No model-authored nutrition totals, health advice, commands or write actions. Results are explicitly experimental and manually reviewed. To adopt a reference, use the existing meal correction or separate explicit check-to-log form; no automatic patch is applied.
- This phase supports `interpret_text` only. Schema includes vision and label job types, but runner returns a typed failure for unsupported kinds; no browser vision export control yet. Label OCR continues independently on phone. Phase 05B.3 targets visual/portion pipeline after empirical validation.

## Installation (Windows laptop; manual local setup)

1. Install Python 3.12 and Git if needed. Clone/update the repository after PR approval. Work from the `companion` directory.
2. Get the CPU (not CUDA) release ZIP of **llama.cpp** from its official [releases page](https://github.com/ggml-org/llama.cpp/releases). Development tested build b13810 / commit 2bbde6cd1 on Linux x86_64; Windows is not yet tested. Select Windows x64 CPU assets, verify published archive SHA-256 and extract the accompanying libraries beside llama-server.exe. Do not configure network URLs as model or executable paths.
3. Download [official Qwen3-0.6B-Q8_0.gguf](https://huggingface.co/Qwen/Qwen3-0.6B-GGUF/tree/23749fefcc72300e3a2ad315e1317431b06b590a) (639,446,688 bytes, ~610 MiB) to a local models directory. Release revision: `23749fefcc72300e3a2ad315e1317431b06b590a`; SHA-256: `9465e63a22add5354d9bb4b99e90117043c7124007664907259bd16d043bb031`. Apache-2.0 model; llama.cpp MIT. Model weights and binaries are not committed. This is a one-time network download, not an AI subscription.
4. In PowerShell:

```powershell
cd companion
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item config.example.json config.local
Get-FileHash C:\ProteinAI\llama\llama-server.exe -Algorithm SHA256
Get-FileHash C:\ProteinAI\models\Qwen3-0.6B-Q8_0.gguf -Algorithm SHA256
```

Edit `config.local` with local paths and verified hashes, retaining model ID/revision. Forward slashes work in Windows JSON. Start with 4 threads, 4096 context and one active job. Close memory-heavy programs before inference if needed. Package versions pinned to development environment; Windows wheel install and hardware benchmark still pending.

```powershell
.\.venv\Scripts\python.exe -m protein_companion doctor
.\.venv\Scripts\python.exe -m protein_companion doctor --inference
.\.venv\Scripts\python.exe -m protein_companion process "C:\path\to\job.proteinjob" --experimental
```

The --experimental flag is mandatory to invoke an unqualified model. Without it, the runner produces an encrypted failed result explaining the quality gate; manual journal/OCR stays available. The last command prompts for the passphrase (do not pass it on the command line). It writes a sibling .proteinresult, refusing overwrite; model failure can produce an encrypted failed-result packet, never made-up numbers. Move encrypted files through local USB/private local file transfer yourself. Import result into the original browser. Delete external copies afterwards. Passwords cannot be recovered; laptop and unlocked phone may still expose data to OS malware or other local users. Laptop is only needed during inference. No cloud fallback, paid API or public HTTP service.

## Quality gate and tests

```sh
npm test
npm run build
# Install Playwright Chromium and companion Python requirements first.
npm run test:e2e
cd companion
python -m unittest discover -s tests -v
python -m protein_companion benchmark fixtures/text-cases.json --output benchmark.local
```

Benchmark fixture holds 30 synthetic informal Indonesian intent/candidate cases (explicit consumption, future/consultation, corrections, another person's food, ambiguity). Report logs only case index, validation, intent accuracy, candidate exact-match, and latency; no user inputs. Benchmark must pass relevant PRD thresholds on Lenovo/Infinix before any automatic functionality. Technical valid JSON is **not** semantic accuracy. The initial real Qwen CPU smoke test produced valid structured output but misclassified an explicit consumption intention as none. Do not present this model as accurate or enable automatic logging. The 30-case exploratory text benchmark has completed (see below). Prompt/model tuning, held-out food-image and nutrition-error tests, physical Lenovo CPU/RAM and Infinix device performance remain release blockers. Current UI and manual journal stay available with laptop off.

Interop vector is synthetic (fixed salt and IV only for a known fixture; runtime always random). Tests cover Auth/tag tamper, wrong kind/password, JCS digest, expiry, owner/nonce/revision, replay, no journal changes, candidate allowlist, clarification budget, restore, and browser-Python encrypted file roundtrip. The E2E helper is explicitly synthetic; separate doctor/benchmark invoke actual model and runtime.

### Measured benchmark — 30 December 2026

[Sanitized machine-readable results](benchmarks/phase-05b2-qwen3-0.6b-text.json). Official model Q8_0, llama.cpp b13810, Linux development VM, 6 CPU threads, 4096 context. No user data. This is text-only synthetic testing, not the Phase 04 30-image/held-out nutrient-quality gate.

| Metric | Result |
|---|---:|
| Valid structured responses | 30/30 (100%) |
| Correct intent | 4/30 (13.3%) |
| Exact candidate set | 5/30 (16.7%) |
| Both correct | 4/30 (13.3%) |
| Per-job p50 | 15.092 s |
| Per-job p95 (nearest rank) | 49.594 s |
| Maximum | 62.283 s |

**FAIL semantic gate.** Qwen3-0.6B Q8_0 with this prompt is not selected for automatic functionality. Explicit --experimental opt-in required for actual text inference. No energy or protein accuracy claim, no automated logging, no cloud fallback. Compare improved prompt and a larger locally feasible model on equivalent synthetic and held-out cases before selecting production model. No peak RAM measurement and no real user-device latency guarantee.

Final application checks: 47/47 Node unit/integration; 7/7 Python tests; 8/8 browser E2E; production build passed.
