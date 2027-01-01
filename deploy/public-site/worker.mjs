// Node on Render serves the site. Keep anonymous reads separate from authenticated
// partner requests, and never pass arbitrary cookies or authorization headers.
const canonical = "https://dejadongroup.org";
const origin = "https://dejadongroup.onrender.com";
const privateHeaders = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
const denied = (status) => new Response(null, { status, headers: privateHeaders });

// Server-to-server only. Even published media must pass the application's
// publication and database checks before it can be served to a browser.
async function objectRequest(request, url, env) {
  const key = env.R2_SERVICE_TOKEN;
  if (!key || key.length < 48 || request.headers.get("Authorization") !== "Bearer " + key)
    return denied(404);
  const match = /^\/__objects\/(private|media)\/((managed-assets|avatars|uploads)\/[a-zA-Z0-9.-]{1,160})$/.exec(url.pathname);
  if (!match || url.search || match[2].includes("..") ||
      (match[3] === "avatars" && match[1] !== "private") ||
      (match[3] === "uploads" && match[1] !== "media")) return denied(404);
  const bucket = match[1] === "private" ? env.PRIVATE_FILES : env.MEDIA_FILES;
  if (!bucket) return denied(503);
  if (request.method === "PUT") {
    const length = Number(request.headers.get("Content-Length"));
    if (!request.body || !Number.isSafeInteger(length) || length <= 0 || length > 20 * 1024 * 1024)
      return denied(413);
    const saved = await bucket.put(match[2], request.body, {
      onlyIf: new Headers({ "If-None-Match": "*" }),
      httpMetadata: { contentType: request.headers.get("Content-Type") || "application/octet-stream" },
    });
    return new Response(null, { status: saved ? 201 : 412, headers: privateHeaders });
  }
  if (request.method !== "GET") return denied(405);
  const object = await bucket.get(match[2]);
  if (!object) return denied(404);
  return new Response(object.body, { headers: {
    ...privateHeaders, "Content-Type": "application/octet-stream", "X-Content-Type-Options": "nosniff",
  } });
}

