# Deployment and operational runbook

> **Implementation update** · See the [PostgreSQL setup guide](postgres-setup.md) for this branch. References to JSON storage, the previous staff activation URL and missing cash screens describe the earlier release. Production savings remain disabled.

The supported application runtime is pinned in `package.json` and `package-lock.json` (Next.js 15.5.28, React 19.3.1 and sharp 0.35.5). Build against the lockfile with the supported Node.js runtime. See the [framework and request-context decision](../decisions/0005-supported-framework-and-request-context.md).

## Mobile administration requirement

All staff workspaces under `/admin` must be fully usable on phones. Apply the layout, touch-target, form, keyboard, accessibility, security-parity and mobile acceptance requirements in [administration architecture](architecture.md#mobile-administration-requirement). This includes field claim submission, cashier validation and Finance reconciliation; these are not desktop-only workflows. Do not release an administrative workflow that can only be completed on desktop.

## Preview, Vercel and persistent form writes

The current JSON-backed forms and administrative mutations require a persistent writable data directory. A serverless preview filesystem must not be treated as durable storage: writes may be ephemeral, isolated between instances or lost when an instance is replaced. The current deployment's exact Vercel production/preview split and the write paths used by each public form have not been verified by this runbook; do not assume Vercel is safe for authoritative customer submissions merely because pages render.

Before enabling any Vercel preview for external visitors, inventory every public and authenticated form/API that writes to local JSON or local uploads, including newsletter signup and contact/partner/customer forms. Disable those write actions in preview using explicit server-side environment guards, or connect them only to isolated durable test services. Do not rely on a banner alone if the endpoint still accepts a submission that appears persisted. Verify production writes reach the intended durable backend.

The approved target remains the OCI Frankfurt application runtime with PostgreSQL and object storage after service validation and migration. Vercel may provide preview builds only where write paths are disabled or deliberately backed by isolated durable test services. Do not split production page rendering and authoritative writes across hosts without an explicit architecture decision, session/origin review and end-to-end verification.

## Shared rate limiting

Application attempt limits currently include process-local state and are not a durable shared control. Keep trusted reverse-proxy rate limits in front of the application to absorb floods before requests reach application/database code. The proxy must strip client-supplied forwarding headers and set trusted client address/protocol values.

For the PostgreSQL target, implement shared application-level rate limits using an atomic database operation (for example, one `INSERT ... ON CONFLICT ... DO UPDATE` per attempt against a keyed time-window record). Define keys by action and privacy-preserving subject identifier; do not store raw passwords, session tokens or unnecessary raw IP/email values. Handle concurrent requests safely, return the effective count/block state, expire/clean old windows and index lookup/cleanup fields. Apply consistently to staff/client/partner sign-in, activation, password confirmation and other abuse-sensitive endpoints. Proxy and application limits are complementary. Do not enable multiple replicas while security-critical limits or coordination remain process-local.

## Before rollout

1. Use a persistent restricted directory for `DEJADON_DATA_DIR`, production HTTPS and exactly **one Node application process**. Do not use a PM2 cluster, multiple containers, serverless replicas or a second maintenance writer on this adapter. A multi-process transactional database/object-store adapter is a separate infrastructure project.
2. Stop the old application and back up the entire data directory, including uploads. Restrict access: clients, staff, partner profiles and private documents contain personal information. File permissions are not a substitute for Windows ACLs, encrypted backups and host access controls.
3. The standalone migration command uses the repository’s TypeScript build dependency; run it before pruning development dependencies, or use the built application’s idempotent first-sign-in migration. Export `DEJADON_DATA_DIR` in the command environment and run `npm run migrate:admin`. The standalone command does not load Next’s `.env.local`. Migration 2 creates a restricted timestamped `migration-backups/admin-v2-*` copy of the current JSON documents, freezes legacy paid tier snapshots and records the migration and audit event. It is additive and idempotent. No accounts, prices, settlements or production fixtures are invented. Missing upload files are not reconstructed; back up the entire directory separately.
4. Run the production build and verification commands, then start the new app. Old stateless admin cookies intentionally require sign-in again. Existing client and partner accounts/sessions continue to use their existing hashes and IDs. First admin sign-in also runs the idempotent migration if it has not been applied.
5. Sign in, confirm each department’s assigned scopes and review the [financial policy](financial-workflows.md). Existing ordinary environment staff are deliberately limited to Media and Marketplace rather than retaining broad client access.

## One-time owner bootstrap

Set `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD` (12–128 characters) in the server environment before first sign-in. Alternatively an existing single-owner installation with no `SUPER_ADMIN_*` values can bootstrap from `ADMIN_EMAIL` / `ADMIN_PASSWORD`. Partial Super Admin configuration never elevates ordinary staff.

The first valid bootstrap creates hashed named accounts once, persists the `bootstrapped` flag and audit event, and uses those records thereafter. If explicit Super Admin credentials and distinct valid `ADMIN_*` credentials exist at that time, the ordinary account is created with Media and Marketplace roles only. There is no public bootstrap endpoint independent of valid credentials. Environment values cannot reactivate a suspended owner or reset a password after bootstrap.

After confirming persisted access and backups, remove bootstrap passwords from the running environment, restart, and sign in using the persisted account. Change the owner password through the password-confirmation control. Provision at least one additional trusted Super Admin if independent approval or recovery coverage is needed. The application prevents removing the final active Super Admin and prevents changing your own role assignment; a second owner performs changes to your access.

Use `/admin/users` to invite staff, set roles, additional grants/denials and separate client/partner scopes. Copy the single-use invitation token immediately and provide it securely to the intended person. The person opens `/admin-activate`, supplies the invited email, token and a new password. Invitations expire after 24 hours; replacement invalidates the previous token. No automatic invitation email is claimed. New or public partner/client accounts have no administrative authority.

Suspend/deactivate accounts or revoke their sessions in `/admin/users` with a reason and confirmation. Assignment changes revoke sessions immediately. An administrator’s password change revokes all other sessions and replaces the current cookie. Owner recovery after losing every active owner credential requires a deployment operator restoring a trusted administrative backup while the application is stopped; editing live identity files or rerunning bootstrap is not an account-recovery mechanism.

## Sessions and reverse proxy

Admin passwords use salted scrypt; invitation and 256-bit opaque session tokens are stored as SHA-256 hashes. Sessions expire after eight hours. Cookies are HttpOnly, SameSite=Lax, Secure in production, and sign-out revokes the server session. Role/scope/status changes are resolved per request. Role changes in a cookie have no authority.

Staff provisioning, policy changes, promo modifications and financial execution require a password confirmation within ten minutes. The header control confirms the current password and optionally changes it. Authentication, activation and reauthentication have application attempt limits. Configure trusted reverse-proxy limits too; strip untrusted forwarded headers and supply the real client IP/HTTPS protocol. Do not expose a second backend listener that bypasses the proxy. Origin/Host/protocol checks protect cookie-authenticated writes. SameSite cookies and origin checks supplement server authorization, not replace it.

## Provider configuration

Copy only placeholder names from `.env.example`; never commit real values.

| Variable | Purpose |
| --- | --- |
| `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD` | One-time owner bootstrap |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Legacy single-owner bootstrap or initial limited publishing staff |
| `DEJADON_DATA_DIR` | Absolute persistent restricted directory |
| `RESEND_API_KEY`, `RESEND_FROM` | Partner OTP email and verified sender |
| `PAYSTACK_SECRET_KEY` | Server-only NGN registration/upgrade/refund integration |
| `APP_BASE_URL` | Public HTTPS origin for payment callback |
| `PARTNER_RECONCILE_SECRET` | Random 32+ character scheduler credential |

Configure Paystack webhook `https://YOUR-DOMAIN/api/paystack/webhook`. Callbacks use `/partner-programme/payment`. Configure a scheduler to POST `/api/internal/partner-payments/reconcile` every minute with `Authorization: Bearer YOUR_PARTNER_RECONCILE_SECRET`. The handler validates the webhook’s raw-body HMAC and independently verifies charges/refund outcomes. Keep test and live data directories separate. Missing credentials fail closed; no app route bypasses payment/email verification for testing.

There is no configured client-transfer provider, shipping integration, marketplace checkout, quantitative stock system, newsletter delivery campaign or commission ledger. Do not advertise those operations as live.

## Journal recovery and backups

Back up the entire directory together while the app is stopped, or use a coordinated filesystem snapshot. Include JSON documents, `uploads`, `managed-assets`, migration backups and any `.transaction.json` journal. `support-tickets.json` contains private customer and staff messages; restrict backup access and retention to the support-data policy. No maintenance process may modify the directory while the app is running.

The storage queue recovers a complete redo journal before reading or accepting another mutation. It writes/fsyncs staged file contents and uses rename replacement. A valid leftover journal should be replayed by the application, not deleted to hide an error. An invalid journal fails closed: stop the application, preserve a forensic copy, and restore a consistent trusted directory backup. Power-loss semantics also depend on the operating system and disk; no arbitrary hardware-failure or distributed atomicity guarantee is claimed.

Audit hash chains help compare against trusted offline backups. Disk administrators can modify/recompute them, so retain backups outside the application’s writable identity. Monitor storage errors, denied privileged activity and refund/payment exceptions. Logs must never contain environment secrets, tokens, full bank details or live personal fixtures.

## Rollback

Stop the application and provider reconciliation scheduler. Preserve the post-upgrade directory before recovery. Restore the **entire** pre-upgrade backup and the previous application revision together; do not restore only a single financial/identity file or reuse new admin cookies. Post-upgrade payments and provider refunds cannot be undone by a database restore. Reconcile Paystack activity since the backup before reopening payment registration. Prefer a forward fix where live financial activity occurred.

Migration backups provide pre-migration JSON documents for inspection, not a substitute for the complete upload/data backup. Schema changes are additive; SQL constraints/migrations and RLS do not exist in this repository.

## Client service and savings rollout

Migration 3 is included in `npm run migrate:admin`. Run it with the application stopped, the intended `DEJADON_DATA_DIR` exported and a complete consistent backup. It also runs idempotently on admin sign-in/client service reads. `migration-backups/client-services-v3-*` contains pre-backfill JSON; the marker and new assignments commit together. Existing client hashes, token expiry/usage and sessions are preserved. Rollback still requires the entire matching data directory and application revision.

Include `client-services.json`, `savings-config.json`, `savings-accounts.json`, `finance-payments.json`, `finance-ledger.json` and the existing `finance.json`, `audit.json`, `migrations.json`, product catalogue and immutable uploaded photos in coordinated backups. Do not run the migration CLI alongside the live process. Preserve journals and all payment references. The single-process persistent-disk limitation applies to savings too.

In Clients, select a saved client and use Assigned services. In Client savings, select that client to start representative enrollment, review consent, approve enrollment and separately activate the savings account. Existing Agro editors cannot do this without explicit additional grants. Configure plans and product-linked food offers in the same savings workspace; use Finance for provider reconciliation and independent withdrawal approval. Staff reasons/actor history remain administrative; actual fulfillment updates are customer-facing and must contain appropriate information.

## Savings collection operations: required dual-channel controls

The target operating model includes verified bank-transfer contributions and staff-recorded physical cash contributions. Both channels must credit the same append-only savings ledger. The current release supports only isolated Paystack test contributions; the cash collection workflow is not implemented.

Before enabling production collection:

- Confirm the Paystack production account supports the intended bank-transfer customer journey. Document the actual transfer instructions and provider verification mechanism; do not assume a dedicated virtual account exists unless it has been provisioned and tested.
- Implement server-side verification, unique references, idempotent webhook/reconciliation processing and exception handling for digital contributions. Credit only after provider verification.
- Implement a phone-usable field claim interface: representative enters customer user ID and claimed amount; server binds staff identity and submission time, enforces client scope and creates a pending claim only. This action does not create a savings credit or represent cash as received by De Jadon.
- Implement a phone-usable office cashier workspace. The cashier sees customer name, user ID, active savings account, claimed amount and handover batch; physically counts cash; records actual received amount; and validates/rejects/short-receives each claim. Only cashier validation posts the actual amount to the shared ledger.
- Enforce person-level separation: claimant cannot validate own claim; cashier cannot validate own claim; Finance cannot reconcile batches containing their own claims/validations; Super Admin cannot bypass these restrictions.
- Track claimed-but-unvalidated exposure by representative, with count, total, age and exceptions. Label it as claimed cash awaiting handover, not verified custody.
- Ensure cash and digital contributions create distinct, source-labelled entries in the same ledger. Derive balances from confirmed ledger entries only. Use compensating entries for corrections; never silently edit or delete a confirmed contribution.
- Add a cash register and Finance reconciliation controls for cash validated at the office and subsequent deposits. Cashier validation is receipt into De Jadon custody; it is not proof of bank deposit.
- Test customer statements, duplicate submissions, staff permission boundaries, reversals, refunds, over-target cases, concurrent updates, backup/restore and reconciliation exceptions using isolated fixtures.

Do not enable live savings collection or accept operational cash contributions until the custody/handling arrangements, responsible staff, customer terms, financial controls and applicable approvals are documented and the production workflows have passed acceptance testing.

`SAVINGS_PAYMENTS_MODE=disabled` is the default. For isolated testing only, use `test` with an `sk_test_*` Paystack key, `APP_BASE_URL` and a dedicated test directory. No setting currently enables live savings or payouts. Existing HMAC-authenticated `/api/paystack/webhook` dispatches `DJ-SAVE-*` references to server verification. The existing authenticated `/api/internal/partner-payments/reconcile` job also checks a bounded savings batch, including previously confirmed transactions for reversals and verified refund observations. The existing partner response fields remain and a `savings` result is added. Monitor its errors and Finance exceptions; reconciliation cannot verify test transactions using a live key.

The nine [2027 brochure packages](financial-workflows.md#2027-marketplace-food-packages) have a fixed deadline and automatically adjusted contributions. To pause new requests, mark an individual product out of stock, draft or archive it under Products. Confirmed requests appear in Client savings for review, approval and activation. Other products still require an explicitly configured and published offer to support enrollment. Live collection remains disabled.
## Approved pre-production infrastructure migration: OCI Frankfurt and PostgreSQL

**This section is the approved target plan, not a report that the migration has already happened.** The current application still runs on JSON storage. Until PostgreSQL-backed repositories and a production release are complete, follow the one-process/persistent-directory instructions above without exception.

The approved hosting region is OCI Frankfurt, `eu-frankfurt-1`. PostgreSQL is the approved database engine. The precise OCI database product is not yet selected: first verify availability in Frankfurt, supported PostgreSQL versions/extensions, private networking, connection limits, backups/PITR, maintenance windows, monitoring, high availability, pricing and service quotas in the actual tenancy. Prefer managed PostgreSQL if it satisfies those requirements. If it does not, evaluate PostgreSQL on OCI Compute with an explicit owner-operated patching, monitoring, backup, restore and HA plan. Do not describe a managed service, version, price or availability zone as confirmed before checking the tenancy.

### Provisioning sequence

1. Confirm OCI tenancy access, region enablement, service limits and the selected Frankfurt availability domain/fault-domain placement.
2. Compare managed PostgreSQL and self-managed PostgreSQL on total cost, operational burden, version support, backups/PITR, HA, private networking and recovery. Record the chosen product and exact configuration before provisioning.
3. Create a private VCN/subnet design. Do not assign a public IP to PostgreSQL. Restrict database ingress to the application runtime and controlled administrative access. Require TLS and least-privilege database users.
4. Provision the application runtime in Frankfurt. Initially use one application instance while shared rate limits, session coordination, scheduled jobs, reconciliation locks and other process-local state are reviewed. Do not introduce Kubernetes or microservices as a prerequisite.
5. Select object storage for uploaded public media and private documents only after verifying regional availability and access-control features. Use separate private access policies for public assets and customer documents; store metadata and object keys in PostgreSQL.
6. Configure secrets outside source control and build artifacts. Separate development, test, staging and production credentials, databases and provider environments.
7. Deploy the PostgreSQL schema and application to a non-production environment. Run database-backed integration tests, provider test flows, backup/restore tests and latency checks from Nigeria before production approval.

### PostgreSQL migration acceptance

- Inventory every JSON collection and all code paths that read/write it. Identify ownership, uniqueness, retention, audit, transaction boundaries and any process-local coordination.
- Define versioned SQL migrations, relational tables, foreign keys, unique constraints and indexes. Keep client, partner and staff account/session domains separate.
- Replace whole-collection JSON reads/writes with typed repositories and explicit SQL transactions. Do not retain JSON and PostgreSQL as competing sources of truth or introduce indefinite dual writes.
- Preserve current business invariants: partner entitlement snapshots; separate financial approval/execution; savings account ownership and consent; provider verification; idempotent callbacks/refunds; one shared savings ledger; compensating reversals; audit actor history; scoped staff access.
- Use PostgreSQL integration tests for concurrency, rollback, unique-key races, account/session isolation, role/scope revocation, payment replay, refund/reversal behavior, cash receipt uniqueness, ledger immutability, support ownership, audit insertion and object-storage authorization.
- Define database backup retention, RPO/RTO, PITR (if supported), monitoring/alerts and tested full restore. Restore tests must include object storage and secrets/configuration needed to operate the service.
- Remove the JSON adapter from production execution only after every production path uses the new repositories and object-storage boundary and the release has passed acceptance.

There is no production customer dataset to convert. Confirm whether any local operational/test records must be retained; otherwise create only explicitly approved seed/configuration records. Never invent partner prices, savings plans, product contents, customer balances or financial terms. Keep any legacy JSON import utility offline, explicit, reviewable and idempotent.

### Region, latency and data protection

Keep the application, database and object storage in `eu-frankfurt-1` where supported by the chosen services. Measure real request and database latency from Nigeria after provisioning; do not estimate performance from geography alone.

Because Frankfurt is outside Nigeria, complete a documented Nigeria Data Protection Act and cross-border transfer review before real customer, partner, staff or financial personal data is stored there. Confirm the applicable transfer mechanism and safeguards, controller/processor responsibilities, processor agreements, privacy notices/lawful basis, retention, access requests, incident response and breach handling with the organization's responsible privacy/legal adviser. Selecting a cloud region does not itself satisfy those requirements.

### Domain cutover plan

The intended interim public domain is `dejadongroup.org`, subject to confirmed registration and DNS control. Recovery of `dejadongroup.com` remains a separate objective. Do not bind the infrastructure migration to successful recovery of the .com domain.

Keep the canonical origin configurable. When the interim domain is controlled, set `SITE_URL` and `APP_BASE_URL` to its HTTPS origin. A later .com cutover must update DNS, TLS, `SITE_URL`, `APP_BASE_URL`, secure-cookie behavior, callback and webhook URLs, Resend links/sender configuration, canonical metadata, sitemap, robots rules and permanent redirects together. Do not change the canonical host until ownership, DNS and HTTPS are verified.
