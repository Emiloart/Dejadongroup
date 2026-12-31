require('./admin-test-loader.cjs');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { mkdtemp, readFile, rm } = require('node:fs/promises');
const os = require('node:os'); const path = require('node:path');
const storage = require('../src/lib/site-storage.ts');
const clients = require('../src/lib/client-store.ts');
const services = require('../src/lib/client-services.ts');
const savings = require('../src/lib/savings-store.ts');
const payments = require('../src/lib/savings-payments.ts');
const finance = require('../src/lib/finance-store.ts');
const { permissions } = require('../src/lib/admin-permissions.ts');
const { brochureProducts, brochurePackage, startMonths, packageSchedule, lagosDate, packageRates, packageInstallment } = require('../src/lib/food-packages.ts');
const { foodPackageOffer } = require('../src/lib/food-package-offer.ts');
const { storefrontProducts, getAdminProducts } = require('../src/lib/marketplace-store.ts');

test('all 126 brochure schedules count the first day and end on the November deadline', () => {
  assert.equal(new Set(brochureProducts.map(p => p.slug)).size, 9);
  assert.deepEqual(brochureProducts.map(p => brochurePackage(p).contents.length), [11, 11, 11, 10, 5, 8, 1, 1, 1]);
  for (const product of brochureProducts) {
    const item = brochurePackage(product);
    for (const [index, month] of startMonths.entries()) {
      for (const frequency of ['daily', 'monthly']) {
        const { startDate, endDate, installments, contributionKobo, targetKobo } = packageSchedule(item, month, frequency);
        assert.equal(startDate, '2027-0' + (index + 1) + '-01');
        assert.equal(endDate, '2027-11-30');
        assert.equal(installments, frequency === 'daily' ? [334, 303, 275, 244, 214, 183, 153][index] : 11 - index);
        assert.ok(Number.isSafeInteger(targetKobo) && contributionKobo > 0);
        assert.equal(targetKobo, installments * contributionKobo);
        assert.equal(packageRates(item, month, startDate)[frequency], contributionKobo);
        const account = { startDate, plan: { frequency, interval: 1 }, package: { schedule: { endDate } } };
        assert.equal(savings.scheduledDate(account, installments - 1), frequency === 'daily' ? endDate : '2027-11-01');
        assert.equal(savings.packageClosed(account, new Date('2027-11-30T22:59:59Z')), false);
        assert.equal(savings.packageClosed(account, new Date('2027-11-30T23:00:00Z')), true);
      }
    }
  }
  assert.equal(lagosDate(new Date('2026-12-31T23:00:00Z')), '2027-01-01');
  const first = brochurePackage(brochureProducts[0]);
  assert.equal(packageSchedule(first, 'January', 'daily').targetKobo, 50100000);
  assert.equal(packageSchedule(first, 'January', 'monthly').targetKobo, 49060000);
  assert.equal(packageSchedule(brochurePackage(brochureProducts.at(-1)), 'July', 'monthly').targetKobo, 8900000);
});

