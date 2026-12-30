# Phase 05B.3 — Visual food intelligence (experimental checkpoint)

## Scope and decision

Implement the local photo transfer, model/runtime boundary, explicit review, multi-image candidate deduplication, and source-backed household portion conversion without claiming unverified image accuracy. This checkpoint does **not** qualify any visual model for routine use. The model is not bundled or downloaded automatically, and the manual journal, deterministic nutrient calculation, reference catalog and label OCR work without it. No paid API, cloud database, external photo inference, or new recurring service cost.

### Workflow

1. **Tambah → Foto makanan / label**: choose **Cek gizi saja** or **Catat konsumsi** explicitly, select food/porsi as photo type and attach up to five images. Start with check-only where intent is exploratory. Label images continue through browser OCR only. Photos are sanitized into JPEG and stored in IndexedDB, temporary for 72 hours.
2. Save the manual check or consumption. Open **Analisis foto via laptop** from its detail. Choose the actual images to include, in order: first is the main view, subsequent images are additional angles of the same food, not portions to sum. Choose compatible catalog candidates explicitly (up to 30; common reference set is optional). The local keyword search is not sent in the visual packet.
3. Export the password-protected `.proteinjob` and transfer it yourself. No network or running laptop is necessary for the normal journal/OCR; experimental visual inference needs the laptop while processing. Import the encrypted `.proteinresult`. The result is a proposal and does not change nutrition values, consumption intent or journal totals.
4. Review the per-view observations and at most three clarifications per record, then select only matching catalog items. Opening the correction draft replaces the component list only in the draft, not in storage. The gram field starts empty. Add known oils, sauces, sugar and other ingredients yourself; if unknown, leave those facts unknown. Model output cannot choose grams, added sugar, calorie amounts or hidden ingredients.
5. Confirm the correction after checking ingredient identities, preparation, quantities and source. A check-only edit updates the same analysis and never logs consumption. A logged meal edits the existing revision, rather than appending or double-counting it. Cancel/back leaves the stored record unchanged.

### Trust boundaries

- Existing v1 AES-GCM/PBKDF2 envelope and SHA-256 input digest; explicit consent for each selected food photo. Only selected photos, candidate metadata, record IDs, revision and clarification keys are included. No journal/profile/target history is included. The job database stores metadata and temporary imported proposals, not plaintext photo bytes; source photos remain in the media store, and exported photo bytes are encrypted.
- Visual jobs require an empty text payload, one main and zero to four additional angles, at least one catalog reference, JPEG/PNG/WebP magic and canonical base64/digest validation. Browser emits sanitized JPEG only. Job expiry cannot exceed any included photo expiry. Import rechecks same owner, revision, active media, nonce, digest, job status, candidate allowlist, question budget, expiry and current catalog. Deleting a photo invalidates associated pending/proposed results. Expiry and edits invalidate results; jobs/results are excluded from backup. A downloaded file cannot be remotely erased; delete transferred packets/results manually from the phone and laptop when finished.
- Local llama.cpp server binds loopback with random API token, CPU-only, no auto projector download and no request logging; model and projector are independently SHA-256 verified. Pillow validates dimensions and format, rejects animated input, and re-encodes in memory at max 768 px. One view per model call, structured output restricted to quality and candidate indices. Union deduplicates candidate IDs, never weight or count; uncertain/conflicting views ask clarification. Structural validation cannot guarantee correct visual semantics. No numeric model output imported.
- Photos are not encrypted at rest by IndexedDB itself. Use device lock and preserve encrypted, photo-free backup. No cross-device sync introduced.

## Household portion source

