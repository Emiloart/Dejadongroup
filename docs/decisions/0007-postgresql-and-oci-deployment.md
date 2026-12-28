# ADR 0007: PostgreSQL persistence and OCI Frankfurt deployment

**Status: Accepted as the pre-production target; implementation and OCI service selection pending.**  
**Decision date:** 27 December 2026  
**Supersedes:** ADR 0001 for the target persistence architecture. ADR 0001's operational restrictions remain binding until the migration is released.

## Context

The application currently persists business and identity records in JSON files through `src/lib/site-storage.ts`. The adapter serializes writes inside one Node.js process, reads and rewrites whole collections, and uses a local redo journal. It has no cross-process transaction coordination, database constraints, indexed relational lookups or multi-host failover. This is a material constraint for a system that handles client and partner identities, staff authorization, customer support, payment records, savings contributions and audit history.

The current data store is not an appropriate production foundation for multiple application instances or a growing financial ledger. The owner has approved moving to PostgreSQL before launch. There is no production customer dataset that needs a live migration; this allows the persistence model to be corrected before real customer records are introduced.

The selected deployment geography is OCI Frankfurt (`eu-frankfurt-1`). The exact database and object-storage products must be selected only after their availability, supported versions, regional placement, service limits, pricing, backup/recovery capabilities and operational requirements have been verified in the actual OCI tenancy.

## Decision

1. Replace the JSON persistence adapter with PostgreSQL as the authoritative transactional store before production launch.
2. Deploy the application and database in OCI Frankfurt, subject to a regional service and cost validation. Do not assume that a named managed PostgreSQL service, version or feature is available in Frankfurt until verified.
3. Use a managed PostgreSQL service if it is available in the selected region and meets the required version, network, backup/PITR, security and cost requirements. If it does not, evaluate a PostgreSQL deployment on OCI Compute with an explicit owner-operated patching, monitoring, backup, restore and high-availability plan. Do not silently substitute a different database engine.
4. Keep binary uploads, images and private documents out of PostgreSQL unless a specific transactional requirement justifies storing them there. Use an OCI object-storage service only after confirming its Frankfurt availability, access controls, lifecycle and backup behavior. Store object keys and metadata in PostgreSQL.
5. Keep the application as a modular monolith initially. PostgreSQL removes the JSON adapter's single-process write limitation, but does not by itself make every part of the application safe to scale horizontally. Audit and replace process-local rate limits, job locks, schedulers, caches and any other in-memory coordination before enabling multiple application replicas. Retain trusted reverse-proxy rate limits in front of shared application controls. The PostgreSQL target should use an atomic upsert-based rate-limit store keyed by action and privacy-preserving subject identifier, with concurrency safety, expiry/cleanup and indexed lookups. Do not store raw credentials or unnecessary raw identifiers.
6. Use typed domain repositories and explicit transaction boundaries. Do not replace the JSON adapter with a single generic JSONB document store. Use relational columns, constraints and indexes for identity, ownership, authorization, payments, ledger entries and operational state. Use JSONB only for bounded provider payload snapshots, versioned terms/configuration snapshots and genuinely flexible metadata.
7. Keep client, partner and staff identities and sessions separate. Shared password-hashing and token utilities are acceptable; a shared account table, interchangeable sessions or cross-domain login is not.
8. Keep staff administration under `/admin`. Do not add a staff link to the public website, public footer, client/partner login or public registration. Staff are provisioned by authorized administrators; no public staff self-registration is introduced. Staff authorization is enforced on every server-side page, API and data operation. Hiding a link is not a security control.
9. Preserve financial invariants: integer minor-unit amounts (NGN kobo), currency on every monetary record, idempotency constraints, provider verification before digital credit, confirmed staff receipt before cash credit, one savings ledger for both channels, append-only ledger entries and compensating reversals. Approval must never be represented as a completed transfer.
10. Preserve audit accountability with append-only audit events, actor kind/identifier, timestamp, action, resource, outcome, correlation ID, reason and redacted change data. System and anonymous actors must remain representable; the actor column must not require every historical actor to be a staff foreign key.

## Target domain model