test('late starts, partial receipts, extra payments and reversals adjust the remaining brochure installments', () => {
  const item = brochurePackage(brochureProducts.find(p => p.name === 'Dike'));
  function account(frequency) {
    const { contributionKobo, targetKobo, ...schedule } = packageSchedule(item, 'July', frequency);
    return { id: 'package', clientId: 'owner', startDate: schedule.startDate, accountStatus: 'active',
      plan: { frequency, contributionKobo, interval: 1 }, package: { schedule, targetKobo } };
  }
  const monthly = account('monthly');
  const daily = account('daily');
  const receipt = (amountKobo, date, direction = 'credit') => ({
    amountKobo, direction, createdAt: date + 'T09:00:00Z', accountId: monthly.id, clientId: monthly.clientId
  });
  const schedule = (day, ledger = [], plan = monthly) => savings.contributionSchedule(plan, ledger, new Date(day + 'T10:00:00Z'));
  assert.equal(schedule('2027-07-01').amountKobo, 4915000);
  assert.equal(schedule('2027-08-05').amountKobo, 6143750);
  assert.equal(schedule('2027-08-05').nextDue, '2027-08-05');
  assert.equal(schedule('2027-08-05').amountKobo, packageRates(item, 'July', '2027-08-05').monthly);
  const early = [receipt(4915000, '2027-06-10')];
  assert.equal(schedule('2027-06-10', early).nextDue, '2027-08-01');
  assert.equal(schedule('2027-07-05', early).amountKobo, 4915000);
  const payment = [receipt(6143750, '2027-08-05')];
  assert.equal(schedule('2027-08-05', payment).nextDue, '2027-09-01');
  assert.equal(schedule('2027-08-05', payment).amountKobo, 6143750);
  assert.equal(schedule('2027-08-06', [...payment, receipt(300000, '2027-08-06')]).amountKobo, 6043750);
  assert.equal(schedule('2027-09-01', [...payment, receipt(6143750, '2027-09-01', 'debit')]).amountKobo, 8191667);
  assert.equal(schedule('2027-08-05', [receipt(100000, '2027-08-02')]).amountKobo, 6118750);
  assert.equal(schedule('2027-11-30').amountKobo, monthly.package.targetKobo);
  assert.equal(schedule('2027-12-01').amountKobo, 0);
  assert.equal(schedule('2027-07-02', [], daily).amountKobo, Math.ceil(25245000 / 152));
  const paidDaily = [receipt(165000, '2027-07-01')];
  assert.equal(schedule('2027-07-01', paidDaily, daily).nextDue, '2027-07-02');
  assert.equal(schedule('2027-07-02', paidDaily, daily).amountKobo, 165000);
  assert.equal(schedule('2027-07-03', paidDaily, daily).amountKobo, Math.ceil(25080000 / 151));
  assert.equal(packageInstallment(9999, 3), 9999);
  assert.equal(packageInstallment(10000, 3), 5000);
  assert.equal(packageInstallment(1000, 2), 1000);
  for (const [plan, days] of [[monthly, ['09-01', '10-01', '11-01']], [daily, ['11-28', '11-29', '11-30']]]) {
    const ledger = [receipt(123456, '2027-07-01')];
    for (const day of days) {
      const date = '2027-' + day;
      const { amountKobo, rates } = schedule(date, ledger, plan);
      assert.equal(rates[plan.plan.frequency], amountKobo);
      ledger.push(receipt(amountKobo, date));
    }
    assert.equal(savings.savingsTotals(plan, ledger).confirmedKobo, plan.package.targetKobo);
    assert.equal(schedule('2027-11-30', ledger, plan).amountKobo, 0);
  }
});

