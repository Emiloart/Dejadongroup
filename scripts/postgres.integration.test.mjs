import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import pg from "pg";
import initialize from "./db-init.cjs";
import support from "./partner-test-support.cjs";
import { checkMarketplaceEnrollment } from "./food-package-flow.mjs";

async function isolated() {
  const local = async () => JSON.parse(await readFile(".data/local-postgres/credentials.json", "utf8"));
  const owner = new URL(
    process.env.PG_TEST_ADMIN_URL || "postgresql://local_owner:" + (await local()).owner + "@127.0.0.1:55437/postgres",
  );
  assert.ok(["localhost", "127.0.0.1"].includes(owner.hostname), "Use an isolated loopback test cluster.");
  const admin = new pg.Client({ connectionString: owner.href });
  await admin.connect();
  const name = "test_" + randomUUID().replaceAll("-", "");
  const password = randomUUID();
  const close = async () => {
    await admin.query("DROP DATABASE IF EXISTS " + name + " WITH (FORCE)");
    await admin.query("DROP ROLE IF EXISTS " + name);
    await admin.end();
  };
  try {
    await admin.query("CREATE DATABASE " + name);
    await admin.query("CREATE ROLE " + name + " LOGIN PASSWORD '" + password + "'");
    owner.pathname = "/" + name;
    await initialize(owner.href, name);
    owner.username = name;
    owner.password = password;
    return { url: owner.href, close };
  } catch (error) {
    await close();
    throw error;
  }
}

test("Public partner build isolates accounts and reconciles the Basic checkout", {
  skip: process.env.NEXT_PUBLIC_PARTNER_PORTAL !== "true"
}, async t => {
  const db = await isolated();
  let h;
  const app = new pg.Client({ connectionString: db.url });
  t.after(async () => { await h?.close(); await app.end(); await db.close(); });
  await app.connect();
  await app.query(`INSERT INTO partner_tiers (id,name,description,rank,"feeKobo",currency,active,benefits,"createdAt","updatedAt")
    VALUES ('basic','Basic','Registration',1,20000,'NGN',true,'[]',now(),now())`);
  h = await support.startPartnerHarness({ databaseUrl: db.url, publicPortal: true });
  const creds = { fullName: "Local Test", email: "portal@example.test", password: randomUUID() };
  const call = async (action, cookie, body, method = "POST", status = 200) =>
    h.json(await h.request("/api/partner/" + action, { method, cookie, body }), status);
  assert.equal((await h.request("/api/partner/session", { headers: { "x-dejadon-portal": "wrong" }})).status, 503);
  assert.equal((await h.request("/api/admin/clients")).status, 503);
  assert.equal((await h.request("/api/client/register", { method: "POST" })).status, 503);
  assert.equal((await h.request("/login")).status, 200);
  const signup = await h.request("/api/partner/register", { method: "POST", body: creds });
  assert.equal((await h.json(signup, 201)).verificationSent, true);
  let cookie = h.cookie(signup);
  await call("verify", cookie, { code: h.inbox.get(creds.email) });
  await call("session", cookie, undefined, "DELETE");
  const login = await h.request("/api/partner/session", { method: "POST", body: creds });
  await h.json(login);
  cookie = h.cookie(login);
  await call("profile", cookie, { phone: "08010000000", accountNumber: "0000000001",
    location: "Test", dob: "1990-01-01", occupation: "Fixture", nationality: "Test" }, "PUT");
  const { quote } = await call("quote", cookie, { tierId: "basic" });
  assert.equal(quote.amountKobo, 20000);
  const { payment } = await call("checkout", cookie, { tierId: "basic", fingerprint: quote.fingerprint }, "POST", 201);
  const event = { event: "charge.success", data: { reference: payment.reference } };
  assert.equal((await h.request("/api/paystack/webhook", { method: "POST", body: event })).status, 401);
  await h.json(await h.webhook({event:"charge.success", data:{reference:"DJ-PAY-unrelated"}}));
  assert.equal((await app.query("SELECT * FROM provider_events")).rowCount, 0);
  h.pay(payment.reference);
  await Promise.all([h.webhook(event), h.webhook(event)].map(async resp => h.json(await resp)));
  const account = await call("session", cookie, undefined, "GET");
  assert.equal(account.active, true);
  assert.equal(account.payments.length, 1);
  assert.equal((await app.query("SELECT * FROM provider_events WHERE processed IS NOT NULL")).rowCount, 1);
  assert.equal((await h.request("/dashboard/partner", {cookie})).status, 200);
  assert.equal((await h.request("/dashboard/partner/profile", {cookie})).status, 200);
});

