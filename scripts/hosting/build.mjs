// Run on a verified local candidate. Only its public assets enter the Worker module.
import {readFileSync, writeFileSync, mkdirSync, lstatSync} from "node:fs";
import {join, dirname, extname} from "node:path";
import {gzipSync} from "node:zlib";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";

const [candidate, output] = process.argv.slice(2);
assert(candidate && output, "Pass candidate directory and output module");
const manifest = JSON.parse(readFileSync(join(candidate, "manifest.json"), "utf8"));
const types = {
  ".html":"text/html; charset=utf-8", ".js":"text/javascript; charset=utf-8",
  ".css":"text/css; charset=utf-8", ".woff":"font/woff", ".woff2":"font/woff2",
  ".txt":"text/plain; charset=utf-8", ".png":"image/png", ".svg":"image/svg+xml",
  ".json":"application/json", ".webmanifest":"application/manifest+json", ".gz":"application/gzip"
};
const contents = new Map();
const hash = createHash("sha256");
const site = join(candidate, "site");
assert(lstatSync(site).isDirectory());
for (const {path, bytes, sha256} of manifest.assets) {
  assert(/^(?:(?:assets|ocr)\/)?[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(path) && !contents.has(path));
  const file = join(site, path);
  assert(lstatSync(dirname(file)).isDirectory() && lstatSync(file).isFile());
  const data = readFileSync(file);
  assert.equal(data.length, bytes);
  assert.equal(createHash("sha256").update(data).digest("hex"), sha256, path);
  contents.set(path, data);
  hash.update(JSON.stringify([path, bytes])).update(data);
}
assert.equal(hash.digest("hex"), manifest.bundleSha256);
const sw = contents.get("sw.js").toString();
const shell = JSON.parse(sw.match(/ASSETS=(\[.*?\]), OCR=/)[1]);
const ocr = JSON.parse(sw.match(/OCR=(\[.*?\]);/)[1]);
assert.deepEqual([...shell, ...ocr, "sw.js", "_headers"].sort(), [...contents.keys()]);
const rules = new Map();
let current;
for (const line of contents.get("_headers").toString().split(/\r?\n/)) {
  if (!line.trim()) continue;
  if (line.startsWith("/")) {
    assert(!rules.has(line));
    current = {};
    rules.set(line, current);
  } else {
    const [,key,value] = line.match(/^\s+([A-Za-z-]+):\s+(.+)$/);
    assert(!Object.hasOwn(current, key));
    current[key] = value;
  }
}
const policy = rules.get("/*");
assert.deepEqual(Object.keys(policy).sort(), ["Content-Security-Policy", "Permissions-Policy",
  "Referrer-Policy", "X-Content-Type-Options", "X-Robots-Tag"]);
assert.deepEqual(rules.get("/"), rules.get("/index.html"));
const files = {};
for (const [path, data] of contents) {
  if (path === "_headers") continue;
  const type = types[extname(path)];
  assert(type, path);
  const directive = rules.get(path.startsWith("assets/") ? "/assets/*" : "/" + path);
  const cache = directive?.["Cache-Control"] ?? "no-cache";
  if (cache.includes("immutable")) assert(/^assets\/.+-[a-zA-Z0-9_-]{8}\.(?:js|css|woff2?)$/.test(path));
  const gzip = gzipSync(data, {level: 9});
  const compress = gzip.length + 256 < data.length;
  files["/" + path] = [type, cache, compress, (compress ? gzip : data).toString("base64")];
}
const source = readFileSync(new URL("./worker.js", import.meta.url), "utf8")
  .replace("/* ASSET_TABLE */ null", () => JSON.stringify(files))
  .replace("/* SECURITY_HEADERS */ null", () => JSON.stringify(policy));
mkdirSync(dirname(output), {recursive: true});
writeFileSync(output, source);
console.log("Worker built", manifest.version, manifest.bundleSha256, Object.keys(files).length, "routes plus root");
