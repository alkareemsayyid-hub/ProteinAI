// Run against the production service worker, with a deliberately unavailable network.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";

const base = "https://qa.invalid/";
function setup() {
  const listeners = {};
  const entries = new Map();
  const removed = [];
  let response;
  const cache = {
    async addAll(requests) {
      for (const request of requests) {
        assert.equal(request.redirect, "error");
        assert.equal(request.cache, "reload");
        assert.equal(new URL(request.url).origin, new URL(base).origin);
        entries.set(request.url, request.url);
      }
    },
    async match(key) { return entries.get(key); },
    async put(key, value) { entries.set(key, value); }
  };
  const self = {
    location: {href: base + "sw.js"},
    clients: {async claim() {}},
    addEventListener(name, callback) { listeners[name] = callback; }
  };
  const caches = {
    async open() { return cache; },
    async keys() { return ["unrelated", "protein-shell-old"]; },
    async delete(key) { removed.push(key); }
  };
  runInNewContext(readFileSync("apps/web/dist/sw.js", "utf8"), {
    URL, Request, self, caches,
    async fetch() { assert(response, "Unexpected network request"); return response; }
  });
  return {
    entries, removed,
    lifecycle(name) {
      let pending;
      listeners[name]({waitUntil(p) { pending = p; }});
      return pending;
    },
    request(path, mode = "navigate", method = "GET", networkResponse) {
      response = networkResponse;
      let result;
      listeners.fetch({
        request:{url:new URL(path, base).href, mode, method},
        respondWith(p) { result = p; }
      });
      return result;
    }
  };
}
test("offline entry uses canonical URL and leaves auth and unrelated routes alone", async () => {
  const sw = setup();
  await sw.lifecycle("install");
  assert(sw.entries.has(base));
  assert(!sw.entries.has(base + "index.html"));
  await sw.lifecycle("activate");
  assert.deepEqual(sw.removed, ["protein-shell-old"]);
  for (const path of ["/", "/?source=pwa", "/index.html"]) assert.equal(await sw.request(path), base);
  for (const path of ["/callback", "/signin-with-chatgpt", "/signout-with-chatgpt", "/other", "https://example.org/"])
    assert.equal(sw.request(path), undefined);
  assert.equal(sw.request("/", "navigate", "POST"), undefined);
  assert.equal(await sw.request("/release.json", "cors"), base + "release.json");
});
test("OCR cache ignores failed, partial and redirected responses", async () => {
  const sw = setup();
  const path = "ocr/manifest.json";
  for (const response of [{status:401}, {status:206}, {status:200,redirected:true}]) {
    assert.equal(await sw.request(path, "cors", "GET", response), response);
    assert(!sw.entries.has(base + path));
  }
  await sw.request(path, "cors", "GET", new Response("[]"));
  assert.equal(await (await sw.request(path, "cors")).text(), "[]");
});