test("Free client signup requires email OTP, then password sign-in and separate service approval", { timeout: 120000 }, async t => {
  const db = await isolated();
  let h;
  const app = new pg.Client({ connectionString: db.url });
  t.after(async () => { await h?.close(); await app.end(); await db.close(); });
  await app.connect();
  h = await support.startPartnerHarness({ databaseUrl: db.url });
  const owner = await h.adminSession();
  const list = async () => (await h.json(await h.request("/api/admin/clients", { cookie: owner }))).clients;
  const signup = async body => {
    const response = await h.request("/api/client/signup", { method: "POST", body });
    assert.equal(response.headers.has("set-cookie"), false);
    return response;
  };
  const call = async (route, body, cookie, status = 200, method = body ? "POST" : "GET") =>
    h.json(await h.request(route, { method, body, cookie }), status);
  const data = { fullName: "Signup Test", email: "new-client@example.test", phone: "08010000000" };
  const credentials = { email: data.email, password: randomUUID() };
  const { challenge } = await h.json(await signup({ ...data, action: "send" }));
  assert.equal((await list()).length, 0);
  await call("/api/client/session", credentials, undefined, 401);
  const code = h.inbox.get(data.email);
  assert.match(code, /^\d{6}$/);
  const verify = { ...data, ...credentials, action: "verify", challenge, code, verified: true, balance: 9999,
    accessStatus: "active", propertyName: "Untrusted input", services: ["flexisave"] };
  await h.json(await signup({ ...verify, email: "other@example.test" }), 400);
  await h.json(await signup({ ...verify, code: "000000" }), 400);
  await h.json(await signup({ ...verify, password: "short" }), 400);
  assert.equal((await list()).length, 0);
  const results = await Promise.all([signup(verify), signup(verify)]);
  assert.deepEqual(results.map(r => r.status).sort(), [201, 409]);
  assert.deepEqual(await results.find(r => r.status === 201).json(), { status: "created" });
  assert.equal((await app.query("SELECT 1 FROM client_sessions")).rowCount, 0);
  assert.equal((await app.query("SELECT 1 FROM services")).rowCount, 0);
  assert.equal((await app.query("SELECT 1 FROM audit_events WHERE action='client.registration.completed'")).rowCount, 1);
  assert.equal(h.transactions.size, 0);
  await call("/api/client/session", undefined, undefined, 401);
  assert.equal((await h.request("/dashboard/client")).status, 307);
  const registered = await list();
  assert.equal(registered.length, 1);
  const [client] = registered;
  assert.equal(client.verified, false);
  assert.equal(client.accessStatus, "basic");
  assert.equal(client.propertyName, "");
  assert.equal(client.balance, null);
  const duplicate = { ...data, fullName: "Changed name", action: "send" };
  const retry = await h.json(await signup(duplicate));
  const replacement = randomUUID();
  const repeated = await h.json(await signup({ ...duplicate, password: replacement, action: "verify",
    challenge: retry.challenge, code: h.inbox.get(data.email) }));
  assert.equal(repeated.status, "registered");
  assert.equal((await list())[0].fullName, data.fullName);
  await call("/api/client/session", { ...credentials, password: replacement }, undefined, 401);
  const login = await h.request("/api/client/session", { method: "POST", body: credentials });
  assert.equal((await h.json(login)).client.id, client.id);
  const user = h.cookie(login);
  assert.equal((await h.request("/dashboard/client", { cookie: user })).status, 200);
  assert.equal((await h.request("/dashboard/client/support", { cookie: user })).status, 200);
  assert.deepEqual((await call("/api/client/services", undefined, user)).assignments, []);
  await call("/api/client/services/flexisave", undefined, user, 404);
  await call("/api/client/services/food_package_savings", { action: "add-package" }, user, 409);
  await call("/api/client/profile", { email: "unverified@example.test", currentPassword: credentials.password }, user, 400, "PUT");
  const path = "/api/admin/clients/" + client.id;
  const service = { service: "agro_real_estate", status: "enabled", reason: "Approved client service" };
  await call(path + "/services", service, owner, 409);
  const record = { ...data, propertyName: "Assigned property" };
  await call(path, record, owner, 200, "PUT");
  assert.equal((await call("/api/client/session", undefined, user)).client.propertyName, "");
  await call(path, { ...record, verified: true }, owner, 200, "PUT");
  assert.equal((await call("/api/client/session", undefined, user)).client.propertyName, "");
  await call(path + "/services", service, owner);
  assert.equal((await call("/api/client/session", undefined, user)).client.propertyName, record.propertyName);
  await call(path, { ...record, verified: false }, owner, 200, "PUT");
  await call("/api/client/session", undefined, user, 401);
  await call("/api/client/session", credentials, undefined, 401);
  assert.equal((await list()).length, 1);
});