The schema is a domain model, not a one-table-per-JSON-file conversion. Names below are logical entities; final SQL names, columns and migration ordering are to be defined in implementation migrations.

### Identity and access domains

- **Clients:** client profile and verification state; client credentials; activation-token records; client sessions. Client identity remains the owner of Agro-Real Estate and savings records.
- **Partners:** partner profile and registration state; partner credentials; email-verification challenges; partner sessions; partner tier and entitlement snapshots.
- **Staff:** staff account; credential state; staff sessions; invitations; role assignments; explicit permission grants and denials; client scopes; partner scopes; administrative settings and second-approval policy.
- Each identity domain has independent credential and session tables, token lifecycle, status and revocation behavior. Unique email constraints are scoped to the relevant identity domain unless the owner explicitly approves a cross-domain restriction. Do not make a client session valid for a partner or staff route.
- Preserve existing admin role-to-permission defaults in application code initially. Persist staff role assignments, grants, denials and scopes. Scope records should reference actual client/partner IDs where applicable; the existing `all` scope remains an explicit mode rather than a magic record ID.
- Staff sign-in remains at `/admin`. The current invitation activation route is `/admin-activate`; the migration should place the canonical activation route within the `/admin` route family (for example `/admin/activate`) and retain a temporary redirect/compatibility route only if required. This route adjustment is a target, not a claim about the current implementation.

### Business and service records

- **Client services:** service assignments, status, responsible actor and append-only status history.
- **Savings configuration:** versioned plans, published food-package savings offers and immutable accepted-term snapshots.
- **Savings accounts and enrollment:** account owner, service, representative, consent, review/approval/activation lifecycle, selected plan/package snapshot and fulfillment history.
- **Marketplace:** products, publication state, prices, availability, media references and listing history. Checkout, inventory, shipping and order processing remain separate future capabilities and must not be inferred from catalogue records.
- **Partner programme:** tier definitions and versions, partner entitlements, promo codes and usage reservations, registrations, upgrade quotes and entitlement snapshots.
- **Customer support:** tickets, messages, assignment, status transitions, internal notes and customer-visible responses, with ownership preserved across client and partner domains.
- **Managed content and media:** announcements, resources, promotions, news, newsletter consent/subscribers, asset metadata and audience/tier restrictions. Binary assets live in object storage; the database stores object keys, checksums, MIME/size metadata, access classification and lifecycle state.
- **Client and partner operational records:** profile, property/investment records, service notes, documents, communications and other current domain data retain explicit ownership and authorization boundaries.

### Finance and audit

- **Provider payments:** payment intents, provider references, provider transaction IDs, environment, amount, currency, payer/account association, status transitions, webhook/event receipts and reconciliation state.
- **Partner payments/refunds:** preserve their current source-of-truth semantics, eligibility snapshots, provider refund IDs, exceptional review and execution claims. Do not collapse partner programme entitlements into the savings ledger.
- **Financial operations:** manual adjustment requests, approvals, refund review/retry, withdrawal requests, approval policy and execution outcomes. Keep initiator/reviewer/approver identities and enforce separation of duties.
- **Savings ledger:** one append-only ledger for both verified digital contributions and confirmed cash collections, linked to exactly one savings account. Each entry records source channel, amount in kobo, currency, effective/recorded time, unique reference/idempotency key, actor or provider identity, source record and any compensating entry. The ledger is the sole source of confirmed savings balance and progress.
- **Cash collection and reconciliation:** a cash collection record/receipt references the client, savings account, staff collector, amount, collection time and confirmation. Cash register/reconciliation records compare recorded collections with cash physically held and later deposits. A staff receipt is not proof of bank deposit or settlement. Cash corrections use compensating entries; never mutate a posted ledger credit.
- **Cash claim and cashier handover workflow:** a field representative submits a pending claim containing customer/user ID and claimed amount. The server derives claimant identity and submission time; the claim is scoped to assigned clients and is not a cash receipt or ledger credit. At the office, the cashier sees customer identity, active savings account and claim, physically counts the handover, records actual amount received and validates/rejects/short-receives the claim. Only successful cashier validation and ledger posting credit the customer. Preserve claimant, cashier, timestamps, claimed/received amounts, batch, variance and audit history. Track pending claimed exposure per representative without representing it as verified cash custody. Finance separately reconciles validated office cash to deposits.
- **Cash separation of duties:** enforce restrictions by staff identity, not role name. A claimant cannot validate their claim; a cashier cannot validate a claim they submitted; a person cannot reconcile a batch containing claims they submitted or validated. Super Admin privileges do not bypass these restrictions. Finance-approved corrections use compensating ledger entries and preserve the original.
- **Cash custody policy:** designated office cashier and formal handover are the default. Overnight personal holding, after-hours handling, pending-claim escalation deadlines and deposit service levels require explicit management approval and legal review before live cash collection. Any approved overnight exception must be logged, acknowledged by a second person and assigned to a named custodian.
- **Audit:** append-only event table with indexes for time, actor, action and resource. Preserve the existing hash-chain intent if it remains useful, but do not describe a database-resident hash chain as externally immutable. Restrict update/delete privileges on audit and ledger tables at the database role level; use triggers or guarded database functions as an additional control where practical.

