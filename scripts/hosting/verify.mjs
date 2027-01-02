// Verify the actual generated module offline, without linking a live account or site.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {join, resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {createHash} from "node:crypto";

const [candidate, output] = process.argv.slice(2);
const {default: worker} = await import(pathToFileURL(resolve(output)));
const {assets} = JSON.parse(readFileSync(join(candidate, "manifest.json"), "utf8"));
const fetchPath = (path, method = "GET") => worker.fetch(new Request("https://qa.invalid" + path, {method}));
function security(response) {
  const h = response.headers;
  assert.equal(h.get("x-content-type-options"), "nosniff");
  assert.equal(h.get("referrer-policy"), "no-referrer");
  assert.equal(h.get("permissions-policy"), "camera=(self), microphone=(), geolocation=()");
  assert.equal(h.get("x-robots-tag"), "noindex, nofollow");
  assert.equal(h.get("content-security-policy"), "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'");
}
let count = 0;
for (const {path, sha256} of assets) {
  if (path === "_headers") continue;
  for (const route of (path === "index.html" ? ["/", "/index.html"] : ["/" + path])) {
    const response = await fetchPath(route + "?test=1");
    assert.equal(response.status, 200, route);
    security(response);
    assert.equal(response.headers.get("cache-control"),
      route.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache");
    const type = response.headers.get("content-type");
    if (path.endsWith(".js")) assert.match(type, /^text\/javascript/);
    if (path.endsWith(".html")) assert.match(type, /^text\/html/);
    if (path.endsWith(".css")) assert.match(type, /^text\/css/);
    if (path.endsWith(".gz")) assert.equal(type, "application/gzip");
    assert.equal(createHash("sha256").update(new Uint8Array(await response.arrayBuffer())).digest("hex"), sha256, route);
    const head = await fetchPath(route, "HEAD");
    assert.equal(head.status, 200);
    assert.deepEqual([...head.headers], [...response.headers]);
    assert.equal(head.body, null);
    count++;
  }
}
for (const path of ["/_headers", "/.openai/hosting.json", "/server/index.js", "/assets/missing.js", "/unknown"]) {
  const r = await fetchPath(path);
  assert.equal(r.status, 404);
  assert.equal(r.headers.get("cache-control"), "no-store");
  security(r);
}
const post = await fetchPath("/", "POST");
assert.equal(post.status, 405);
assert.equal(post.headers.get("allow"), "GET, HEAD");
security(post);
console.log(count, "GET/HEAD route pairs passed, including security policy, cache, bytes, 404 and 405 checks.");

// Synthetic fixtures only. Service access alone has no signed-in user.
const ownerUrl="https://qa.invalid/coach-profile.json";
const dummy={name:"Tara",alias:"Bintang",first:"Dara",full:"Dara Tara"};
const env={COACH_DISPLAY_PROFILE:JSON.stringify({...dummy,extra:"ignored"})};
const signed=new Request(ownerUrl,{headers:{"oai-authenticated-user-id":"fixture"}});
assert.equal((await worker.fetch(new Request(ownerUrl),env)).status,401);
assert.equal((await worker.fetch(signed,{})).status,404);
const personal=await worker.fetch(signed,env);
assert.equal(personal.status,200);
assert.equal(personal.headers.get("cache-control"),"private, no-store");
security(personal);
assert.deepEqual(await personal.json(),dummy);
console.log("Profile isolation and display field checks passed.");
