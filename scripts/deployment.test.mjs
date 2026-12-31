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
