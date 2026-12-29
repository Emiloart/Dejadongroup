// Run after a production build with MOBILE_PLAYWRIGHT pointing to a local Playwright installation.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import support from "./partner-test-support.cjs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.MOBILE_PLAYWRIGHT || "playwright");
const axeSource = await readFile(require.resolve("axe-core/axe.min.js"), "utf8");
const enquiries = [];
let releaseFirstEnquiry;
const firstEnquiry = new Promise((resolve) => { releaseFirstEnquiry = resolve; });
const harness = await support.startPartnerHarness({
  async onEnquiry(mail, key) {
    enquiries.push({ mail, key });
    if (enquiries.length === 1) {
      await firstEnquiry;
      throw new Error("Simulated email provider failure");
    }
  }
});
const { origin } = harness;
let browser;
const errors = [];

async function openPage() {
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 } });
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return url.origin === origin ? route.continue() : route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.on("pageerror", (error) => errors.push(page.url() + " " + error.message));
  return page;
}

async function visit(page, path) {
  const response = await page.goto(origin + path, { waitUntil: "load", timeout: 30000 });
  assert.equal(response.status(), 200, path);
  await page.locator("main").waitFor();
  await page.waitForLoadState("networkidle", { timeout: 3000 }).catch(() => {});
}

async function scan(page) {
  const path = new URL(page.url()).pathname;
  const heading = page.getByRole("heading", { level: 1 });
  await heading.first().waitFor();
  assert.equal(await heading.count(), 1, path);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, path);
  if (!await page.evaluate(() => !!window.axe)) await page.evaluate(axeSource);
  const violations = await page.evaluate(async () => (await window.axe.run(document, {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] },
    resultTypes: ["violations"]
  })).violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)]));
  assert.deepEqual(violations, [], path + " " + JSON.stringify(violations));
}

const button = (page, name) => page.getByRole("button", { name, exact: true });

async function checkKeyboardRegion(page, name) {
  const region = page.getByRole("region", { name, exact: true });
  await region.focus();
  assert.ok(await region.evaluate((el) => el.tabIndex === 0 && el === document.activeElement), name);
}

async function checkGalleryZoom(page, viewer) {
  const reset = button(page, "Reset zoom");
  await button(page, "Zoom in").tap();
  assert.equal(await reset.textContent(), "150%");
  await page.keyboard.press("0");
  assert.equal(await reset.textContent(), "100%");

  const session = await page.context().newCDPSession(page);
  const box = await viewer.locator("img").boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const touch = async (type, offsets) => {
    await session.send("Input.dispatchTouchEvent", {
      type, touchPoints: offsets.map((dx, id) => ({ x: x + dx, y, id }))
    });
    // Allow each touch frame to paint before sending the next set of contact points.
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  };
  try {
    await touch("touchStart", [-40, 40]);
    await touch("touchMove", [-90, 90]);
    await page.waitForFunction(() => parseFloat(document.querySelector('[aria-label="Reset zoom"]').textContent) > 150);
    await touch("touchEnd", []);
    await touch("touchStart", [80]);
    await touch("touchMove", [-80]);
    await page.waitForFunction(() => new DOMMatrix(getComputedStyle(document.querySelector("dialog img")).transform).m41 < 0);
    await touch("touchEnd", []);
    await viewer.getByText(/^1 of /).waitFor();
    await reset.click();
    assert.equal(await reset.textContent(), "100%");
    await touch("touchStart", [80]);
    await touch("touchMove", [-80]);
    await touch("touchEnd", []);
    await viewer.getByText(/^2 of /).waitFor();
    await button(page, "Zoom in").tap();
    await button(page, "Previous photo").tap();
    await viewer.getByText(/^1 of /).waitFor();
    assert.equal(await reset.textContent(), "100%");
  } finally {
    await session.detach();
  }
}

