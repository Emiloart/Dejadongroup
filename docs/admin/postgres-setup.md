# PostgreSQL setup and release limits

This branch starts with an empty database. It does not import customer data, seed financial terms or enable withdrawals. The [approved architecture](../decisions/0007-postgresql-and-oci-deployment.md) and [cash handling requirements](financial-workflows.md#physical-cash-contributions-field-claim-and-office-cashier-validation) still govern release.

## Local development

1. Install Node 22 and PostgreSQL 17. Run `npm ci`, then `npm run db:local`. Set `PG_BIN` if PostgreSQL is outside PATH or the default Windows installation.
2. The script initializes a dedicated loopback cluster on port 55437. It keeps local credentials under the ignored `.data/local-postgres` directory. It creates `.env.development.local` only if absent. When using an existing environment file, take the runtime values from `.data/local-postgres/development.env`. Supply separate bootstrap credentials using `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD`. Do not share these files.
3. Start `npm run dev -- --hostname 127.0.0.1`. Use the local bootstrap login at `/admin`. Visit `/api/internal/ready` on loopback to check database connectivity and runtime privileges. `npm run db:stop` stops only this local database.
4. Configure optional test email and Paystack credentials only for isolated environments. For provider tests use `SAVINGS_PAYMENTS_MODE=test`, an isolated test key and `APP_BASE_URL`. Set `SAVINGS_BANK_TRANSFER=test` to request bank transfer and require a matching verified channel. Confirm the actual account capabilities with the provider before publishing instructions.
5. After a production build run `npm run test:postgres` against the local cluster. It creates and removes its own database and role. Alternatively supply `PG_TEST_ADMIN_URL` for an isolated loopback PostgreSQL test service. The HTTP fixture intercepts payments and email. Set `MOBILE_PLAYWRIGHT` to the installed Playwright module path to include the Chromium touch checks. A matching browser installation is required.

## Cash operations in a test environment

Set `SAVINGS_CASH_MODE=test` with PostgreSQL and `DEJADON_ENV` set to `development`, `test` or `staging`. The local helper enables simulated cash in a newly generated development environment. A live provider key blocks cash. Never collect physical cash in a simulation.

| Operator | Setup in staff administration | Action at /admin/cash |
| --- | --- | --- |
| Field representative | Assign `field_representative`, scoped clients and `savings.cash.claim` | Enter the ID displayed in the client profile, select the active account when several qualify, and submit a claim. |
| Office cashier | Assign `cashier` and the required client scope | Select pending lines, enter each count and the batch total. Enter zero for a rejection and explain every discrepancy. |
| Finance officer | Assign `finance_admin`, `savings.cash.reconcile` and access to the entire batch | Record the deposit reference, amount and any discrepancy. Review exceptions separately. |
| Second Finance officer | Assign the same Finance access to another named person | Review a proposed correction and approve a compensating debit when warranted. |

Access changes revoke staff sessions. Sensitive actions require recent password confirmation. No role overrides personal conflicts. A pending claim never contributes to a balance. The customer sees the counted credit after receipt validation. Deposits do not change savings. The first version records one deposit per batch and one correction request per receipt. Over-claim or over-target receipts require review before acceptance. No automatic overnight custody or exception deadline is assumed.

## Application and database deployment

Use one application instance. The database serializes cross-domain mutation callbacks under a transaction-scoped advisory lock. Several administrative operations still assemble complete domain lists. Revisit these queries, locks and scheduler coordination before adding replicas. Shared attempt counters use a keyed digest and atomic PostgreSQL updates. The trusted edge must replace forwarding headers. The proxy template assumes direct TLS termination.

1. Verify the Frankfurt tenancy, costs, private network, quotas, service versions and backup options. Record the selected database and storage service. Keep staging and production databases, credentials, object buckets and provider accounts separate. Complete the documented cross-border review before introducing personal data.
2. Create a dedicated empty database with a schema owner, an unprivileged runtime login and a separate backup operator. Set `DATABASE_ADMIN_URL` and `DATABASE_RUNTIME_ROLE` only for the release process. Run `npm run db:init` once per release. It applies the numbered SQL files under `db/` in one transaction and checks prior file checksums. Use a trusted certificate root via `DATABASE_CA` if needed. Remote database connections require TLS. Restrict ingress to the private application and administrative networks.
3. Provide the runtime login via `DATABASE_URL` and a random `RATE_LIMIT_KEY` of at least 32 characters. Set `DEJADON_ENV=staging` or `production` explicitly. Configure the HTTPS S3-compatible endpoint, separate private and media buckets, and restricted credentials from `.env.example` after verifying regional compatibility. Both buckets should deny anonymous access. The app authorizes downloads and checks the recorded checksum. Configure version retention, orphan cleanup and recovery. Filesystem fallback is for local development and isolated fixtures.
4. Use Node 22, run `npm ci` and build with the owner-approved origin only. No domain change is part of this release. Keep the runtime environment file protected and outside the checkout. Use `deploy/dejadon.service` with the correct Node binary and service user. Create a writable Next cache directory. Configure the trusted proxy from `deploy/nginx.conf.template` after the hostname and certificate are approved. Validate the rendered configuration before reload.
5. Check loopback readiness, then configure the authenticated reconciliation service and timer in `deploy/` with a separate random `PARTNER_RECONCILE_SECRET`. Enable a single scheduler. Inspect failed service runs, unprocessed provider events, reconciliation exceptions and backup alerts. Verify signed webhook delivery, test email and latency from Nigeria.
6. Document backup retention, recovery point and recovery time targets. Restore the database into a separate private environment with external writes and the scheduler disabled. Restore versioned objects, permissions and secrets, check checksums and compare ledger totals, outstanding cash and provider references. Reconcile external Paystack activity after the restore point before resuming. Record restore times and results. Roll back using the last compatible build and a verified recovery point. Do not resume writes against JSON.

Vercel previews reject write requests and do not use the production database. Missing PostgreSQL configuration disables authoritative submissions in production. Never place test credentials on a live deployment. Keep live savings disabled pending approval of the provider, terms, cash custody policy, operational controls and recovery tests.
