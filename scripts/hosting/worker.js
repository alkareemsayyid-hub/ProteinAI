// Immutable app assets and a separate, signed-in display profile. No journal API.
const files = /* ASSET_TABLE */ null;
const policy = /* SECURITY_HEADERS */ null;

function decode(encoded) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(encoded);
  const binary = atob(encoded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; ++i) out[i] = binary.charCodeAt(i);
  return out;
}

export default {
  fetch(request, env = {}) {
    const headers = new Headers(policy);
    headers.set("Cache-Control", "no-store");
    const head = request.method === "HEAD";
    if (!head && request.method !== "GET") {
      headers.set("Allow", "GET, HEAD");
      return new Response(null, {status: 405, headers});
    }
    const path = new URL(request.url).pathname;
    if (path === "/coach-profile.json") {
      // The hosting platform verifies identity and restricts this deployment to the owner.
      // Do not make this configuration available on a shared installation.
      headers.set("Cache-Control", "private, no-store");
      if (!request.headers.get("oai-authenticated-user-id")) return new Response(null, {status: 401, headers});
      let profile;
      try { profile = JSON.parse(env.COACH_DISPLAY_PROFILE); } catch { /* Not configured. */ }
      const values = ["name","alias","first","full"].map(key => profile?.[key]);
      if (!values.every(v => typeof v === "string" && v.trim() && v.length <= 80))
        return new Response(null, {status: 404, headers});
      const [name,alias,first,full] = values;
      headers.set("Content-Type", "application/json; charset=utf-8");
      return new Response(head ? null : JSON.stringify({name,alias,first,full}), {headers});
    }
    const name = path === "/" ? "/index.html" : path;
    if (!Object.hasOwn(files, name)) return new Response(null, {status: 404, headers});
    const [type, cache, compressed, encoded] = files[name];
    headers.set("Content-Type", type);
    headers.set("Cache-Control", cache);
    if (head) return new Response(null, {headers});
    // Decompress only the requested entry. Language .gz files remain gzip FILES on the wire.
    const data = decode(encoded);
    const body = compressed
      ? new Response(data).body.pipeThrough(new DecompressionStream("gzip"))
      : data;
    return new Response(body, {headers});
  }
};