test('legacy catalogues preserve staff edits and accepted terms while checkout recalculates a late payment', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-01-01T10:00:00Z') });
  const directory = await mkdtemp(path.join(os.tmpdir(), 'dejadon-food-catalogue-'));
  const previous = { ...process.env };
  process.env.DEJADON_DATA_DIR = directory;
  try {
    const placeholder = { slug: 'food-packages', category: 'food-packages', name: 'Food Packages', summary: 'Ask our team about current package options and contents.' };
    const [packageItem, archived, draft, unavailable] = brochureProducts;
    const save = (changes) => storage.writeDocument('products.json', { version: 1, products: [
      placeholder, { ...packageItem, ...changes }, { ...archived, status: 'archived' },
      { ...draft, status: 'draft' }, { ...unavailable, availability: 'out-of-stock' }
    ] });
    await save({});
    assert.equal((await getAdminProducts()).length, 10);
    assert.equal((await storefrontProducts()).length, 7);
    const selection = { action: 'add-package', slug: packageItem.slug, frequency: 'daily', month: 'January', agree: true };
    for (const item of [placeholder, archived, draft, unavailable]) {
      assert.equal(await foodPackageOffer({ ...selection, slug: item.slug }), null);
    }
    const client = await clients.saveClientRecord({ fullName: 'Food fixture', email: 'daily@example.test', verified: true });
    const { token } = await clients.issueClientToken(client.id);
    await clients.activateClient({ token, email: client.email, password: 'test-daily-password' });
    const { fingerprint } = await foodPackageOffer(selection);
    const enroll = (key) => savings.requestSavingsEnrollment(client.id, 'food_package_savings', { ...selection, fingerprint: key });
    await save({ name: 'Updated package name' });
    await assert.rejects(enroll(fingerprint), /changed/);
    assert.ok(!(await services.serviceAssignments(client.id)).some(row => row.service === 'food_package_savings'));
    const activeOffer = await foodPackageOffer(selection);
    const account = await enroll(activeOffer.fingerprint);
    await save({ status: 'archived' });
    assert.equal(await foodPackageOffer(selection), null);
    assert.equal(account.package.targetKobo, 50100000);
    assert.equal(account.plan.contributionKobo, 150000);
    assert.equal((await savings.ownSavingsAccount(client.id, account.id)).package.name, 'Updated package name');
    assert.deepEqual((await savings.savingsConfiguration()).plans, []);
    await assert.rejects(savings.saveSavingsPlan(owner, planInput('food_package_savings', { id: account.plan.id })), /not found/);
    for (const action of ['review', 'approve', 'activate']) {
      await savings.changeSavingsEnrollment(owner, { action, accountId: account.id, reason: 'Accepted test agreement' });
    }
    const active = await savings.ownSavingsAccount(client.id, account.id);
    assert.equal(active.startDate, '2027-01-01');
    t.mock.timers.tick(86400000);
    const recalculated = savings.contributionSchedule(active, []);
    assert.equal(recalculated.amountKobo, Math.ceil(50100000 / 333));
    assert.equal(recalculated.nextDue, '2027-01-02');
    assert.equal((await savings.clientSavingsView(client.id, 'food_package_savings')).testPaymentsAvailable, false);
    Object.assign(process.env, { PAYSTACK_SECRET_KEY: 'sk_test_package', APP_BASE_URL: 'https://example.test', SAVINGS_PAYMENTS_MODE: 'test' });
    const gateway = t.mock.method(global, 'fetch', async (url, init) => {
      assert.equal(new URL(url).pathname, '/transaction/initialize');
      const { amount, reference } = JSON.parse(init.body);
      assert.equal(amount, Math.ceil(50100000 / 333));
      return Response.json({ status: true, data: { reference, authorization_url: 'https://checkout.paystack.com/' + reference } });
    });
    await assert.rejects(payments.initiateSavingsPayment(client.id, active.id, active.plan.contributionKobo), /contribution has changed/);
    assert.equal(gateway.mock.callCount(), 0);
    await payments.initiateSavingsPayment(client.id, active.id, recalculated.amountKobo);
    assert.equal(gateway.mock.callCount(), 1);
  } finally {
    process.env = previous;
    await rm(directory, { recursive: true, force: true });
  }
});
const owner = { id: 'owner-fixture', name: 'Owner', roles: ['super_admin'], permissions: [...permissions], scope: { clients: 'all', partners: 'all' } };
const planInput = (service = 'flexisave', overrides = {}) => ({ name: 'Approved fixture terms', service, status: 'published', contribution: '100.01', target: '', frequency: 'monthly', interval: 1, graceDays: 2, terms: 'Fixture terms only; no real savings product.', consentText: 'I accept the fixture terms.', requirePhone: false, withdrawalsAllowed: true, withdrawalHoldDays: 0, minimumBalance: '0', withdrawalRequiresTarget: false, ...overrides });