async function checkHeroButtons(page, hero) {
  const login = page.getByRole("banner").getByRole("link", { name: "Login", exact: true });
  const primary = hero.getByRole("link", { name: "Explore Businesses", exact: true });
  const contact = hero.getByRole("link", { name: "Contact", exact: true });
  for (const [link, height, padding] of [[login, 36, "14px"], [primary, 40, "18px"], [contact, 40, "18px"]]) {
    const metrics = await link.evaluate((el) => {
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      const hit = (y) => document.elementFromPoint(rect.left + rect.width / 2, y)?.closest("a") === el;
      return [rect.height, style.paddingLeft, style.paddingRight, style.fontSize, style.fontWeight, style.borderRadius,
        hit(rect.top + rect.height / 2 - 21), hit(rect.top + rect.height / 2 + 21)];
    });
    assert.deepEqual(metrics, [height, padding, padding, "14px", "600", "8px", true, true]);
  }
  assert.deepEqual(await contact.evaluate((el) => {
    const style = getComputedStyle(el);
    return [style.backgroundColor, style.borderTopWidth, style.borderTopColor];
  }), ["rgba(0, 0, 0, 0)", "1px", "rgb(255, 255, 255)"]);
}

async function checkHeroAndNavigation() {
  const page = await openPage();
  await page.clock.install();
  await visit(page, "/");
  assert.equal(await page.locator("a[href^='/admin']").count(), 0);
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute("href")), "#main-content");
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => document.activeElement.id), "main-content");
  const hero = page.getByRole("region", { name: "Discover De Jadon Group" });
  const activeImage = hero.locator('[data-active="true"] img');
  const welcome = page.getByRole("heading", { level: 1, name: "Welcome to De Jadon Group" });
  const agriculture = page.getByRole("heading", { level: 1, name: "Agriculture" });
  await welcome.waitFor();
  await checkHeroButtons(page, hero);
  assert.equal(await hero.locator("button").count(), 0);
  assert.equal(await page.locator("footer").evaluate((el) => getComputedStyle(el).backgroundColor), "rgb(6, 61, 48)");
  await page.setViewportSize({ width: 320, height: 740 });
  const mobileImage = await activeImage.boundingBox();
  const mobileHero = await hero.boundingBox();
  assert.equal(mobileImage.width, mobileHero.width);
  assert.ok(mobileImage.y <= mobileHero.y && mobileImage.y + mobileImage.height >= mobileHero.y + mobileHero.height - 1);
  await hero.hover();
  await hero.locator('[aria-live="polite"]').waitFor({ state: "attached" });
  await page.clock.fastForward(8500);
  assert.ok(await welcome.isVisible(), "Hover should pause automatic rotation");
  await page.mouse.move(1, 1);
  await hero.locator('[aria-live="off"]').waitFor({ state: "attached" });
  await page.clock.fastForward(8000);
  await agriculture.waitFor();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await hero.locator('[aria-live="polite"]').waitFor({ state: "attached" });
  await page.clock.fastForward(9000);
  assert.ok(await agriculture.isVisible(), "Reduced motion should disable automatic rotation");
  await hero.press("ArrowLeft");
  await welcome.waitFor();
  await page.setViewportSize({ width: 320, height: 568 });
  await page.evaluate(() => window.scrollTo(0, 0));
  const action = await hero.getByRole("link", { name: "Contact" }).boundingBox();
  assert.ok(action && action.y + action.height <= 568, "Both main actions should fit on a short phone");
  await scan(page);
  await page.setViewportSize({ width: 768, height: 900 });
  await page.evaluate(() => window.scrollTo(0, 500));
  await page.locator('header[data-compact="true"]').waitFor();
  await page.waitForFunction(() => document.querySelector(".header-logo").getBoundingClientRect().top >= 0);
  await button(page, "Open navigation").tap();
  await button(page, "Show business pages").tap();
  await page.getByRole("navigation", { name: "Mobile navigation" }).getByText("Flexisave").waitFor();
  await page.keyboard.press("Escape");
  assert.equal(await button(page, "Open navigation").evaluate((el) => el === document.activeElement), true);
  await button(page, "Open navigation").tap();
  await button(page, "Show business pages").waitFor();
  await page.keyboard.press("Escape");
  const previews = page.getByRole("region", { name: "Business previews" });
  await button(page, "Next business").tap();
  await previews.getByText("2 to 3 of 3").waitFor();
  await button(page, "Previous business").tap();
  await previews.getByText("1 to 2 of 3").waitFor();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator('header[data-compact="false"]').waitFor();
  await checkHeroButtons(page, hero);
  assert.deepEqual(await activeImage.boundingBox(), await hero.boundingBox());
  const businesses = button(page, "Businesses");
  await businesses.press("ArrowDown");
  await page.waitForFunction(() => document.activeElement.textContent === "All Businesses");
  await page.keyboard.press("Escape");
  assert.equal(await businesses.evaluate((el) => el === document.activeElement), true);
  await scan(page);
  await page.context().close();
}