## Data and transaction rules

- Use `BIGINT` integer minor units for NGN kobo, with an explicit ISO currency code. Reject fractional kobo and unsafe floating-point conversions at API boundaries.
- Enforce unique constraints for normalized identity email within each account domain, activation/invitation token hashes, provider references, provider transaction IDs within their provider/environment scope, cash receipt numbers, idempotency keys and other domain-specific natural keys.
- Use foreign keys for owned records and explicit delete/restrict policies. Financial, audit, entitlement and identity history should normally be retained or deactivated rather than cascaded away.
- Use database transactions for coupled state changes: payment verification plus ledger posting, cash confirmation plus ledger posting, enrollment state changes, entitlement changes, approval claims, refund state changes and audit event insertion.
- Provider HTTP requests must not be held open inside a database transaction. Persist an intent/claim, call the provider, then persist the verified result in a new transaction. Reconcile uncertain outcomes before retrying.
- Use row-level locking or equivalent concurrency control for account-target caps, one-open-account rules, promo reservations, withdrawal reservations, cash receipt uniqueness and idempotent ledger posting.
- Do not expose arbitrary SQL or allow request-supplied IDs, amounts, roles, balances, payment states or ownership to bypass domain services.
- Use least-privilege database roles: runtime application role, migration role and backup/operations role must be distinct. The runtime role must not own the database or have unrestricted schema/DDL privileges.
- Use connection pooling appropriate to the chosen hosting model. Configure TLS for database connections and private networking/firewall rules so the database is not exposed to the public internet.

## Staff administration usability

