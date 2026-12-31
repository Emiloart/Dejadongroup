// Public launch only. Node on Render renders every page. Never forward sessions
// or submissions through this temporary domain while the platform is in staging.
const canonical = "https://dejadongroup.org";
const origin = "https://dejadongroup.onrender.com";

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.hostname === "www.dejadongroup.org" || url.protocol !== "https:") {
      return Response.redirect(canonical + url.pathname + url.search, 308);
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
