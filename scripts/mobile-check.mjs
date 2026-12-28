import { createRequire } from "node:module";
import assert from "node:assert/strict";

export async function check(h, { owner, rep, cashier, finance, clientId, accountId, user }) {
  const { chromium } = createRequire(import.meta.url)(process.env.MOBILE_PLAYWRIGHT);
  const browser = await chromium.launch({ headless: true, executablePath: chromium.executablePath() });
  const context = await browser.newContext({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const issues = [];
  let actor;
  page.on("pageerror", (error) => issues.push(actor + " " + page.url() + " " + error.message));
  page.on("console", (message) => {
    if (message.type() === "error") issues.push(page.url()+" "+message.text().slice(0, 280));
  });
  const sessions = { owner, rep, cashier, finance, user };
  const login = async (role) => {
    // Finish the previous role’s page before changing the session cookie.
    await page.goto("about:blank");
    await context.clearCookies();
    actor = role;
    const [name, value] = sessions[role].split("=");
    await context.addCookies([{ url: h.origin, name, value }]);
  };
  const visit = async (path) => {
    const response = await page.goto(h.origin + path, { waitUntil: "networkidle" });
    assert.equal(response.status(), 200, path);
    await page.locator("main").first().waitFor();
  };
  const scan = async (label) => {
    const overflow = await page.evaluate(() =>
      document.documentElement.scrollWidth > innerWidth + 1
        ? [...document.querySelectorAll("body *")]
            .filter((el) => el.getBoundingClientRect().right > innerWidth + 1)
            .map((el) => el.tagName + "." + el.className)
            .slice(0, 3)
        : [],
    );
    if (overflow.length) issues.push([label, overflow]);
  };
  const confirm = async (label) => {
    await page
      .getByRole("button", { name: label })
      .first()
      .locator("xpath=ancestor::form")
      .getByText("I have checked these details.")
      .tap();
    await page.getByRole("button", { name: label }).first().tap();
    await page
      .locator('[role="status"]')
      .filter({ hasText: /Recorded|Pending cashier/ })
      .waitFor();
  };
  try {
    await login("owner");
    const routes = process.env.COLLECTIONS_ONLY === "1" ? ["cash"] : [
      "",
      "support",
      "content",
      "news",
      "newsletter",
      "products",
      "partners",
      "clients",
      "client-records",
      "savings",
      "finance",
      "users",
      "audit",
      "settings",
      "cash",
    ];
    for (const route of routes) {
      await visit("/admin" + (route ? "/" + route : ""));
      for (const width of [360, 375, 390, 430, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await scan(route + " at " + width);
      }
    }
    await page.setViewportSize({ width: 360, height: 800 });
    await login("rep");
    await visit("/admin");
    await page.getByRole("link", { name: "Record cash collected" }).tap();
    const amount = page.getByLabel("Amount collected");
    await amount.waitFor();
    await page.getByLabel("Assigned customer").selectOption(clientId);
    const clientIdField = page.getByLabel("Client ID");
    assert.equal(await clientIdField.inputValue(), clientId);
    await clientIdField.fill("");
    await clientIdField.fill(clientId.toLowerCase());
    assert.equal(await clientIdField.inputValue(), clientId);
    assert.equal(await page.getByLabel("Assigned customer").inputValue(), clientId);
    assert.equal(await page.getByLabel("Savings account").inputValue(), accountId);
    await scan("field form");
    await visit("/admin/savings?clientId=" + clientId);
    await page.getByRole("link", { name: "Record cash collected" }).tap();
    await page.locator('select[name="accountId"] option[value="' + accountId + '"]').waitFor({ state: "attached" });
    assert.equal(await page.getByLabel("Savings account").inputValue(), accountId);
    await amount.fill("600");
    await confirm("Submit pending claim");
    await login("cashier");
    await visit("/admin/cash");
    await page.getByText("Include in handover").first().tap();
    await page.getByLabel("Cash counted").fill("500");
    await page.getByLabel("Discrepancy reason").fill("Test shortage");
    await page.getByLabel("Counted batch total").fill("500");
    await scan("handover");
    await confirm("Validate handover and post credits");
    await page.setViewportSize({ width: 390, height: 844 });
    await login("finance");
    await visit("/admin/cash");
    await page.getByLabel("Bank deposit reference").fill("MOBILE-TEST-REF");
    await page.getByLabel("Deposited amount").fill("500");
    await confirm("Record deposit");
    await scan("deposit");
    await login("user");
    await visit("/dashboard/client");
    await page.getByText(clientId, { exact: true }).waitFor();
    await page.getByRole("link", { name: /Pay by bank transfer/ }).tap();
    const pay = page.getByRole("button", { name: /Pay by bank transfer/ });
    await pay.waitFor();
    await page.getByText("Cash handovers · Test").waitFor();
    await scan("bank transfer");
    await page.route("https://checkout.paystack.com/**", route =>
      route.fulfill({ status: 200, contentType: "text/html", body: "Test checkout" }),
    );
    await pay.tap();
    await page.waitForURL("https://checkout.paystack.com/DJ-SAVE-*");
    const transaction = h.transactions.get(new URL(page.url()).pathname.slice(1));
    assert.equal(transaction.amount, 10000);
    assert.deepEqual(transaction.channels, ["bank_transfer"]);
    await visit("/dashboard/client/flexisave");
    await page.getByRole("button", { name: "Check payment status" }).waitFor();
    assert.equal(await pay.count(), 0);
    assert.deepEqual(issues, []);
  } finally {
    await browser.close();
  }
}
