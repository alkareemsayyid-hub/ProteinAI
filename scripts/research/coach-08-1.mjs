// Offline research only. No inference, microphones, personal data or network.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {smallTalk} from "../../apps/web/src/features/identity.ts";
import {localVoice, spoken} from "../../apps/web/src/features/speech.ts";

const read = path => readFileSync(new URL("../../" + path, import.meta.url));
const report = name => JSON.parse(read("docs/benchmarks/" + name + ".json"));
const cases = report("phase-08.1-coach-cases");
for (const [group, prefix] of [["social","S"], ["journal","J"], ["speech","V"]]) {
  assert.equal(cases[group].length, 10);
  cases[group].forEach(([id, prompt, expected], i) => {
    assert.equal(id, prefix + String(i+1).padStart(2, "0"));
    assert.ok(prompt.trim() && expected.trim());
  });
}
const identity = {name:"Tara", alias:"Bintang", first:"Dara", full:"Dara Tara"};
const hits = cases.social.filter(([,prompt]) => smallTalk(prompt, identity)).map(([id]) => id);
console.log("Social prompts matched by smallTalk only (not answer quality):", hits);

const local = {lang:"id-ID", default:false, localService:true};
const remote = {...local, default:true, localService:false};
const other = {...local, lang:"en-US", default:true};
const preferred = {...local, lang:"id_ID", default:true};
for (const [voices, expected] of [
  [[], undefined], [[other,remote], undefined], [[remote,local],local],
  [[other,local,preferred], preferred]
]) assert.equal(localVoice(voices), expected);
assert.equal(spoken("15 g, 50 g, 250 ml, 120 kkal"), "15 gram, 50 gram, 250 mililiter, 120 kilokalori");
console.log("Four simulated voice lists and one unit expansion passed. No audio rendered.");

// Compare matched v2 rows, not model output from a different prompt or device.
const prior = [];
for (const model of ["0.6b", "1.7b"]) {
  const rows = [];
  const subsets = [];
  let peakBytes = 0;
  for (const [name, fixture] of [["comparison","text-cases"],["challenge","text-challenge"]]) {
    const data = report("phase-05b2r-qwen3-" + model + "-" + name);
    assert.equal(data.promptVersion, "interpret-text-v2");
    assert.equal(data.modelId.toLowerCase(), "qwen/qwen3-" + model + "-gguf q8_0");
    assert.equal(data.fixtureSha256, createHash("sha256").update(
      read("companion/fixtures/" + fixture + ".json")).digest("hex"));
    assert.equal(data.rows.length, 10);
    const count = data.rows.filter(r => r.valid && r.intentCorrect && r.candidateExact).length;
    assert.equal(count, data.jointCorrect);
    subsets.push(count);
    peakBytes = Math.max(peakBytes, data.environment.peakServerRSSBytes);
    rows.push(...data.rows);
  }
  const ids = rows.map(r => r.caseId).sort();
  assert.equal(new Set(ids).size, 20);
  const ok = rows.filter(r => r.valid && r.intentCorrect && r.candidateExact).map(r => r.caseId);
  const times = rows.map(r => r.durationMs).sort((a,b) => a-b);
  assert.ok(times.every(ms => Number.isFinite(ms) && ms > 0));
  console.log({model, subsets, joint:ok.length, cases:ids.length,
    medianMs:(times[9]+times[10])/2, p95Ms:times[Math.ceil(times.length*0.95)-1],
    peakServerMiB:Math.round(peakBytes / 2**20)});
  prior.push({ids, ok});
}
const [a,b] = prior;
assert.deepEqual(a.ids,b.ids);
const shared = a.ok.filter(id => b.ok.includes(id)).length;
console.log({bothCorrect:shared, onlySmall:a.ok.length-shared, onlyLarge:b.ok.length-shared,
  neither:a.ids.length-a.ok.length-b.ok.length+shared});
console.log("Historical complete classification requests only. Voice and conversational scores unmeasured.");