test('shared identity, additive backfill, scoped service lifecycle, immutable agreements and calendar schedules', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'dejadon-savings-domain-')); const previous = { ...process.env }; process.env.DEJADON_DATA_DIR = directory;
  try {
    const client = await clients.saveClientRecord({ fullName: 'Legacy fixture', email: 'legacy@example.test', verified: true });
    const issued = await clients.issueClientToken(client.id); const before = await readFile(path.join(directory, 'clients.json'), 'utf8');
    const migration = await services.migrateClientServices(); assert.ok(migration.applied && migration.backup); assert.equal((await services.migrateClientServices()).applied, false);
    assert.equal(await readFile(path.join(directory, 'clients.json'), 'utf8'), before);
    assert.equal((await services.serviceAssignments(client.id))[0].service, 'agro_real_estate');
    const input = { clientId: client.id, service: 'flexisave', status: 'enabled', reason: 'Verified client service assignment' };
    await assert.rejects(services.manageServiceAssignment({ ...owner, permissions: ['agro.clients.manage'] }, input), /permission/);
    await assert.rejects(services.manageServiceAssignment({ ...owner, scope: { clients: [], partners: [] } }, input), /not found/);
    await assert.rejects(services.manageServiceAssignment(owner, { ...input, service: 'unknown' }), /supported service/);
    await assert.rejects(services.manageServiceAssignment(owner, { ...input, clientId: 'missing' }), /not found/);
    const assignment = await services.manageServiceAssignment(owner, input);
    await assert.rejects(services.manageServiceAssignment(owner, input), /already/);
    await services.manageServiceAssignment(owner, { ...input, status: 'suspended' });
    await assert.rejects(services.requireClientService(client.id, 'flexisave'), /not found/);
    const resumed = await services.manageServiceAssignment(owner, input); assert.equal(resumed.id, assignment.id); assert.equal(resumed.history.length, 3);
    assert.equal(await readFile(path.join(directory, 'clients.json'), 'utf8'), before, 'service changes must not touch tokens, passwords or sessions');
    const activated = await clients.activateClient({ token: issued.token, email: client.email, password: 'fixture-password-strong' });
    assert.ok(await clients.getClientForSession(activated.token));
    await services.manageServiceAssignment(owner, { ...input, service: 'food_package_savings' });
    assert.ok(await clients.getClientForSession(activated.token), 'new service retains the session');
    const plan = await savings.saveSavingsPlan(owner, planInput());
    const foodPlan = await savings.saveSavingsPlan(owner, planInput('food_package_savings'));
    await assert.rejects(savings.saveSavingsPlan(owner, planInput('flexisave', { graceDays: null })), /grace/);
    const options = await savings.availableSavingsOptions('flexisave');
    const representative = { ...owner, id: 'representative-fixture', permissions: ['savings.enrollments.manage'] };
    const enrollment = await savings.requestSavingsEnrollment(client.id, 'flexisave', { planId: plan.id, fingerprint: options.plans[0].fingerprint }, representative);
    assert.equal(enrollment.enrollmentStatus, 'started'); assert.equal(enrollment.representativeId, representative.id); assert.equal(enrollment.consent, null);
    await savings.changeSavingsEnrollment(representative, { accountId: enrollment.id, action: 'pending', reason: 'Client agreement pending' });
    await assert.rejects(savings.changeSavingsEnrollment(representative, { accountId: enrollment.id, action: 'activate', reason: 'Bypass attempt' }), /permission/);
    await assert.rejects(savings.changeSavingsEnrollment(owner, { accountId: enrollment.id, action: 'activate', reason: 'No agreement' }), /approved/);
    await savings.consentToSavings(client.id, enrollment.id, { agree: true });
    await savings.changeSavingsEnrollment(owner, { accountId: enrollment.id, action: 'review', reason: 'Verified submitted information' });
    await savings.changeSavingsEnrollment(owner, { accountId: enrollment.id, action: 'approve', reason: 'Approved enrollment' });
    const active = await savings.changeSavingsEnrollment(owner, { accountId: enrollment.id, action: 'activate', reason: 'Approved savings activation' });
    assert.equal(active.accountStatus, 'active'); assert.ok(active.startDate);
    await assert.rejects(savings.requestSavingsEnrollment(client.id, 'flexisave', { planId: plan.id, fingerprint: options.plans[0].fingerprint, agree: true }), /open enrollment/);
    const calendar = { ...active, startDate: '2028-01-31' }; assert.equal(savings.scheduledDate(calendar, 1), '2028-02-29'); assert.equal(savings.scheduledDate(calendar, 2), '2028-03-31');
    assert.deepEqual(savings.savingsTotals({ ...active, plan: { ...plan, targetKobo: null } }, []).percent, null);
    assert.equal(savings.savingsTotals({ ...active, plan: { ...plan, targetKobo: 0 } }, []).percent, null);
    const product = { slug: 'fixture-package', name: 'Actual fixture package', category: 'food-packages', summary: 'Source product', description: 'Source description', status: 'published', availability: 'in-stock', image: '/fixture-photo.webp' };
    await storage.writeDocument('products.json', { version: 1, products: [product] });
    assert.equal((await savings.availableSavingsOptions('food_package_savings')).offers.length, 0, 'marketplace listing is not a savings offer');
    const offerInput = { productSlug: product.slug, contents: 'Explicit fixture contents', target: '300.03', planIds: [foodPlan.id], fulfillmentTerms: 'Configured fixture fulfillment only', fulfillmentStages: [{ id: 'recorded', label: 'Actual collection recorded', final: true }], status: 'draft' };
    let offer = await savings.saveFoodOffer(owner, offerInput);
    await assert.rejects(savings.requestSavingsEnrollment(client.id, 'food_package_savings', { offerId: offer.id, planId: foodPlan.id, agree: true, fingerprint: 'forged' }), /unavailable/);
    offer = await savings.saveFoodOffer(owner, { ...offerInput, id: offer.id, status: 'published' });
    const foodOptions = await savings.availableSavingsOptions('food_package_savings'); const chosen = foodOptions.offers[0];
    await assert.rejects(savings.requestSavingsEnrollment(client.id, 'food_package_savings', { offerId: offer.id, planId: foodPlan.id, agree: true, fingerprint: 'stale' }), /changed/);
    const packageAccount = await savings.requestSavingsEnrollment(client.id, 'food_package_savings', { offerId: offer.id, planId: foodPlan.id, fingerprint: chosen.fingerprint, agree: true, targetKobo: 1, accountStatus: 'active', clientId: 'another-client' });
    assert.equal(packageAccount.accountStatus, 'not_active'); assert.equal(packageAccount.package.targetKobo, 30003);
    await storage.writeDocument('products.json', { version: 1, products: [{ ...product, name: 'Edited catalogue name', image: '/replacement.webp', status: 'draft' }] });
    const frozen = await savings.ownSavingsAccount(client.id, packageAccount.id); assert.equal(frozen.package.name, product.name); assert.equal(frozen.package.image, '/fixture-photo.webp'); assert.equal(frozen.package.contents, offerInput.contents);
    assert.equal((await savings.availableSavingsOptions('food_package_savings')).offers.length, 0);
    await savings.saveSavingsPlan(owner, planInput('food_package_savings', { id: foodPlan.id, contribution: '500' }));
    assert.equal((await savings.ownSavingsAccount(client.id, packageAccount.id)).plan.contributionKobo, 10001);
    await assert.rejects(savings.ownSavingsAccount('other-client', packageAccount.id), /not found/);
    await assert.rejects(savings.updateSavingsFulfillment({ ...owner, permissions: [] }, { accountId: packageAccount.id, stageId: 'recorded', reason: 'Forged delivery' }), /permission/);
    await assert.rejects(savings.updateSavingsFulfillment(owner, { accountId: packageAccount.id, stageId: 'recorded', reason: 'Not funded' }), /fully funded/);
    const publicView = await savings.clientSavingsView(client.id, 'food_package_savings'); assert.doesNotMatch(JSON.stringify(publicView), /representativeId|updatedBy|owner-fixture|passwordHash|tokenHash/);
    const raw = await readFile(path.join(directory, 'clients.json'), 'utf8'); await services.manageServiceAssignment(owner, { ...input, service: 'agro_real_estate', status: 'suspended' });
    const hidden = await services.visibleClientDetails({ ...activated.client, propertyName: 'Private plot', balance: 999 }); assert.equal(hidden.balance, null); assert.equal(hidden.propertyName, '');
    assert.equal(await readFile(path.join(directory, 'clients.json'), 'utf8'), raw);
  } finally { process.env = previous; await rm(directory, { recursive: true, force: true }); }
});

