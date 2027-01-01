# De Jadon Group

Public website, marketplace, Agro-Real Estate client portal, verified Partnership Program and internal department administration for De Jadon Group. Built with Next.js 15, React 19 and TypeScript.

## Development

```sh
npm ci
npm run db:local
npm run dev
```

Use Node 22 and PostgreSQL 17 locally. Set `PG_BIN` to the PostgreSQL binaries directory if they are outside PATH and the Windows default. The local setup creates a dedicated loopback cluster and an ignored `.env.development.local` with a random local administrator password unless that file already exists. Use `npm run db:stop` to stop this cluster. Keep secrets out of source control. Staff sign in at `/admin` and activate invitations at `/admin/activate`. The previous activation URL redirects there. See the [setup and rollout guide](docs/admin/postgres-setup.md).

## Administration

The `/admin` staff experience must support complete phone-based operation across all workspaces; mobile usability is a release acceptance requirement, not a visual-only responsive target. See [administration architecture](docs/admin/architecture.md).

Seven areas share one permission-aware administrative shell: Customer Support, Media & Content, Sales & Marketplace, Partnership Program, Client & Agro-Real Estate, Finance & Payments, and Super Admin. APIs enforce explicit permissions and client/partner record scopes. Promo modification and staff role assignments are exclusive to Super Admin. Finance reviewers do not receive refund/payout execution permissions by default.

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
- [Interface audit, accessibility findings and browser verification](docs/ui-ux-audit.md)

## Current infrastructure state

With `DATABASE_URL` set, typed domain adapters persist application data to PostgreSQL. The empty schema needs no customer data import. New deployments without a database and all Vercel previews reject submissions. Legacy JSON is retained for local compatibility and isolated fixtures. The single-process restrictions still apply to any previous JSON release.

## Approved infrastructure direction

The approved target is PostgreSQL-backed transactional persistence, with the application and database deployed in Oracle Cloud Infrastructure (OCI), Frankfurt region (`eu-frankfurt-1`). PostgreSQL migration is a pre-production task; there is no production customer dataset to preserve. OCI managed PostgreSQL availability, supported versions, pricing, backup/PITR options and object-storage capabilities in the selected region must be verified in the OCI tenancy before choosing the exact service configuration. Do not substitute an unverified service or pricing assumption.

The target separates transactional records from uploaded files: PostgreSQL stores identity, permissions, partner/client records, business configuration, payments, savings ledger, support, audit and operational state; object storage holds uploaded media and private documents. The exact OCI service mapping and infrastructure deployment are documented in [ADR 0007](docs/decisions/0007-postgresql-and-oci-deployment.md).

## Domains and public access

Keep `SITE_URL` and `APP_BASE_URL` configurable. Await the owner's signal before changing DNS, canonical metadata, cookies, callback and webhook URLs, email links or redirects.

The staff console is an internal operational surface at `/admin`. It must not appear in public navigation, footer links, customer login choices, partner login choices or public registration flows. The route remains internet-reachable and therefore requires server-side authentication, authorization, rate limiting, session protection and audit; an absent link is not an access control.

## Website enquiries

The contact form and product enquiries use the existing `RESEND_API_KEY` and verified `RESEND_FROM` sender. The server sends plain text to `companyContact.email` and sets the visitor's address as the reply address. The button confirms when Resend accepts the message. Direct email remains available if the service is unavailable. Run `npm run test:ui` with the local test provider to check sending, failure and retry without emailing the team.

## Financial and product boundaries

Partner email verification uses Resend. NGN partner registration, upgrades and immediate ₦100 verification-fee refund requests use Paystack. Configure credentials, webhook and reconciliation scheduler as described in the runbook. Missing provider configuration fails closed.

Marketplace checkout/orders, quantity inventory, shipping, partner commission accounting and client payout execution are unavailable. Legacy Agro client balances remain explicit manual records; savings balances are derived from the savings ledger. Savings withdrawal approval never claims that money was transferred.

**Live savings collection and withdrawal execution remain disabled.** PostgreSQL test environments support scoped claims, cashier batches, partial receipts, independent deposit reconciliation and approved reversals under `/admin/cash`. Verified Paystack test contributions and counted cash share one append-only ledger. No balances are seeded. See the [setup guide](docs/admin/postgres-setup.md) and [financial controls](docs/admin/financial-workflows.md).

The food package catalogue at `/marketplace?category=food-packages` includes the 2027 brochure. Clients can compare daily and monthly contributions, confirm with their existing login and track progress on their dashboard. Contributions adjust to confirmed payments and the time left through 30 November 2027. Staff review, approve and activate each request under `/admin/savings`. See [package schedules and controls](docs/admin/financial-workflows.md#2027-marketplace-food-packages).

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
npm run test:support
npm run test:postgres
```

Run the relevant test suites after a production build. Integration suites use isolated temporary data and test-only provider interception; they must not charge real customers or send real verification email. PostgreSQL migration acceptance additionally requires database-backed integration tests and backup/restore verification, not only the existing JSON-storage suites.

For browser checks, set `MOBILE_PLAYWRIGHT` to a local Playwright package with a matching Chromium installation. Run `npm run test:ui` for the public site, client and staff flows. The same variable enables touch-based cash and bank-transfer checks in `npm run test:postgres`.