The complete `/admin` experience is a mobile operational requirement as well as a desktop interface. Every workspace and workflow—including field cash-claim submission, cashier handover validation, Finance reconciliation, support, client records and staff/security management—must be operable on common phone widths without desktop-only controls. Use touch-appropriate targets, mobile navigation, readable record/card layouts instead of mandatory wide tables, keyboard-safe forms, accessible focus/status behavior and clear confirmation for financial actions. Preserve identical server-side authorization, scopes, reauthentication and audit controls. Release acceptance must exercise critical workflows at 360px and 390px widths and on a touch device or equivalent automation. See [administration architecture](../admin/architecture.md#mobile-administration-requirement) for detailed criteria.

## Deployment and data location

- OCI region: `eu-frankfurt-1` (Frankfurt). Keep application, database and object storage in the selected region where the required services support it.
- The current Vercel production/preview role and public form write paths must be verified before accepting external submissions. Current JSON/local-file writes are not durable on a serverless preview filesystem. Preview writes must be disabled by server-side environment guards or use isolated durable test services; a demo label alone is insufficient. Do not split production rendering and authoritative writes across hosts without an explicit reviewed decision.
- The application runtime is initially a single OCI Compute deployment. A second application instance is a later scaling decision after shared rate limiting, session behavior, background jobs, scheduled reconciliation, locks and health checks have been made replica-safe.
- The PostgreSQL service must use private network access, encrypted storage, automated backups and point-in-time recovery where supported. Define retention, recovery point objective (RPO), recovery time objective (RTO), alerting and a tested restore procedure before production.
- Use object storage for uploads/private documents only after confirming the regional service and implementing private buckets, signed or authenticated delivery, content-type/size validation, lifecycle rules and backup/versioning requirements. Public assets and private client documents must not share unrestricted access policies.
- Store secrets in an appropriate OCI secret-management facility or protected runtime environment. Never put provider credentials, database passwords or signing secrets in source control, image layers or public build variables.
- Measure connection and request latency from Nigeria after provisioning. Frankfurt is the chosen hosting region; measured latency, not assumption, will determine whether application caching/CDN or later regional optimization is needed.

## Domain and environment configuration

- Use the currently controlled interim domain as the canonical origin only after registration, DNS and HTTPS are confirmed. `dejadongroup.org` is the intended interim domain; do not assume it is already registered or controlled.
- Continue to pursue recovery of `dejadongroup.com`. The future cutover must be an explicit change to DNS, TLS, `SITE_URL`, `APP_BASE_URL`, secure-cookie behavior, callback and webhook URLs, Resend links/sender configuration, canonical tags, sitemap, robots rules and permanent redirects.
- Keep development, test, staging and production database credentials/data isolated. Paystack test and live environments must not share a database or data directory. Test fixtures must never be copied into production.

## Nigeria data-protection and cross-border review

Hosting in Frankfurt places relevant data outside Nigeria. Before storing real customer, staff, partner or financial personal data there, complete a documented Nigeria Data Protection Act review with the organization's responsible privacy/legal adviser. Determine the applicable cross-border transfer mechanism and safeguards, controller/processor roles, processor agreements, notices/consent or other lawful basis, retention, access requests, breach handling and regulator-facing obligations. This ADR is an engineering decision, not a legal determination or a claim that the transfer requirements have already been satisfied.

## Migration plan and acceptance gates

Because no production customer data exists, the migration is a pre-launch schema/application migration rather than a live customer-data conversion. Confirm whether any operational or test records need to be retained; otherwise recreate only approved seed/configuration data and never invent prices, benefits, balances or financial terms.

1. Inventory every current JSON collection and its readers/writers, including client, partner, admin, finance, savings, support, content, products, assets, audit and migration records. Record ownership, uniqueness, retention and transaction boundaries.
2. Define the relational schema and migration versioning. Review foreign keys, unique constraints, indexes, append-only permissions and all financial state transitions before implementing repositories.
3. Introduce typed repository interfaces and PostgreSQL implementations behind domain services. Avoid a long-lived dual-write design. Keep any JSON import utility offline, explicit and idempotent if legacy fixtures must be retained.
4. Migrate one domain at a time while preserving API contracts and authorization behavior. Do not leave JSON and PostgreSQL as competing sources of truth.
5. Add PostgreSQL-backed domain and HTTP integration tests. Cover concurrent requests, transaction rollback, unique-key races, session revocation, staff scopes, payment/webhook replay, refunds/reversals, cash receipt idempotency, ledger immutability, support ownership, audit insertion and object-storage authorization.
6. Run lint, type checking, production build and all existing regression suites. Run tests against an isolated PostgreSQL database/schema, not only temporary JSON directories.
7. Verify backup creation, point-in-time recovery where supported, full restore, object restoration, key/secret recovery, and reconciliation of external Paystack activity after a restore.
8. Deploy to a non-production OCI environment, test from Nigeria, verify email and Paystack test flows, verify domain/TLS/proxy headers, inspect logs/metrics and complete security review.
9. Complete the Nigeria cross-border data-protection review and approve real customer-data hosting before production data is introduced.
10. Remove the JSON adapter from production execution only after all production paths use PostgreSQL/object storage and rollback/restore procedures are accepted.

**Production gate:** no real savings collection, cash custody or customer financial balances are enabled by this ADR. Those operations remain subject to the separate business, custody, provider, regulatory and operational approvals in the financial workflows.

## Consequences

The move introduces schema migrations, database operations, connection management, backup/restore and a more formal transaction model. In return, it provides relational integrity, indexed lookup, concurrency control and a path to safe multi-instance operation. The migration is not complete when a database has merely been provisioned; application repositories, tests, deployment, backup/restore and all production workflows must use and verify it.
