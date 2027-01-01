import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import worker from "../deploy/public-site/worker.mjs";

test("public domain forwards only reads to the fixed Render origin without credentials", async (t) => {
  const upstream = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://dejadongroup.onrender.com/marketplace?category=fish");
    assert.equal(options.method, "GET");
    assert.equal(options.headers.get("RSC"), "1");
    for (const key of ["cookie", "authorization", "x-dejadon-staging", "x-forwarded-for"]) {
      assert.equal(options.headers.has(key), false);
    }
    return new Response("catalogue", { headers: { "Set-Cookie": "test=private" } });
  });
  const url = "https://dejadongroup.org";
  const headers = { Cookie: "session=private", Authorization: "Bearer private", "X-Dejadon-Staging": "private",
    "X-Forwarded-For": "192.0.2.1", RSC: "1" };
  const response = await worker.fetch(new Request(url + "/marketplace?category=fish", { headers }));
  assert.equal(await response.text(), "catalogue");
  assert.equal(response.headers.has("set-cookie"), false);
  for (const path of ["/api/admin/clients", "/api/internal/ready", "/dashboard/client", "/login", "/admin"]) {
    assert.equal((await worker.fetch(new Request(url + path))).status, 404);
  }
  assert.equal((await worker.fetch(new Request(url + "/api/client/register", { method: "POST" }))).status, 503);
  const redirect = await worker.fetch(new Request("https://www.dejadongroup.org/about?ref=visit"));
  assert.equal(redirect.status, 308);
  assert.equal(redirect.headers.get("Location"), url + "/about?ref=visit");
  assert.equal(upstream.mock.callCount(), 1);
});

test("partner portal proxies only its own cookie, enforces origins and preserves webhook bytes", async t => {
  const site = "https://dejadongroup.org";
  const env = { PARTNER_PROXY_SECRET: "s".repeat(64) };
  const session = "dejadon-partner=" + "a".repeat(43);
  const signature = "b".repeat(128);
  const raw = '{ "event": "charge.success" }';
  const upstream = t.mock.method(globalThis, "fetch", async (url, options) => {
    const headers = options.headers;
    assert.equal(headers.has("Authorization"), false);
    if (url.endsWith("/webhook")) {
      assert.equal(headers.get("x-paystack-signature"), signature);
      assert.equal(headers.has("Cookie"), false);
      assert.equal(await new Response(options.body).text(), raw);
      return Response.json({ received: true });
    }
    assert.equal(headers.get("Cookie"), session);
    assert.equal(headers.get("Origin"), "https://dejadongroup.onrender.com");
    assert.equal(headers.get("x-dejadon-portal"), env.PARTNER_PROXY_SECRET);
    assert.equal(headers.get("x-dejadon-client"), "192.0.2.1");
    const response = Response.json({ ok: true });
    response.headers.append("Set-Cookie", session + "; Path=/; HttpOnly; Secure; SameSite=Lax");
    response.headers.append("Set-Cookie", "other=cookie; Path=/; HttpOnly; Secure");
    return response;
  });
  const post = (path, headers = {}) => worker.fetch(new Request(site + path, {
    method: "POST", body: raw,
    headers: { Origin: site, Cookie: "other=secret; " + session, Authorization: "Bearer invalid",
      "x-dejadon-portal": "fake", "cf-connecting-ip": "192.0.2.1", ...headers },
  }), env);
  assert.equal((await post("/api/partner/session", { Origin: "https://example.org" })).status, 403);
  assert.equal((await post("/api/client/register")).status, 503);
  assert.equal((await post("/api/admin/session")).status, 503);
  const response = await post("/api/partner/session");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /no-store/);
  assert.deepEqual(response.headers.getSetCookie(), [session + "; Path=/; HttpOnly; Secure; SameSite=Lax"]);
  assert.equal((await post("/api/paystack/webhook")).status, 401);
  assert.equal((await post("/api/paystack/webhook", { "x-paystack-signature": signature })).status, 200);
  assert.equal(upstream.mock.callCount(), 2);
});

test("full portal proxies staff access but keeps internal endpoints and object storage private", async t => {
  const site = "https://dejadongroup.org";
  const env = { PARTNER_PROXY_SECRET: "s".repeat(64), FULL_PORTAL: "true", R2_SERVICE_TOKEN: "r".repeat(64) };
  const session = "dejadon-admin=" + "b".repeat(43);
  const get = (path, headers = {}) => worker.fetch(new Request(site + path, { headers }), env);
  const upstream = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://dejadongroup.onrender.com/api/admin/clients");
    assert.equal(options.headers.get("Cookie"), session);
    assert.equal(options.headers.has("Authorization"), false);
    return Response.json({ clients: [] });
  });
  const response = await get("/api/admin/clients", { Cookie: "unknown=cookie; " + session });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("Cache-Control"), /private/);
  assert.equal((await get("/api/internal/partner-payments/reconcile")).status, 404);
  const path = "/__objects/private/managed-assets/file.pdf";
  assert.equal((await get(path, { Cookie: session })).status, 404);
  const auth = { Authorization: "Bearer " + env.R2_SERVICE_TOKEN };
  assert.equal((await get("/__objects/media/avatars/photo.png", auth)).status, 404);
  env.PRIVATE_FILES = { get: async key => {
    assert.equal(key, "managed-assets/file.pdf");
    return { body: "restricted file" };
  } };
  const file = await get(path, auth);
  assert.equal(await file.text(), "restricted file");
  assert.match(file.headers.get("Cache-Control"), /no-store/);
  assert.equal(upstream.mock.callCount(), 1);
});

test("reconciliation alerts on partner failures, savings errors and incomplete results", async () => {
  const script = await readFile(new URL("../deploy/reconcile.cjs", import.meta.url), "utf8");
  for (const [body, expected] of [
    [{ failed: 0, savings: { errors: 0 } }, 0],
    [{ failed: 1, savings: { errors: 0 } }, 1],
    [{ failed: 0, savings: { errors: 1 } }, 1],
    [{}, 1],
  ]) {
    const process = { env: { PARTNER_RECONCILE_SECRET: "t".repeat(32) }, exitCode: 0 };
    await runInNewContext(script, {
      process, console: { error() {} }, AbortSignal,
      fetch: async () => Response.json(body),
    });
    assert.equal(process.exitCode, expected);
  }
});