test("Email confirmation cannot claim an admin-prepared record or replace its activation token", { timeout: 120000 }, async t => {
  const db = await isolated();
  let h;
  t.after(async () => { await h?.close(); await db.close(); });
  h = await support.startPartnerHarness({ databaseUrl: db.url });
  const owner = await h.adminSession();
  const post = async (route, body, cookie, status = 200) =>
    h.json(await h.request(route, { method: "POST", body, cookie }), status);
  const data = { fullName: "Activation Test", email: "reserved@example.test", phone: "08010000000" };
  const { client } = await post("/api/admin/clients", { ...data, verified: true, propertyName: "Private property" }, owner, 201);
  const path = "/api/admin/clients/" + client.id + "/token";
  const { token } = await post(path, { action: "issue" }, owner);
  const { challenge } = await post("/api/client/signup", { ...data, action: "send" });
  const password = randomUUID();
  const duplicate = await h.request("/api/client/signup", { method: "POST", body: {
    ...data, action: "verify", challenge, code: h.inbox.get(data.email), password } });
  assert.equal(duplicate.headers.has("set-cookie"), false);
  assert.deepEqual(await h.json(duplicate), { status: "pending" });
  await post("/api/client/session", { email: data.email, password }, undefined, 401);
  const activation = { token, email: data.email, password: randomUUID() };
  await post("/api/client/register", { ...activation, email: "another@example.test" }, undefined, 400);
  const activated = await post("/api/client/register", activation, undefined, 201);
  assert.equal(activated.client.id, client.id);
  assert.equal(activated.client.propertyName, "Private property");
  await post("/api/client/register", activation, undefined, 400);
});