async function portalRequest(request, url, proxySecret, fullPortal) {
  const webhook = url.pathname === "/api/paystack/webhook" && request.method === "POST";
  const page = fullPortal
    ? /^\/(admin(?:-activate)?|dashboard|login|partner-programme\/payment)(?:\/|$)/.test(url.pathname)
    : /^\/(login|partner-programme\/payment|dashboard\/partner(?:\/profile)?)$/.test(url.pathname);
  const api = fullPortal
    ? /^\/api\/(admin|partner|client|support|media|managed-media|enquiries|newsletter)(?:\/|$)/.test(url.pathname)
    : /^\/api\/partner\/(register|session|verify|resend|profile|tiers|benefits|quote|checkout|confirm|cancel)$/.test(url.pathname);
  if (!webhook && !page && !api) return null;
  const read = ["GET", "HEAD"].includes(request.method);
  const headers = new Headers();
  if (webhook) {
    const signature = request.headers.get("x-paystack-signature") || "";
    if (!/^[a-f0-9]{128}$/i.test(signature)) return denied(401);
    headers.set("x-paystack-signature", signature);
    headers.set("Content-Type", "application/json");
  } else {
    const cookies = (request.headers.get("Cookie") || "").split(";").map(item => item.trim());
    headers.set("x-dejadon-portal", proxySecret);
    headers.set("x-dejadon-client", request.headers.get("cf-connecting-ip") || "unknown");
    const names = fullPortal ? ["dejadon-partner", "dejadon-admin", "dejadon-client"] : ["dejadon-partner"];
    const sessions = names.map(name => cookies.find(item => item.startsWith(name + "=") &&
      /^[a-zA-Z0-9_-]{43}$/.test(item.slice(name.length + 1)))).filter(Boolean);
    if (sessions.length) headers.set("Cookie", sessions.join("; "));
    if (!read) {
      if (!api || !["POST", "PUT", "PATCH", "DELETE"].includes(request.method)) return denied(405);
      if (request.headers.get("Origin") !== canonical) return denied(403);
      // Validate the browser origin before translating it to the fixed upstream.
      headers.set("Origin", origin);
      headers.set("Content-Type", request.headers.get("Content-Type") || "application/json");
    }
    for (const key of ["Accept", "Accept-Language", "RSC", "Next-Router-State-Tree", "Next-Router-Prefetch", "Next-Url", "Range", "If-None-Match"]) {
      if (request.headers.has(key)) headers.set(key, request.headers.get(key));
    }
  }
  const response = await fetch(origin + url.pathname + url.search, {
    method: request.method, headers, redirect: "manual", cache: "no-store",
    ...(!read && request.body ? { body: request.body, duplex: "half" } : {}),
  });
  const result = new Response(response.body, response);
  for (const [k, v] of Object.entries(privateHeaders)) result.headers.set(k, v);
  result.headers.set("X-Content-Type-Options", "nosniff");
  result.headers.set("X-Frame-Options", "DENY");
  result.headers.set("X-Robots-Tag", "noindex");
  result.headers.delete("Set-Cookie");
  if (api) {
    const cookies = response.headers.getSetCookie?.() ?? [response.headers.get("Set-Cookie") || ""];
    for (const cookie of cookies) {
      const role = url.pathname.split("/")[2];
      if (["client", "admin", "partner"].includes(role) && cookie.startsWith("dejadon-" + role + "=") &&
          /^dejadon-\w+=(?:[A-Za-z0-9_-]{43})?;/.test(cookie) && !/;\s*Domain=/i.test(cookie) &&
          /;\s*Secure(?:;|$)/i.test(cookie) && /;\s*HttpOnly(?:;|$)/i.test(cookie) && /;\s*SameSite=(?:Lax|Strict)(?:;|$)/i.test(cookie))
        result.headers.append("Set-Cookie", cookie);
    }
  }
  const location = result.headers.get("Location");
  if (location?.startsWith(origin + "/")) result.headers.set("Location", canonical + location.slice(origin.length));
  return result;
}

export default {
  async fetch(request, env = {}) {
    const url = new URL(request.url);
    if (url.hostname === "www.dejadongroup.org" || url.protocol !== "https:") {
      return Response.redirect(canonical + url.pathname + url.search, 308);
    }
    if (url.pathname.startsWith("/__objects/")) return objectRequest(request, url, env);
    if (env.PARTNER_PROXY_SECRET?.length >= 32) {
      const response = await portalRequest(request, url, env.PARTNER_PROXY_SECRET, env.FULL_PORTAL === "true");
      if (response) return response;
    }
    if (!["GET", "HEAD"].includes(request.method)) {
      return new Response("Online submissions are unavailable.", {
        status: 503, headers: { "Cache-Control": "no-store" },
      });
    }
    if (/^\/(admin(?:-activate)?|login|dashboard|partner-programme\/payment|api)(?:\/|$)/i.test(url.pathname)
        && url.pathname !== "/api/health") {
      return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
    }

    const headers = new Headers();
    for (const key of ["Accept", "Accept-Language", "If-None-Match", "If-Modified-Since", "Range",
        "RSC", "Next-Router-State-Tree", "Next-Router-Prefetch", "Next-Url"]) {
      const value = request.headers.get(key);
      if (value !== null) headers.set(key, value);
    }
    const response = await fetch(origin + url.pathname + url.search, {
      method: request.method, headers, redirect: "manual",
    });
    const result = new Response(response.body, response);
    result.headers.delete("Set-Cookie");
    result.headers.set("X-Content-Type-Options", "nosniff");
    result.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    const location = result.headers.get("Location");
    if (location?.startsWith(origin + "/")) result.headers.set("Location", canonical + location.slice(origin.length));
    return result;
  },
};
