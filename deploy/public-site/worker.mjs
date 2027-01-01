// Node on Render serves the site. Keep anonymous reads separate from authenticated
// partner requests, and never pass arbitrary cookies or authorization headers.
const canonical = "https://dejadongroup.org";
const origin = "https://dejadongroup.onrender.com";
const privateHeaders = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
const denied = (status) => new Response(null, { status, headers: privateHeaders });

async function partnerRequest(request, url, proxySecret) {
  const webhook = url.pathname === "/api/paystack/webhook" && request.method === "POST";
  const page = /^\/(login|partner-programme\/payment|dashboard\/partner(?:\/profile)?)$/.test(url.pathname);
  const api = /^\/api\/partner\/(register|session|verify|resend|profile|tiers|benefits|quote|checkout|confirm|cancel)$/.test(url.pathname);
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
    const session = cookies.find(item => /^dejadon-partner=[a-zA-Z0-9_-]{43}$/.test(item));
    if (session) headers.set("Cookie", session);
    if (!read) {
      if (!api || !["POST", "PUT", "DELETE"].includes(request.method)) return denied(405);
      if (request.headers.get("Origin") !== canonical) return denied(403);
      // Validate the browser origin before translating it to the fixed upstream.
      headers.set("Origin", origin);
      headers.set("Content-Type", request.headers.get("Content-Type") || "application/json");
    }
    for (const key of ["Accept", "Accept-Language", "RSC", "Next-Router-State-Tree", "Next-Router-Prefetch", "Next-Url"]) {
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
      if (/^dejadon-partner=(?:[A-Za-z0-9_-]{43})?;/.test(cookie) && !/;\s*Domain=/i.test(cookie) &&
          /;\s*Secure(?:;|$)/i.test(cookie) && /;\s*HttpOnly(?:;|$)/i.test(cookie))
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
    if (env.PARTNER_PROXY_SECRET?.length >= 32) {
      const response = await partnerRequest(request, url, env.PARTNER_PROXY_SECRET);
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
