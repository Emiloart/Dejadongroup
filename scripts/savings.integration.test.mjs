import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import support from './partner-test-support.cjs';
import { checkMarketplaceEnrollment } from './food-package-flow.mjs';

test('marketplace package selection, consent, assignment and repeated payments', { timeout: 120000 }, async () => {
  const h = await support.startPartnerHarness({ savingsPaymentsMode: 'test', foodPackageClock: true });
  try {
    const owner = await h.adminSession();
    const create = (path, body) => h.request(path, { method: 'POST', cookie: owner, body });
    const email = 'brochure@example.test';
    const { client } = await h.json(await create('/api/admin/clients', { email, fullName: 'Package Client', verified: true }), 201);
    const { token } = await h.json(await create('/api/admin/clients/' + client.id + '/token', { action: 'issue' }));
    const registered = await h.request('/api/client/register', { method: 'POST', body: { token, email, password: 'fixture-savings-password' } });
    await h.json(registered, 201);
    await checkMarketplaceEnrollment(h, owner, h.cookie(registered), client.id);
  } catch (error) {
    console.error(h.output().slice(-1600));
    throw error;
  } finally { await h.close(); }
});

test('shared client services, scoped staff enrollment, package agreements, payment callbacks and financial separation', { timeout: 180000 }, async () => {
  const h = await support.startPartnerHarness({ savingsPaymentsMode: 'test' });
  try {
    const owner = await h.adminSession();
    const call = (route, cookie = owner, body, method = body ? 'POST' : 'GET') => h.request(route, { cookie, body, method });
    const admin = (body, cookie = owner, status = 200) => call('/api/admin/savings', cookie, body).then((response) => h.json(response, status));
    const create = async (email, propertyName) => (await h.json(await call('/api/admin/clients', owner, { email, fullName: 'Verified savings client', verified: true, propertyName, actualDateLabel: 'Recorded date', actualDate: '2026-10-25' }), 201)).client;
    const first = await create('first@example.test', 'Preserved property'); const second = await create('second@example.test', 'Private second property');
    async function invite(name, roles, grants = [], scope = { clients: [first.id], partners: [] }) {
      const email = `${name}@example.test`; const password = `strong-${name}-fixture-password`;
      const invitation = await h.json(await call('/api/admin/governance/users', owner, { name, email, roles, grants, scope, confirm: true, reason: 'Authorized savings fixture assignment' }));
      await h.json(await h.request('/api/admin/session', { method: 'PUT', body: { email, password, token: invitation.invitation } }));
      return h.adminSession({ email, password });
    }
    const agro = await invite('agro-staff', ['agro_real_estate_admin']);
    const rep = await invite('field-rep', ['field_representative'], ['clients.services.manage']);
    const finance = await invite('finance-reviewer', ['finance_admin']);
    const assignment = (id, service, status = 'enabled', cookie = owner) => call(`/api/admin/clients/${id}/services`, cookie, { service, status, reason: 'Approved service assignment' });
    const issue = await h.json(await call(`/api/admin/clients/${first.id}/token`, owner, { action: 'issue' }));
    const response = await h.request('/api/client/register', { method: 'POST', body: { email: first.email, token: issue.token, password: 'shared-client-password-strong' } });
    await h.json(response, 201); const client = h.cookie(response);
    const issue2 = await h.json(await call(`/api/admin/clients/${second.id}/token`, owner, { action: 'issue' }));
    const response2 = await h.request('/api/client/register', { method: 'POST', body: { email: second.email, token: issue2.token, password: 'second-client-password-strong' } });
    await h.json(response2, 201); const otherClient = h.cookie(response2);
    const view = (service, cookie = client) => call(`/api/client/services/${service}`, cookie).then((result) => h.json(result));
    const action = (service, body, cookie = client, status = 200) => call(`/api/client/services/${service}`, cookie, body).then((result) => h.json(result, status));
    assert.equal((await h.request('/api/client/services/flexisave')).status, 401);
    assert.equal((await call('/api/client/services/flexisave', client)).status, 404);
    assert.equal((await call('/dashboard/client/flexisave', client)).status, 404);
    assert.equal((await assignment(first.id, 'flexisave', 'enabled', agro)).status, 404);
    assert.equal((await assignment(second.id, 'flexisave', 'enabled', rep)).status, 404);
    assert.equal((await assignment(first.id, 'unknown')).status, 400);
    const diskBefore = await readFile(path.join(h.directory, 'clients.json'), 'utf8');
    await h.json(await assignment(first.id, 'flexisave', 'enabled', rep));
    await h.json(await assignment(first.id, 'food_package_savings'));
    assert.equal(await readFile(path.join(h.directory, 'clients.json'), 'utf8'), diskBefore, 'service assignment does not rewrite identity/session/token records');
    assert.equal((await assignment(first.id, 'flexisave')).status, 409);
    assert.equal((await call('/api/client/session', client)).status, 200);
    const overview = await (await call('/dashboard/client', client)).text(); for (const text of ['Preserved property', 'FlexiSave', 'Food Package Savings', 'Enrollment required', 'Recorded date']) assert.ok(overview.includes(text), text);
    assert.equal((await call('/api/admin/savings', client)).status, 401);
    assert.equal((await call('/api/admin/savings', agro)).status, 403);
    assert.equal((await call('/admin/savings', agro)).status, 404);
    const repView = await h.json(await call('/api/admin/savings', rep)); assert.deepEqual(repView.clients.map((item) => item.id), [first.id]);
    const planInput = { operation: 'plan', name: 'Approved fixture plan', service: 'flexisave', status: 'published', contribution: '100.01', target: '', frequency: 'weekly', interval: 1, graceDays: 1, terms: 'Fixture terms, no live money.', consentText: 'I accept these fixture terms.', requirePhone: false, withdrawalsAllowed: true, withdrawalHoldDays: 0, minimumBalance: '0', withdrawalRequiresTarget: false };
    assert.equal((await call('/api/admin/savings', rep, planInput)).status, 403);
    const plan = await admin(planInput); const foodPlan = await admin({ ...planInput, name: 'Package fixture installments', service: 'food_package_savings' });
    const flexOptions = (await view('flexisave')).options.plans[0];
    const field = await admin({ operation: 'enroll', clientId: first.id, service: 'flexisave', planId: plan.id, fingerprint: flexOptions.fingerprint }, rep);
    assert.equal(field.enrollmentStatus, 'started'); assert.equal(field.accountStatus, 'not_active');
    await admin({ operation: 'enrollment', accountId: field.id, action: 'pending', reason: 'Consent must be completed by client' }, rep);
    await action('flexisave', { action: 'consent', accountId: field.id, agree: true, clientId: second.id, balance: 999 });
    await admin({ operation: 'enrollment', accountId: field.id, action: 'activate', reason: 'Unauthorized direct activation' }, rep, 403);
    for (const step of ['review', 'approve', 'activate']) await admin({ operation: 'enrollment', accountId: field.id, action: step, reason: 'Approved enrollment requirements verified' });
    assert.equal((await view('flexisave')).accounts[0].account.accountStatus, 'active');
    const forged = { action: 'fulfillment', accountId: field.id, stageId: 'delivered' }; await action('flexisave', forged, client, 400);
    const productForm = new FormData(); for (const [key, value] of Object.entries({ name: 'Fixture food package', category: 'food-packages', summary: 'Actual fixture catalogue description', description: 'Contents configured on savings offer', price: '300.03', status: 'published', availability: 'in-stock' })) productForm.set(key, value);
    const product = (await h.json(await fetch(`${h.origin}/api/admin/products`, { method: 'POST', headers: { Origin: h.origin, Cookie: owner }, body: productForm }), 201)).product;
    assert.equal((await view('food_package_savings')).options.offers.length, 0);
    const offerInput = { operation: 'offer', productSlug: product.slug, contents: 'Approved fixture package contents', target: '300.03', planIds: [foodPlan.id], fulfillmentTerms: 'Actual fixture collection process', fulfillmentStages: [{ id: 'collection_recorded', label: 'Collection recorded by staff', final: true }], status: 'draft' };
    let offer = await admin(offerInput);
    await action('food_package_savings', { action: 'enroll', offerId: offer.id, planId: foodPlan.id, agree: true, fingerprint: 'forged' }, client, 409);
    offer = await admin({ ...offerInput, id: offer.id, status: 'published' });
    const selection = (await view('food_package_savings')).options.offers[0];
    await action('food_package_savings', { action: 'enroll', offerId: offer.id, planId: foodPlan.id, agree: true, fingerprint: selection.fingerprint, targetKobo: 1, balance: 999999, accountStatus: 'active', clientId: second.id });
    let packageView = await view('food_package_savings'); const packageAccount = packageView.accounts[0].account; assert.equal(packageAccount.package.targetKobo, 30003); assert.equal(packageAccount.clientId, first.id); assert.equal(packageAccount.accountStatus, 'not_active');
    await action('food_package_savings', { action: 'enroll', offerId: offer.id, planId: foodPlan.id, agree: true, fingerprint: selection.fingerprint }, client, 409);
    await h.json(await assignment(second.id, 'food_package_savings'));
    await action('food_package_savings', { action: 'verify', accountId: packageAccount.id, reference: 'forged' }, otherClient, 404);
    for (const step of ['review', 'approve', 'activate']) await admin({ operation: 'enrollment', accountId: packageAccount.id, action: step, reason: 'Verified package enrollment' });
    await admin({ ...offerInput, id: offer.id, target: '999.99', contents: 'Future agreement contents', status: 'published' });
    packageView = await view('food_package_savings'); assert.equal(packageView.accounts[0].account.package.targetKobo, 30003); assert.equal(packageView.accounts[0].account.package.contents, offerInput.contents);
    assert.doesNotMatch(JSON.stringify(packageView), /payerEmail|transactionId|representativeId|updatedBy|passwordHash|tokenHash/);
    const references = [];
    for (let index = 0; index < 3; index++) {
      const payment = await action('food_package_savings', { action: 'contribute', accountId: packageAccount.id, amount: '0.01', status: 'confirmed' }); references.push(payment.reference);
      assert.equal(h.transactions.get(payment.reference).amount, 10001);
      assert.equal((await view('food_package_savings')).accounts[0].totals.confirmedKobo, index * 10001);
      await action('food_package_savings', { action: 'contribute', accountId: packageAccount.id }, client, 409);
      h.pay(payment.reference);
      await Promise.all([h.webhook({ event: 'charge.success', data: { reference: payment.reference, amount: 1 } }).then((res) => h.json(res)), action('food_package_savings', { action: 'verify', accountId: packageAccount.id, reference: payment.reference })]);
    }
    packageView = await view('food_package_savings'); assert.equal(packageView.accounts[0].totals.percent, 100); assert.equal(packageView.accounts[0].account.fulfillment.complete, false);
    const diskLedger = JSON.parse(await readFile(path.join(h.directory, 'finance-ledger.json'), 'utf8')).items; assert.equal(diskLedger.length, 3); assert.ok(diskLedger.every((entry) => entry.accountId === packageAccount.id && entry.clientId === first.id));
    await action('food_package_savings', { action: 'fulfillment', accountId: packageAccount.id, stageId: 'collection_recorded' }, client, 400);
    await admin({ operation: 'fulfillment', accountId: packageAccount.id, stageId: 'collection_recorded', reason: 'Unauthorized staff fulfillment' }, rep, 403);
    const withdrawal = await action('food_package_savings', { action: 'withdraw', accountId: packageAccount.id, amount: '100.01', confirm: true });
    const queue = await h.json(await call('/api/admin/savings')); const request = queue.withdrawals.find((item) => item.withdrawalId === packageAccount.id); assert.equal(request.state, 'requested');
    const financial = (cookie, body, status = 200) => call('/api/admin/governance/finance', cookie, { id: request.id, confirm: true, reason: 'Verified savings withdrawal review', ...body }).then((res) => h.json(res, status));
    await financial(rep, { action: 'review' }, 403); await financial(owner, { action: 'review' }); await financial(owner, { action: 'approve' }, 403); await financial(finance, { action: 'approve' }); await financial(finance, { action: 'execute' }, 403); await financial(owner, { action: 'execute' }, 409);
    const paymentsView = await h.json(await call('/api/admin/governance/finance', finance)); assert.equal(paymentsView.savingsEntries.length, 3);
    const reconcile = await h.request('/api/internal/partner-payments/reconcile', { method: 'POST', headers: { Authorization: `Bearer ${h.reconcileSecret}` } }); await h.json(reconcile); assert.equal(JSON.parse(await readFile(path.join(h.directory, 'finance-ledger.json'), 'utf8')).items.length, 3);
    await admin({ operation: 'fulfillment', accountId: packageAccount.id, stageId: 'collection_recorded', reason: 'Withdrawals still reserved' }, owner, 409);
    await action('food_package_savings', { action: 'cancel-withdrawal', accountId: packageAccount.id, id: request.id });
    await admin({ operation: 'fulfillment', accountId: packageAccount.id, stageId: 'collection_recorded', reason: 'Actual fixture collection confirmed' });
    assert.equal((await view('food_package_savings')).accounts[0].account.fulfillment.complete, true);
    h.pay(references[0], { status: 'reversed' }); await financial(owner, { action: 'reconcile', reference: references[0] });
    packageView = await view('food_package_savings'); assert.equal(packageView.accounts[0].totals.confirmedKobo, 20002); assert.equal(packageView.accounts[0].account.fulfillment.complete, true, 'actual fulfillment history is retained after a payment reversal');
    const partialRefund = { id: 9100, transaction: h.transactions.get(references[1]).id, amount: 5000, currency: 'NGN', status: 'pending' }; h.refunds.set(String(partialRefund.id), partialRefund);
    await h.json(await h.webhook({ event: 'refund.pending', data: { transaction_reference: references[1], amount: 999999 } }));
    assert.equal((await view('food_package_savings')).accounts[0].totals.balanceKobo, 20002);
    partialRefund.status = 'processed'; await Promise.all([1, 2].map(() => h.webhook({ event: 'refund.processed', data: { transaction_reference: references[1], amount: 999999 } }).then((response) => h.json(response))));
    assert.equal((await view('food_package_savings')).accounts[0].totals.balanceKobo, 15002);
    await h.json(await assignment(first.id, 'flexisave', 'suspended')); assert.equal((await call('/dashboard/client/flexisave', client)).status, 404); assert.equal((await call('/api/client/services/flexisave', client)).status, 404); assert.equal((await call('/api/client/session', client)).status, 200);
    await h.json(await assignment(first.id, 'agro_real_estate', 'suspended')); assert.equal((await h.json(await call('/api/client/session', client))).client.propertyName, ''); assert.doesNotMatch(await (await call('/dashboard/client', client)).text(), /Preserved property/);
    assert.equal((await call('/api/client/services/food_package_savings', client, { action: 'assign' })).status, 404);
    await h.restart(); assert.equal((await view('food_package_savings')).accounts[0].totals.confirmedKobo, 15002);
    assert.ok(withdrawal.ok); const audit = JSON.parse(await readFile(path.join(h.directory, 'audit.json'), 'utf8')).items; assert.ok(audit.some((event) => event.action === 'savings.ledger.contribution')); assert.ok(audit.some((event) => event.action === 'savings.fulfillment.updated'));
  } finally { await h.close(); }
});