test(
  "Fresh PostgreSQL database, staff access, cash controls and verified transfer replay",
  { timeout: 180000 },
  async (t) => {
    const db = await isolated();
    let h, app;
    t.after(async () => {
      await h?.close();
      await app?.end();
      await db.close();
    });
    h = await support.startPartnerHarness({ savingsPaymentsMode: "test", databaseUrl: db.url, foodPackageClock: true });
    app = new pg.Client({ connectionString: db.url });
    await app.connect();
    try {
      const health = await h.request("/api/health");
      assert.deepEqual(await h.json(health), { ok: true });
      assert.equal(health.headers.get("cache-control"), "no-store");
      assert.equal((await h.request("/api/internal/ready")).status, 200);
      const owner = await h.adminSession();
      const call = async (route, cookie, body, status = 200, method = body ? "POST" : "GET") =>
        h.json(await h.request(route, { cookie, body, method }), status);
      const managed = (body) => call("/api/admin/savings", owner, body);
      const client = (
        await call(
          "/api/admin/clients",
          owner,
          { email: "client@example.test", fullName: "Savings Fixture", verified: true },
          201,
        )
      ).client;
      const clientId = client.id;
      assert.match(clientId, /^DJ-C-[0-9A-F]{12}$/);
      const { token } = await call("/api/admin/clients/" + clientId + "/token", owner, { action: "issue" });
      const activation = await h.request("/api/client/register", {
        method: "POST",
        body: { token, email: client.email, password: "test-client-password" },
      });
      assert.equal((await h.json(activation, 201)).client.id, clientId);
      const user = h.cookie(activation);
      const savings = (body) => call("/api/client/services/flexisave", user, body);
      await call("/api/admin/clients/" + clientId + "/services", owner, {
        service: "flexisave",
        status: "enabled",
        reason: "Fixture activation",
      });
      const plan = await managed({
        operation: "plan",
        name: "Fixture contributions",
        service: "flexisave",
        status: "published",
        contribution: "100",
        target: "",
        frequency: "daily",
        interval: 1,
        graceDays: 0,
        terms: "Fixture terms",
        consentText: "Accept displayed terms",
        requirePhone: false,
        withdrawalsAllowed: false,
        withdrawalHoldDays: 0,
        minimumBalance: "0",
        withdrawalRequiresTarget: false,
      });
      const { fingerprint } = (await savings()).options.plans[0];
      await savings({ action: "enroll", planId: plan.id, fingerprint, agree: true });
      const accountId = (await savings()).accounts[0].account.id;
      for (const action of ["review", "approve", "activate"])
        await managed({ operation: "enrollment", action, accountId, reason: "Verified test enrollment" });
      async function staff(name, roles, grants, clients = [clientId], denied = []) {
        const email = name + "@example.test",
          password = "test-" + name + "-staff-password";
        const { invitation } = await call("/api/admin/governance/users", owner, {
          email,
          name,
          roles,
          grants,
          denied,
          scope: { clients, partners: [] },
          confirm: true,
          reason: "Fixture staff setup",
        });
        await call("/api/admin/session", null, { email, password, token: invitation }, 200, "PUT");
        return h.adminSession({ email, password });
      }
      const rep = await staff(
        "field",
        ["field_representative", "cashier", "super_admin", "finance_admin"],
        ["savings.cash.claim", "savings.cash.reconcile"],
      );
      const cashier = await staff("cashier", ["cashier", "finance_admin"], ["savings.cash.reconcile"]);
      const finance = await staff("finance", ["finance_admin"], ["savings.cash.reconcile"]);
      const reviewer = await staff("second", ["finance_admin"], ["savings.cash.reconcile"]);
      const fieldOnly = await staff("collector", ["field_representative"], []);
      const denied = await staff("denied", ["field_representative"], [], [clientId], ["savings.cash.claim"]);
      const outsider = await staff("outside", ["field_representative"], [], []);
      const cash = (cookie, body, status) =>
        call("/api/admin/cash", cookie, body ? { ...body, confirm: true } : undefined, status);
      const claim = { action: "claim", clientId, accountId, key: randomUUID(), amount: "10000", claimantId: "forged" };
      assert.deepEqual((await cash(fieldOnly)).accounts.map((a) => a.id), [accountId]);
      assert.deepEqual((await cash(outsider)).accounts, []);
      await cash(outsider, claim, 404);
      await cash(denied, claim, 403);
      await cash(owner, claim, 403);
      await cash(user, claim, 401);
      const { reference } = await cash(rep, claim);
      assert.equal((await cash(rep, claim)).reference, reference);
      assert.equal((await savings()).accounts[0].totals.balanceKobo, 0);
      const batch = {
        action: "receive",
        key: randomUUID(),
        total: "9000",
        lines: [{ claim: reference, amount: "9000", reason: "Fixture variance" }],
      };
      await cash(rep, batch, 403);
      await cash(fieldOnly, batch, 403);
      await cash(
        cashier,
        { ...batch, total: "10000", lines: [...batch.lines, { claim: "invalid-claim", amount: "1000" }] },
        404,
      );
      assert.equal((await app.query("SELECT count(*) FROM cash_batches")).rows[0].count, "0");
      const [result, retry] = await Promise.all([cash(cashier, batch), cash(cashier, batch)]);
      assert.deepEqual(result, retry);
      assert.equal((await savings()).accounts[0].totals.balanceKobo, 900000);
      const deposit = { action: "deposit", amount: "9000", batch: result.reference, reference: "TEST-DEPOSIT" };
      await cash(rep, deposit, 403);
      await cash(fieldOnly, deposit, 403);
      await cash(cashier, deposit, 403);
      await cash(finance, deposit);
      const line = (await cash(finance)).lines[0];
      assert.equal(line.outcome, "short-received");
      const correction = await cash(finance, {
        action: "correct",
        receipt: line.receipt,
        batch: line.batchId,
        amount: "100",
        reason: "Correction test",
      });
      const approval = {
        action: "approve",
        receipt: line.receipt,
        batch: line.batchId,
        correction: correction.reference,
      };
      await cash(finance, approval, 403);
      await cash(reviewer, approval);
      assert.equal((await savings()).bankTransferAvailable, true);
      const digital = await savings({ action: "contribute", accountId });
      assert.deepEqual(h.transactions.get(digital.reference).channels, ["bank_transfer"]);
      h.pay(digital.reference, { channel: "bank_transfer" });
      const verify = { action: "verify", accountId, reference: digital.reference };
      await Promise.all([
        savings(verify),
        h.webhook({ event: "charge.success", data: { reference: digital.reference } }).then((r) => h.json(r)),
      ]);
      const view = (await savings()).accounts[0];
      assert.equal(view.totals.balanceKobo, 900000);
      assert.deepEqual(
        view.statement.map((e) => e.channel),
        ["cash", "cash", "bank_transfer"],
      );
      assert.doesNotMatch(JSON.stringify(view), /Fixture variance|TEST-DEPOSIT|cashierId|claimantId|Correction test/);
      await assert.rejects(app.query('UPDATE savings_ledger SET "amountKobo"=1'), /permission denied/);
      await assert.rejects(app.query("DELETE FROM audit_events"), /permission denied/);
      if (process.env.MOBILE_PLAYWRIGHT)
        await (await import("./mobile-check.mjs")).check(h, {
          owner, rep: fieldOnly, cashier, finance, clientId, accountId, user,
        });
      await checkMarketplaceEnrollment(h, owner, user, clientId);
      if (process.env.COLLECTIONS_ONLY === "1") return;
      const subscriptions = await Promise.all(
        Array.from({ length: 12 }, () =>
          h.request("/api/newsletter", {
            method: "POST",
            body: { email: "test@example.test", consent: true },
            headers: { "X-Forwarded-For": "192.0.2.200" },
          }),
        ),
      );
      assert.equal(subscriptions.filter((r) => r.status === 429).length, 2);
      assert.equal((await app.query("SELECT count(*) FROM newsletter")).rows[0].count, "1");
      const register = await h.request("/api/partner/register", {
        method: "POST",
        body: { fullName: "Partner Fixture", email: client.email, password: "separate-test-password" },
      });
      await h.json(register, 201);
      await call("/api/partner/verify", h.cookie(register), { code: h.inbox.get(client.email) });
      assert.equal((await h.request("/api/client/session", { cookie: h.cookie(register) })).status, 401);
      const partner = h.cookie(register);
      const { tier } = await call("/api/admin/partner-programme/tiers", owner, {
        name: "Fixture plan",
        rank: 1,
        fee: "1000",
        active: true,
        benefits: [{ id: "resource", title: "Member guide", summary: "Preview", content: "Fixture members only" }],
      });
      await call(
        "/api/partner/profile",
        partner,
        {
          phone: "08010000000",
          accountNumber: "0000000001",
          location: "Test",
          dob: "1990-01-01",
          occupation: "Fixture",
          nationality: "Test",
        },
        200,
        "PUT",
      );
      const { quote } = await call("/api/partner/quote", partner, { tierId: tier.id });
      const { payment } = await call(
        "/api/partner/checkout",
        partner,
        { tierId: tier.id, fingerprint: quote.fingerprint },
        201,
      );
      const charge = { event: "charge.success", data: { reference: payment.reference } };
      const eventHistory = async () => (await app.query(
        "SELECT attempts, processed IS NOT NULL AS processed FROM provider_events WHERE reference=$1",
        [payment.reference],
      )).rows;
      const webhook = await h.request("/api/paystack/webhook", {
        method: "POST", body: charge, headers: { "x-paystack-signature": "0".repeat(128) },
      });
      assert.equal(webhook.status, 401);
      assert.deepEqual(await eventHistory(), []);
      // A valid signature alone must not grant membership for a pending transaction.
      await h.json(await h.webhook(charge));
      assert.equal((await call("/api/partner/session", partner)).active, false);
      h.pay(payment.reference);
      const reconcile = "/api/internal/partner-payments/reconcile";
      assert.equal((await h.request(reconcile, { method: "POST" })).status, 401);
      const summary = await h.json(await h.request(reconcile, {
        method: "POST", headers: { Authorization: "Bearer " + h.reconcileSecret },
      }));
      assert.equal(summary.checked, 1);
      assert.equal(summary.failed, 0);
      assert.equal(summary.savings.errors, 0);
      await Promise.all([h.webhook(charge), h.webhook(charge)].map(async response => h.json(await response)));
      assert.deepEqual(await eventHistory(), [{ attempts: 3, processed: true }]);
      assert.deepEqual((await app.query(
        'SELECT status, "receivedKobo"="amountKobo" AS exact, "entitledAt" IS NOT NULL AS granted FROM partner_payments WHERE reference=$1',
        [payment.reference],
      )).rows, [{ status: "paid", exact: true, granted: true }]);
      assert.equal((await call("/api/partner/session", partner)).active, true);
      const { ticket } = await call(
        "/api/support/client",
        user,
        { category: "savings", subject: "Test question", message: "I need help with my savings." },
        201,
      );
      await call("/api/support/partner/" + ticket.id, partner, undefined, 404);
      const upload = new FormData();
      upload.set("file", new Blob(["%PDF-1.4\nfixture"], { type: "application/pdf" }), "sample.pdf");
      upload.set("title", "Test document");
      const asset = await h.json(
        await fetch(h.origin + "/api/admin/governance/upload?clientId=" + clientId, {
          method: "POST",
          headers: { Origin: h.origin, Cookie: owner },
          body: upload,
        }),
      );
      assert.equal((await h.request("/api/managed-media/" + asset.id, { cookie: partner })).status, 404);
      assert.equal((await h.request("/api/managed-media/" + asset.id, { cookie: owner })).status, 200);
    } catch (error) {
      console.error(h.output().slice(-2400));
      throw error;
    }
  },
);
