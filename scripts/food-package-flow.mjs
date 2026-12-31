import assert from "node:assert/strict";
import { load } from "cheerio";

// Run the identical authenticated route flow against both storage adapters.
export async function checkMarketplaceEnrollment(h, owner, user, clientId) {
  const endpoint = "/api/client/services/food_package_savings";
  const dashboard = "/dashboard/client/food-package-savings";
  const selection = { slug: "dike-2027", month: "July", frequency: "monthly" };
  const reviewPath = dashboard + "/add?" + new URLSearchParams(selection);
  const get = (path) => h.request(path, { cookie: user });
  const post = (body, headers) => h.request(endpoint, { method: "POST", cookie: user, body, headers });
  const view = async () => (await h.json(await get(endpoint))).accounts[0];
  const guest = await h.request(reviewPath);
  assert.equal(guest.status, 307);
  assert.equal(new URL(guest.headers.get("location"), h.origin).searchParams.get("next"), reviewPath);

  const review = load(await (await get(reviewPath)).text());
  const fingerprint = review('input[name="fingerprint"]').val();
  assert.ok(fingerprint);
  assert.doesNotMatch(review("main").text(), /245,750|Savings target|total/i);
  assert.match(review("main").text(), /daily.*1,650.*monthly.*49,150/is);
  assert.equal(review("main progress").attr("value"), "0");
  assert.equal(review("main progress").attr("max"), "100");
  assert.equal((await get(endpoint)).status, 404, "viewing a package must never assign a service");
  const body = {
    ...selection, action: "add-package", agree: true, fingerprint,
    targetKobo: 1, contributionKobo: 50, clientId: "other", accountStatus: "active", startDate: "2025-01-01"
  };
  assert.equal((await h.request(endpoint, { body, method: "POST" })).status, 401);
  assert.equal((await post(body, { Origin: "https://another-site.test" })).status, 403);
  assert.equal((await post({ ...body, agree: false })).status, 400);
  for (const invalid of [{ slug: "fish-heads" }, { frequency: "weekly" }, { month: "August" }, { month: "June" }, { fingerprint: "stale" }]) {
    assert.equal((await post({ ...body, ...invalid })).status, 409);
  }
  assert.equal((await get(endpoint)).status, 404, "invalid requests cannot grant access");
  const attempts = await Promise.all([post(body), post(body)]);
  assert.deepEqual(attempts.map(response => response.status).sort(), [200, 409]);
  const first = await view();
  const accountId = first.account.id;
  assert.equal(first.account.clientId, clientId);
  assert.equal(first.account.accountStatus, "not_active");
  assert.equal(first.account.enrollmentStatus, "submitted");
  assert.equal(first.account.package.name, "Dike");
  assert.equal(first.account.plan.contributionKobo, 4915000);
  assert.equal(first.account.package.targetKobo, undefined);
  assert.equal(first.totals.targetKobo, null);
  assert.equal(first.totals.remainingKobo, null);
  assert.equal(first.schedule.amountKobo, 4915000);
  assert.equal(first.schedule.rates.monthly, first.schedule.amountKobo);
  assert.equal(first.funded, false);
  assert.equal(first.totals.confirmedKobo, 0);
  assert.equal((await post({ action: "contribute", accountId })).status, 409);
  for (const path of ["/dashboard/client", dashboard]) {
    const html = await (await get(path)).text();
    assert.match(html, /Dike/);
    assert.doesNotMatch(html, /245,750|24575000|Agreed target/);
  }
  assert.match(await (await get("/marketplace/dike-2027")).text(), /View my package/);
  assert.equal((await get(reviewPath)).headers.get("location"), dashboard);
  for (const action of ["review", "approve", "activate"]) {
    await h.json(await h.request("/api/admin/savings", {
      method: "POST", cookie: owner, body: { operation: "enrollment", action, accountId, reason: "Test package enrollment" }
    }));
  }
  assert.equal((await view()).schedule.nextDue, "2027-07-01");
  assert.equal((await post({ action: "contribute", accountId, displayedKobo: 1 })).status, 409);
  for (let count = 1; count <= 5; count++) {
    const displayedKobo = (await view()).schedule.amountKobo;
    const { reference } = await h.json(await post({ action: "contribute", accountId, displayedKobo, amountKobo: 1 }));
    assert.equal(h.transactions.get(reference).amount, 4915000);
    assert.equal((await view()).schedule.amountKobo, displayedKobo, "pending money does not change the schedule");
    h.pay(reference, { channel: "bank_transfer" });
    await h.json(await post({ action: "verify", accountId, reference }));
    const record = await view();
    assert.equal(record.totals.confirmedKobo, count * 4915000);
    assert.equal(record.totals.remainingKobo, null);
    assert.equal(record.totals.percent, count * 20);
    assert.equal(record.statement.length, count);
    if (count === 2) {
      assert.equal(record.schedule.nextDue, "2027-09-01");
      const page = load(await (await get(dashboard)).text());
      assert.equal(page("main progress").attr("value"), "40");
      assert.doesNotMatch(page("main").text(), /245,750|147,450|Agreed target/);
    }
  }
  const funded = await view();
  assert.equal(funded.schedule.nextDue, null);
  assert.equal(funded.schedule.amountKobo, 0);
  assert.equal(funded.funded, true);
  const staffView = await h.json(await h.request("/api/admin/savings", { cookie: owner }));
  const staffRecord = staffView.accounts.find(item => item.account.id === accountId);
  assert.equal(staffRecord.totals.targetKobo, 24575000);
  assert.equal(staffRecord.totals.remainingKobo, 0);
  assert.equal(funded.account.fulfillment.complete, false);
  assert.equal((await post({ action: "contribute", accountId })).status, 409);
  await h.json(await h.request("/api/admin/savings", {
    method: "POST", cookie: owner, body: { operation: "fulfillment", accountId, stageId: "fulfilled", reason: "Fixture handover recorded" }
  }));
  assert.equal((await view()).account.accountStatus, "completed");
  await h.json(await h.request("/api/admin/clients/" + clientId + "/services", {
    method: "POST", cookie: owner, body: { service: "food_package_savings", status: "suspended", reason: "Test suspended assignment" }
  }));
  assert.equal((await post(body)).status, 403);
  assert.equal((await get(endpoint)).status, 404);
}