async function checkInteractions(page) {
  await visit(page, "/businesses");
  await button(page, "Open navigation").tap({ position: { x: 12, y: 15 } });
  const menu = page.locator("#mobile-navigation");
  await menu.waitFor();
  const trigger = await button(page, "Close navigation").boundingBox();
  const anchor = await menu.evaluate(async (el) => {
    await Promise.all(el.getAnimations().map((animation) => animation.finished));
    const [x, y] = getComputedStyle(el).transformOrigin.split(" ").map(parseFloat);
    const rect = el.getBoundingClientRect();
    return [rect.left + x, rect.top + y];
  });
  assert.ok(Math.abs(anchor[0] - trigger.x - 12) < 2 && Math.abs(anchor[1] - trigger.y - 15) < 2);
  await page.keyboard.press("Escape");

  const divisions = page.getByRole("group", { name: "Business division" });
  await divisions.locator("label").filter({ hasText: "Agriculture" }).tap();
  await page.locator(".business-card").getByRole("link", { name: "Crop Farming", exact: true }).waitFor();
  assert.equal(await page.locator(".business-card").count(), 1);
  await divisions.getByRole("radio", { name: "Agriculture" }).press("ArrowRight");
  await page.locator(".business-card").getByRole("link", { name: "Investment Plans", exact: true }).waitFor();
  await scan(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await divisions.locator("label").filter({ hasText: "All businesses" }).tap();
  await page.waitForFunction(() => document.querySelectorAll(".business-card").length === 3);
  assert.equal(await divisions.evaluate((el) => el.getAnimations({ subtree: true }).length), 0);

  await visit(page, "/contact");
  const form = page.getByRole("form", { name: "Contact our team" });
  await form.locator("label").filter({ hasText: "Flexisave" }).tap();
  await fillEnquiry(form);
  await button(form, "Send message").tap();
  try {
    const busy = button(form, "Sending…");
    await busy.waitFor();
    assert.equal(await busy.isDisabled(), true);
    assert.equal(await busy.getAttribute("aria-busy"), "true");
  } finally {
    releaseFirstEnquiry();
  }
  await form.getByRole("alert").waitFor();
  assert.equal(await form.getByLabel("Message").inputValue(), "Please share more information.");
  await button(form, "Try again").tap();
  await button(form, "Message sent").waitFor();
  assert.equal(enquiries.length, 2);
  assert.equal(enquiries[0].key, enquiries[1].key);
  assert.match(enquiries[1].mail.subject, /Flexisave/);
  assert.equal(enquiries[1].mail.reply_to, "visitor@example.test");
  assert.deepEqual(enquiries[1].mail.to, ["dejadongroup@gmail.com"]);
  await scan(page);
  await button(form, "Send another").tap();
  assert.equal(await form.getByLabel("Message").inputValue(), "");
  assert.equal(await form.getByRole("radio", { name: "General" }).isChecked(), true);
  await page.emulateMedia({ reducedMotion: "no-preference" });
}

async function checkEnquiryValidation() {
  const draft = { name: "Visitor", email: "visitor@example.test", message: "Question", topic: "general", requestId: crypto.randomUUID() };
  const submit = (fields, headers) => harness.request("/api/enquiries", { method: "POST", body: { ...draft, ...fields }, headers });
  assert.equal((await submit({}, { Origin: "https://other.example.test" })).status, 403);
  assert.equal((await submit({ message: " " })).status, 400);
  assert.equal((await submit({ email: "invalid" })).status, 400);
  assert.equal((await submit({ topic: "unknown" })).status, 400);
  assert.equal((await submit({ product: "missing-product" })).status, 404);
  assert.equal(enquiries.length, 0);
}

async function fillEnquiry(form) {
  await form.getByLabel("Your name").fill("Test Visitor");
  await form.getByLabel("Email address").fill("visitor@example.test");
  await form.getByLabel("Message").fill("Please share more information.");
}

async function publicSite() {
  // Keep simulated slideshow time separate from navigation, touch and form timing.
  await checkHeroAndNavigation();
  const page = await openPage();
  await page.setViewportSize({ width: 360, height: 740 });
  await checkInteractions(page);
  await visit(page, "/");
  await page.getByRole("link", { name: "Agriculture frequently asked questions", exact: true }).tap();
  await page.waitForURL("**/businesses/agriculture#faqs");
  const faq = page.locator("#faqs details").first();
  await faq.locator("summary").tap();
  await faq.locator("p").waitFor();
  await visit(page, "/gallery");
  const firstPhoto = page.getByRole("link", { name: /^Enlarge photo/ }).first();
  await firstPhoto.tap();
  const viewer = page.getByRole("dialog", { name: "Photo viewer" });
  await viewer.waitFor();
  await checkGalleryZoom(page, viewer);
  await scan(page);
  await button(page, "Next photo").tap();
  await viewer.getByText(/^2 of /).waitFor();
  await page.keyboard.press("ArrowLeft");
  await viewer.getByText(/^1 of /).waitFor();
  await page.keyboard.press("Escape");
  await viewer.waitFor({ state: "hidden" });
  assert.equal(await firstPhoto.evaluate((el) => document.activeElement === el), true);
  const photoFilters = page.getByRole("navigation", { name: "Gallery categories" });
  await photoFilters.getByText("Agriculture", { exact: true }).tap();
  await photoFilters.locator('[aria-current="page"]').filter({ hasText: "Agriculture" }).waitFor();
  assert.equal(new URL(page.url()).searchParams.get("category"), "agriculture");
  await visit(page, "/marketplace");
  const filters = page.getByRole("navigation", { name: "Product categories" });
  await filters.getByText("Crops").tap();
  await page.getByText("No products in this category yet").waitFor();
  assert.equal(new URL(page.url()).searchParams.get("category"), "crops");
  await filters.getByText("Fish products").tap();
  await filters.locator('[aria-current="page"]').filter({ hasText: "Fish products" }).waitFor();
  assert.equal(new URL(page.url()).searchParams.get("category"), "fish");
  await page.getByRole("link", { name: /Fish Heads/ }).tap();
  await page.getByRole("link", { name: "Back to marketplace" }).waitFor();
  await page.getByText("Enquire about this product", { exact: true }).tap();
  const enquiry = page.getByRole("form", { name: "Enquire about Fish Heads" });
  await fillEnquiry(enquiry);
  await button(enquiry, "Send enquiry").tap();
  await button(enquiry, "Enquiry sent").waitFor();
  assert.equal(enquiries.length, 3);
  assert.match(enquiries[2].mail.subject, /Fish Heads/);
  await scan(page);
  await visit(page, "/login");
  await button(page, "Client").tap();
  await button(page, "Show password").tap();
  assert.equal(await page.getByLabel("Password", { exact: true }).getAttribute("type"), "text");
  await button(page, "Activate account").tap();
  await page.getByLabel("De Jadon Group token").waitFor();
  await scan(page);
  await visit(page, "/login?mode=signup");
  await page.getByLabel("Full name").fill("Test Partner");
  await page.locator('input[name="email"]').fill("partner@example.test");
  await page.locator('input[name="password"]').fill("first-pass-example");
  await page.locator('input[name="confirmPassword"]').fill("other-pass-example");
  await button(page, "Create account & verify email").tap();
  await page.getByRole("alert").filter({ hasText: "Passwords do not match." }).waitFor();
  assert.ok(await page.locator('main [role="alert"]').evaluate((el) => el.getBoundingClientRect().top >= 0 && el.getBoundingClientRect().bottom <= innerHeight));
  await visit(page, "/");
  await page.locator("#newsletter-email").fill("subscriber@example.test");
  await page.locator('#newsletter input[name="consent"]').check();
  await button(page, "Subscribe").tap();
  await page.locator('#newsletter [role="status"]').waitFor();
  await page.context().close();
}

async function clientPortal() {
  const cookie = await harness.adminSession();
  const email = "ui-client@example.test";
  const client = (await harness.json(await harness.request("/api/admin/clients", {
    cookie, method: "POST", body: { fullName: "Test Client", email, verified: true, withdrawals: [] }
  }), 201)).client;
  const issued = await harness.json(await harness.request("/api/admin/clients/" + client.id + "/token", {
    cookie, method: "POST", body: { action: "issue" }
  }));
  for (const service of ["flexisave", "food_package_savings"]) {
    await harness.json(await harness.request("/api/admin/clients/" + client.id + "/services", {
      cookie, method: "POST", body: { service, status: "enabled", reason: "Isolated UI verification" }
    }));
  }
  const page = await openPage();
  await visit(page, "/login?role=client");
  await button(page, "Activate account").tap();
  await page.getByLabel("De Jadon Group token").fill(issued.token);
  await page.locator('input[name="email"]').fill(email);
  for (const label of ["Password", "Confirm password"]) {
    await page.getByLabel(label, { exact: true }).fill("ui-test-client-password");
  }
  await page.locator("form button[type=submit]").tap();
  await page.waitForURL("**/dashboard/client");
  await page.getByRole("heading", { name: "Your client account" }).waitFor();
  await scan(page);
  await page.getByRole("button", { name: /^Menu/ }).tap();
  await page.getByRole("button", { name: /^partner$/i }).tap();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.getByRole("navigation", { name: "Client account pages" }).getByText("Support").tap();
  await button(page, "New request").tap();
  await page.getByLabel("Subject").fill("Client service question");
  await page.getByPlaceholder("Describe what you need help with.").fill("Please check my assigned services.");
  await button(page, "Send request").tap();
  await page.getByText("Your request has been sent to De Jadon Support.").waitFor();
  await page.getByRole("button", { name: /Client service question/ }).tap();
  await page.waitForFunction(() => document.activeElement.getAttribute("aria-label") === "Support conversation");
  await scan(page);
  await page.locator("#support-reply").fill("Unsent first reply");
  await button(page, "New request").tap();
  await page.getByLabel("Subject").fill("Second question");
  await page.getByPlaceholder("Describe what you need help with.").fill("Please check my contact details.");
  await button(page, "Send request").tap();
  await page.getByRole("heading", { name: "Second question" }).waitFor();
  assert.equal(await page.locator("#support-reply").inputValue(), "");
  await checkKeyboardRegion(page, "Request list");
  await page.getByRole("button", { name: /Client service question/ }).tap();
  await page.getByRole("heading", { name: "Client service question" }).waitFor();
  assert.equal(await page.locator("#support-reply").inputValue(), "Unsent first reply");
  for (const section of ["agro-real-estate", "flexisave", "food-package-savings", "profile"]) {
    await visit(page, "/dashboard/client/" + section);
    await scan(page);
  }
  await page.context().close();
}

async function staffWorkspace() {
  const page = await openPage();
  await page.setViewportSize({ width: 360, height: 740 });
  await visit(page, "/admin");
  await page.locator("#admin-email").fill(harness.owner.email);
  await page.locator("#admin-password").fill(harness.owner.password);
  await button(page, "Sign in").tap();
  await page.getByRole("heading", { name: /Welcome,/ }).waitFor();
  await button(page, "Confirm password for sensitive actions").tap();
  await page.getByLabel("Current administrator password", { exact: true }).fill(harness.owner.password);
  await button(page, "Confirm password").tap();
  await page.getByText("Password confirmed for ten minutes.").waitFor();
  await page.getByRole("button", { name: /^Menu/ }).tap();
  const workspaces = page.getByRole("navigation", { name: "Staff workspaces" });
  await workspaces.getByText("Customer Support").tap();
  await checkKeyboardRegion(page, "Requests in queue");
  await page.getByRole("button", { name: /Client service question/ }).tap();
  await button(page, "Take request").tap();
  await page.getByLabel("Reply to customer").fill("Your services have been checked.");
  await page.locator("#support-internal-note").fill("First request only");
  await page.getByRole("button", { name: /Second question/ }).tap();
  const details = page.getByRole("region", { name: "Support request details" });
  await details.getByRole("heading", { name: "Second question" }).waitFor();
  assert.equal(await page.locator("#support-agent-reply").inputValue(), "");
  assert.equal(await page.locator("#support-internal-note").inputValue(), "");
  await page.getByRole("button", { name: /Client service question/ }).tap();
  await details.getByRole("heading", { name: "Client service question" }).waitFor();
  assert.equal(await page.locator("#support-agent-reply").inputValue(), "Your services have been checked.");
  assert.equal(await page.locator("#support-internal-note").inputValue(), "First request only");
  await button(page, "Send reply").tap();
  await page.getByText("Your reply has been sent.").waitFor();
  await checkKeyboardRegion(page, "Support message history");
  await scan(page);
  await visit(page, "/admin/clients");
  await page.getByLabel("Search clients").fill("no results");
  await page.getByText("No matching clients.").waitFor();
  await page.getByLabel("Search clients").fill("Test Client");
  await page.getByRole("button", { name: /Test Client/ }).tap();
  await page.waitForFunction(() => document.activeElement.tagName === "H2");
  await scan(page);
  await visit(page, "/admin/products");
  await button(page, "Add product").tap();
  await button(page, "Save draft").tap();
  await page.getByText("Enter a product name.").waitFor();
  await page.locator("#product-name").fill("UI test product");
  await page.locator("#product-summary").fill("Product description for UI checks.");
  await page.locator("#product-image").setInputFiles("src/app/apple-icon.png");
  await page.locator("#product-image-alt").fill("Test icon");
  await button(page, "Save draft").tap();
  await page.getByText("UI test product is saved as a draft.").waitFor();
  await scan(page);
  await page.context().close();
}

try {
  browser = await chromium.launch({ executablePath: chromium.executablePath() });
  await checkEnquiryValidation();
  await publicSite();
  console.log("Menus, business selector, enquiries, carousel, FAQ, photo viewer, filters, forms and newsletter passed.");
  await clientPortal();
  console.log("Client activation, dashboard, role dialog, services and support passed.");
  await staffWorkspace();
  console.log("Staff sign-in, password confirmation, support reply, search and draft photo upload passed.");
  assert.deepEqual(errors, []);
} finally {
  releaseFirstEnquiry();
  await browser?.close();
  await harness.close();
}
