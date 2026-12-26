# De Jadon Group

Public website, marketplace, Agro-Real Estate client portal, verified Partner Programme and department administration for De Jadon Group, Nigeria. Built with Next.js 15, React 19 and TypeScript.

## Development

```sh
npm install
cp .env.example .env.local
npm run dev
```

Configure server-only credentials in `.env.local`; never commit real credentials. Initial administrator passwords require at least 12 characters. Use `/admin` to sign in and `/admin/users` to provision named staff. Invitations activate at `/admin-activate`.

## Administration

Seven areas share one permission-aware shell: Customer Support, Media & Content, Sales & Marketplace, Partner Programme, Client & Agro-Real Estate, Finance & Payments, and Super Admin. APIs enforce explicit permissions and client/partner record scopes. Promo modification and staff role assignments are exclusive to Super Admin. Finance reviewers do not receive refund/payout execution permissions by default.

- [Audit and migration plan](docs/admin/audit.md)
- [Architecture, departments, permissions and API map](docs/admin/architecture.md)
- [Accepted architecture and business decisions](docs/decisions/README.md)
- [Financial workflows and entitlement policy](docs/admin/financial-workflows.md)
- [Deployment, bootstrap, migrations, backups and recovery](docs/admin/operations.md)
- [Business information and portal workflows](docs/website-and-portals.md)
- [Content workbook review and hero-image preparation](docs/content/workbook-review.md)
- [Supplied photographs, official socials and text backdrops](docs/content/supplied-photos-and-socials.md)
- [Sitemap, domain configuration, favicons and FAQ navigation](docs/search-indexing.md)
- [Release verification and limitations](docs/admin/release.md)

## Production requirements

Use HTTPS, **one application process**, and a restricted persistent writable `DEJADON_DATA_DIR`. The JSON adapter coordinates changes through a recoverable write journal; it is not a multi-process database. Run the additive migration with `npm run migrate:admin` while the application is stopped. Set `DEJADON_DATA_DIR` in the command environment; this standalone script does not load `.env.local`. First administrator sign-in also runs the idempotent migration.

Partner email verification uses Resend. NGN registration, upgrades and immediate ₦100 verification-fee refund requests use Paystack. Configure credentials, webhook and reconciliation scheduler as described in the runbook. Missing provider configuration fails closed.

Marketplace checkout/orders, quantity inventory, shipping, partner commission accounting and client payout execution are unavailable. Legacy Agro client balances remain explicit manual records; savings balances are derived from the savings ledger. Savings withdrawal approval never claims that money was transferred.

## Verification

```sh
npm run lint
npx tsc --noEmit --incremental false
npm run build
npm run test:content
npm run test:marketplace
npm run test:clients
npm run test:partners
npm run test:admin
npm run test:security
npm run test:partner-resources
```

Integration suites use isolated temporary data and test-only provider interception. They never charge real customers or send real verification email.

Client accounts now support staff-assigned Agro-Real Estate, FlexiSave and Food Package Savings through the existing token activation and dashboard. `/admin/savings` manages approved plan/offer configuration, representative enrollment, review and actual fulfillment. Migration 3 preserves existing Agro access without changing client credentials or sessions. See [client service architecture](docs/admin/architecture.md#shared-client-services-and-savings).

**Live savings collection and withdrawals are disabled.** The current savings payment path supports isolated Paystack test contributions only; manual cash contribution recording is not implemented. The required operating model is dual-channel: verified digital bank-transfer receipts and staff-recorded, confirmed cash collections must post to one append-only savings ledger. No approved savings offers or financial terms are seeded. See [required business decisions](docs/admin/financial-workflows.md#mandatory-real-money-boundary) and run `npm run test:savings` after `npm run build` to verify the new workflows.