`scripts/build_portions.py` extracts 146 positive, named weight measurements for 49 of the 50 selected foods from the exact same verified USDA FDC SR Legacy 2018-04 archive as the existing nutrition catalog (CC0, [official downloads](https://fdc.nal.usda.gov/download-datasets/)). Source: `food_portion.csv` and `measure_unit.csv`. Archive SHA-256: `b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0`. Reproduce with `python scripts/build_portions.py /path/to/verified-archive.zip`.

Explicitly choose a matching food, source measure and quantity; formula: gram weight × selected quantity / source base quantity. Example (not a universal bowl): FDC rice 169757, portion ID 85462, 1 cup = 158 g; 0.5 cup = 79 g. No local utensil or dish geometry equivalence is assumed, and no visual weight regression is used. Conversion is exact rational until a six-decimal estimate boundary; validation independently re-derives the amount and requires matching source. Household provenance (source ID and count) persists in the item and its backup; snapshots carry estimate status. Editing amount or reference clears the household association. Missing measurements remain unknown; source-backed nutrients are still calculated using the existing exact domain engine. Added sugar remains separate from total sugar.

## Visual model benchmark: FAIL, not qualified

Candidate: ggml-org/SmolVLM-500M-Instruct-GGUF, Q8_0, pinned revision [72e986006ef53e37cdd3f6d4241c90b0f01df376](https://huggingface.co/ggml-org/SmolVLM-500M-Instruct-GGUF/tree/72e986006ef53e37cdd3f6d4241c90b0f01df376). Model 436,806,912 bytes, projector 108,783,360 bytes (~520 MiB combined). Original [SmolVLM-500M-Instruct](https://huggingface.co/HuggingFaceTB/SmolVLM-500M-Instruct). llama.cpp b13810 CPU local runtime, 6 threads, context 4096, per-call timeout 180 s, Linux development VM. Model/projector/server hashes in the [raw report](benchmarks/phase-05b3-smolvlm-500m-smoke.json); no binaries or photographs committed.

Five smoke scenarios, three real public food photos, one synthetic white negative, one repeated-image multi-view duplicate (not true differing angles). All cases used the same six candidate references. Public test sources (download separately, verify SHA-256 of original input in report):

- `rice.jpg`: Douglas Perkins, [Bowl of white rice 01.jpg](https://commons.wikimedia.org/wiki/File:Bowl_of_white_rice_01.jpg), CC0.
- `banana.jpg`: Martin Thoma, [Ripe-bananas.jpg](https://commons.wikimedia.org/wiki/File:Ripe-bananas.jpg), CC0.
- `apple.jpg`: mali maeder, [Apple15112024.jpg](https://commons.wikimedia.org/wiki/File:Apple15112024.jpg), CC0.
- Synthetic blank generated in memory; no personal data.

**Actual results: 5/5 structurally valid, 0/5 exact candidate sets.** Four food-containing scenarios missing the expected food; blank yielded five false-positive candidates. Median 21.836 s per scenario; max 48.262 s; Linux server peak RSS 1,046,900,736 bytes (~0.98 GiB), excluding browser/system memory and not measured on user's Lenovo. This model is rejected for routine recognition. Valid JSON is not recognition accuracy. No nutrition error or portion accuracy can be measured from these photos because no measured ingredient weights/nutrient ground truth were available.

For reproducibility only (do not install as a prerequisite): copy `companion/config.vision.example.json` to an untracked local config, point to verified local files and provide the actual OS-specific binary hash. Install dependencies from `companion/requirements.txt` in a Python venv. From companion with `PYTHONPATH=.`:

```sh
python -m protein_companion --config config.vision.local benchmark-vision fixtures/visual-smoke.json --image-dir /path/to/public-fixtures --output smoke.json
python -m protein_companion --config config.vision.local process /path/to/input.proteinjob --experimental
```

The second command requires explicit experimental opt-in; without it the CLI returns an encrypted failed result. No model is enabled by default. An owner need not download any model now.

## Remaining acceptance work

- Better independently evaluated CPU visual candidate(s); potential fine-tuning or language-independent candidate retrieval only if justified by measured results. At least the planned 30-case representative Indonesian food/negative/multi-view set with weighed component/recipe ground truth and preregistered Phase 04 numeric gates, including hidden ingredients, unseen dishes, source coverage and honest abstention. Test visual quality and manual input/review separately. No automatic image-to-grams or image-to-calories claim.
- Actual Lenovo i5-12450H/16 GB/UHD and Infinix Note 30 device tests, app security/privacy audit, 1,000-row performance, final release acceptance. No phone AI runtime requirement.
- Remaining Phase 05B: robust mixed-dish reference/recipe resolution, measured portion uncertainty and hidden-ingredient clarification; later Coach Sein/memory/reminder features as planned. WhatsApp and live voice deferred. No deployment or sync change in this phase.

## Regression checks

51/51 Node unit/integration tests, 14/14 Python protocol/adapter tests, 9/9 Chromium end-to-end tests, and TypeScript/Vite production build passed. The new browser test uses synthetic photos and a synthetic Python proposal (not a visual model) to verify a real encrypted offline transfer/import, explicit candidate confirmation, blank gram field, source-backed household conversion to 79 g, nonconsumption update, no external requests and no horizontal overflow at 360 px. The real model's separate public image smoke test failed. Vite warns about a main JS chunk slightly above 500 kB uncompressed (about 159 kB gzip); optimize in later performance work.