test('test-only contributions, exact verification, duplicate/reversed receipts and withdrawal reservations', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'dejadon-savings-finance-')); const previous = { ...process.env }; const originalFetch = global.fetch;
  Object.assign(process.env, { DEJADON_DATA_DIR: directory, PAYSTACK_SECRET_KEY: 'sk_test_savings-fixture', APP_BASE_URL: 'https://example.test', SAVINGS_PAYMENTS_MODE: 'test' });
  const transactions = new Map(); const refunds = new Map(); let nextId = 1;
  global.fetch = async (url, init) => {
    const target = new URL(String(url)); assert.equal(target.hostname, 'api.paystack.co'); assert.equal(init.headers.Authorization, 'Bearer sk_test_savings-fixture');
    if (target.pathname === '/refund') return Response.json({ status: true, data: [...refunds.values()].filter((refund) => String(refund.transaction) === target.searchParams.get('transaction')) });
    if (target.pathname === '/transaction/initialize') { const body = JSON.parse(init.body); assert.equal(body.amount, 10001); transactions.set(body.reference, { id: nextId++, amount: body.amount, currency: 'NGN', domain: 'test', status: 'pending', reference: body.reference, customer: { email: body.email }, paid_at: new Date().toISOString() }); return Response.json({ status: true, data: { reference: body.reference, authorization_url: `https://checkout.paystack.com/${body.reference}` } }); }
    return Response.json({ status: true, data: transactions.get(decodeURIComponent(target.pathname.split('/').at(-1))) });
  };
  try {
    const client = await clients.saveClientRecord({ fullName: 'Finance fixture', email: 'finance@example.test', verified: true });
    const token = await clients.issueClientToken(client.id); await clients.activateClient({ email: client.email, token: token.token, password: 'fixture-password-strong' });
    await services.manageServiceAssignment(owner, { clientId: client.id, service: 'flexisave', status: 'enabled', reason: 'Fixture service assignment' });
    const plan = await savings.saveSavingsPlan(owner, planInput('flexisave', { target: '300.03', frequency: 'weekly' })); const options = await savings.availableSavingsOptions('flexisave');
    const account = await savings.requestSavingsEnrollment(client.id, 'flexisave', { planId: plan.id, fingerprint: options.plans[0].fingerprint, agree: true });
    for (const action of ['review', 'approve', 'activate']) await savings.changeSavingsEnrollment(owner, { accountId: account.id, action, reason: 'Fixture enrollment approved' });
    process.env.SAVINGS_PAYMENTS_MODE = 'live'; await assert.rejects(payments.initiateSavingsPayment(client.id, account.id), /unavailable/); process.env.SAVINGS_PAYMENTS_MODE = 'test';
    process.env.PAYSTACK_SECRET_KEY = 'sk_live_never-use'; await assert.rejects(payments.initiateSavingsPayment(client.id, account.id), /unavailable/); process.env.PAYSTACK_SECRET_KEY = 'sk_test_savings-fixture';
    const attempts = await Promise.allSettled([payments.initiateSavingsPayment(client.id, account.id), payments.initiateSavingsPayment(client.id, account.id)]); assert.equal(attempts.filter((item) => item.status === 'fulfilled').length, 1);
    const checkout = attempts.find((item) => item.status === 'fulfilled').value; const transaction = transactions.get(checkout.reference);
    assert.equal((await savings.clientSavingsView(client.id, 'flexisave')).accounts[0].totals.confirmedKobo, 0);
    assert.equal((await payments.confirmSavingsPayment(checkout.reference)).status, 'pending');
    Object.assign(transaction, { status: 'success', amount: 10002 }); await payments.confirmSavingsPayment(checkout.reference); assert.equal((await storage.readCollection('finance-ledger')).length, 0);
    Object.assign(transaction, { amount: 10001, currency: 'USD' }); await payments.confirmSavingsPayment(checkout.reference); assert.equal((await storage.readCollection('finance-ledger')).length, 0);
    Object.assign(transaction, { currency: 'NGN', domain: 'live' }); await payments.confirmSavingsPayment(checkout.reference); assert.equal((await storage.readCollection('finance-ledger')).length, 0);
    Object.assign(transaction, { domain: 'test' }); await Promise.all(Array.from({ length: 8 }, () => payments.confirmSavingsPayment(checkout.reference)));
    assert.equal((await storage.readCollection('finance-ledger')).length, 1); let view = await savings.clientSavingsView(client.id, 'flexisave'); assert.equal(view.accounts[0].totals.confirmedKobo, 10001); assert.equal(view.accounts[0].totals.percent, 33);
    const refund = { id: 100, transaction: transaction.id, amount: 4000, currency: 'NGN', status: 'pending' }; refunds.set(refund.id, refund);
    await payments.processSavingsRefunds(checkout.reference); assert.equal((await savings.clientSavingsView(client.id, 'flexisave')).accounts[0].totals.balanceKobo, 10001, 'pending refunds do not debit the ledger');
    refund.status = 'processed'; await Promise.all([payments.processSavingsRefunds(checkout.reference), payments.processSavingsRefunds(checkout.reference)]);
    assert.equal((await storage.readCollection('finance-ledger')).length, 2); assert.equal((await savings.clientSavingsView(client.id, 'flexisave')).accounts[0].totals.balanceKobo, 6001);
    const withdrawal = await finance.requestSavingsWithdrawal(client.id, account.id, { amount: '60.01', confirm: true }); assert.equal(withdrawal.state, 'requested');
    await assert.rejects(finance.requestSavingsWithdrawal(client.id, account.id, { amount: '0.01', confirm: true }), /withdrawal rules/);
    Object.assign(transaction, { status: 'reversed' }); await Promise.all([payments.confirmSavingsPayment(checkout.reference), payments.confirmSavingsPayment(checkout.reference)]);
    const ledger = await storage.readCollection('finance-ledger'); assert.equal(ledger.length, 3); assert.equal(ledger[1].reversesId, ledger[0].id); assert.equal(ledger[2].amountKobo, 6001, "reversal debits only the amount not already refunded");
    view = await savings.clientSavingsView(client.id, 'flexisave'); assert.equal(view.accounts[0].totals.confirmedKobo, 0); assert.equal(view.accounts[0].totals.percent, 0);
    Object.assign(transaction, { status: 'success' }); await payments.confirmSavingsPayment(checkout.reference); assert.equal((await storage.readCollection('finance-ledger')).length, 3, 'late success must not resurrect reversed funds');
    const failed = await payments.initiateSavingsPayment(client.id, account.id); Object.assign(transactions.get(failed.reference), { status: 'failed' }); assert.equal((await payments.confirmSavingsPayment(failed.reference)).status, 'failed');
    const cancelled = await payments.initiateSavingsPayment(client.id, account.id); Object.assign(transactions.get(cancelled.reference), { status: 'abandoned' }); assert.equal((await payments.confirmSavingsPayment(cancelled.reference)).status, 'cancelled');
    await payments.reconcileSavingsPayments(); assert.equal((await storage.readCollection('finance-ledger')).length, 3);
    const outsider = await clients.saveClientRecord({ fullName: 'Other fixture', email: 'other@example.test', verified: true }); await assert.rejects(payments.initiateSavingsPayment(outsider.id, account.id), /not found/);
    assert.equal((await finance.financeView(owner)).savingsEntries.length, 3); assert.equal((await finance.financeView({ ...owner, scope: { clients: [], partners: [] } })).savingsPayments.length, 0);
  } finally { global.fetch = originalFetch; process.env = previous; await rm(directory, { recursive: true, force: true }); }
});
