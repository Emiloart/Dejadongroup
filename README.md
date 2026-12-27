# De Jadon Group

Public website, marketplace, Agro-Real Estate client portal, verified Partner Programme and internal department administration for De Jadon Group. Built with Next.js 15, React 19 and TypeScript.

## Development

```sh
npm install
cp .env.example .env.local
npm run dev
```

Configure server-only credentials in `.env.local`; never commit real credentials. Initial administrator passwords require at least 12 characters. Staff sign in through `/admin`. Named staff are provisioned by an authorized administrator; there is no public staff registration or public-site staff link. The current invitation activation route is `/admin-activate`; the intended route boundary is documented in [the PostgreSQL and OCI architecture decision](docs/decisions/0007-postgresql-and-oci-deployment.md).

## Administration

The `/admin` staff experience must support complete phone-based operation across all workspaces; mobile usability is a release acceptance requirement, not a visual-only responsive target. See [administration architecture](docs/admin/architecture.md).

Seven areas share one permission-aware administrative shell: Customer Support, Media & Content, Sales & Marketplace, Partner Programme, Client & Agro-Real Estate, Finance & Payments, and Super Admin. APIs enforce explicit permissions and client/partner record scopes. Promo modification and staff role assignments are exclusive to Super Admin. Finance reviewers do not receive refund/payout execution permissions by default.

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

## Current infrastructure state

The current application still uses coordinated JSON files on a persistent local data directory. That implementation requires one application process and is not safe for multiple writers, replicas or serverless instances. Do not interpret the approved PostgreSQL direction as evidence that the code or deployment has already migrated. The current JSON deployment constraints and recovery procedure remain in force until the database migration is implemented, tested and released.

## Approved infrastructure direction

The approved target is PostgreSQL-backed transactional persistence, with the application and database deployed in Oracle Cloud Infrastructure (OCI), Frankfurt region (`eu-frankfurt-1`). PostgreSQL migration is a pre-production task; there is no production customer dataset to preserve. OCI managed PostgreSQL availability, supported versions, pricing, backup/PITR options and object-storage capabilities in the selected region must be verified in the OCI tenancy before choosing the exact service configuration. Do not substitute an unverified service or pricing assumption.

The target separates transactional records from uploaded files: PostgreSQL stores identity, permissions, partner/client records, business configuration, payments, savings ledger, support, audit and operational state; object storage holds uploaded media and private documents. The exact OCI service mapping and infrastructure deployment are documented in [ADR 0007](docs/decisions/0007-postgresql-and-oci-deployment.md).

## Domains and public access

The intended interim public domain is `dejadongroup.org`, subject to registration and DNS control. The preferred `.com` domain remains a recovery objective, not a dependency for completing the infrastructure migration. Keep the active canonical origin configurable through `SITE_URL` and `APP_BASE_URL`. A later switch to `dejadongroup.com` must update canonical metadata, cookies, callbacks, webhooks, email links, DNS and redirects as one controlled change.

The staff console is an internal operational surface at `/admin`. It must not appear in public navigation, footer links, customer login choices, partner login choices or public registration flows. The route remains internet-reachable and therefore requires server-side authentication, authorization, rate limiting, session protection and audit; an absent link is not an access control.

## Financial and product boundaries

Partner email verification uses Resend. NGN partner registration, upgrades and immediate ₦100 verification-fee refund requests use Paystack. Configure credentials, webhook and reconciliation scheduler as described in the runbook. Missing provider configuration fails closed.

Marketplace checkout/orders, quantity inventory, shipping, partner commission accounting and client payout execution are unavailable. Legacy Agro client balances remain explicit manual records; savings balances are derived from the savings ledger. Savings withdrawal approval never claims that money was transferred.

**Live savings collection and withdrawals are disabled.** The current savings payment path supports isolated Paystack test contributions only; manual cash contribution recording and cash reconciliation are not implemented. The required operating model is dual-channel: provider-verified digital bank-transfer receipts and staff-recorded, confirmed cash collections must post to one append-only savings ledger. No approved savings offers or financial terms are seeded. See [financial workflows](docs/admin/financial-workflows.md) and [operations](docs/admin/operations.md).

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
npm run test:savings
```

Run the relevant test suites after a production build. Integration suites use isolated temporary data and test-only provider interception; they must not charge real customers or send real verification email. PostgreSQL migration acceptance additionally requires database-backed integration tests and backup/restore verification, not only the existing JSON-storage suites.
