# Department administration

> **Implementation update** · See the [PostgreSQL setup guide](postgres-setup.md) for this branch. References to JSON storage, the previous staff activation URL and missing cash screens describe the earlier release. Production savings remain disabled.

See [the preliminary audit](audit.md) for the actual pre-change implementation. The application retains Next.js route handlers, existing client/partner authentication and the JSON repositories. No second admin authentication provider, database or ORM was introduced.

## Identity, roles, permissions and scopes

`admin-store.ts` stores named administrative identities and hashed opaque sessions. `admin-permissions.ts` is the permission catalogue and default role mapping. Multiple roles combine permissions; explicit grants add permissions and explicit denials remove them. The server resolves the current account, active status, current assignments and session on every request. Role/permission/scope changes revoke sessions. Public client/partner registration cannot provision an administrator.

| Role | Default workspace / authority |
| --- | --- |
| `super_admin` | All administration areas, role assignment, security policy, audit and promo modification |
| `customer_support_admin` | Scoped dashboard support queue, customer replies, assignment, resolution and private internal notes |
| `media_admin` | Content, original-source news previews, publishing, media, newsletter management/export |
| `marketplace_admin` | Product listings, prices, photos, availability, publication, archive and history |
| `partner_programme_admin` | Assigned partner records, membership access, tiers/benefits and registration/upgrade status; no promo access by default |
| `agro_real_estate_admin` | Assigned clients, verification, activation tokens, property/investment records, milestones/dates, documents, communications and initial withdrawal review |
| `finance_admin` | Payment reads/reconciliation, refund review, withdrawal approval and financial reports; no execution or balance-adjustment permission by default |
| `content_editor` | Draft creation/editing and media uploads; cannot change published content |
| `content_publisher` | Read and explicit publication/unpublication; cannot edit or create content without a separate grant |

Only Super Admin can receive `admin.roles.manage` or `partners.promocodes.manage`. These restrictions are checked both when saving assignments and when deriving effective permissions. Financial execution grants require a Finance or Super Admin assignment. A Finance role alone does not imply execution authority. Manual balance adjustments require an explicit `finance.balances.manage` grant (or Super Admin).

Client and partner scopes are independent: `all`, a list of record IDs, or an empty list granting no records. Missing/invalid identity or permissions cannot grant access. Assigned client administrators cannot create arbitrary new clients; creation requires the create permission and all-client scope. Denied record access uses 404. List APIs filter records before returning sensitive information. Assigned partner payment reconciliation also checks the payment owner’s scope. Private client documents use the client’s scope on every download.

`admin-access.ts` centralizes page authorization, API permission guards, resource scope and mutation revalidation. Privileged writes verify the browser Origin. Ordinary storage mutations revalidate within the same serialized transaction as data and audit persistence. Payment verification/refund calls run outside the encompassing transaction so provider intents are durably saved before external requests. Provider jobs retain their own atomic claims and idempotency protections. Repository helpers are internal server modules; route handlers and administrative services form the authorization boundary.

## Mobile administration requirement

The entire staff administration experience under `/admin` is a first-class mobile workflow, not a desktop interface that merely scales down. Staff must be able to complete authorized work from a phone, including field-representative cash-claim submission, cashier claim review and physical handover validation, Finance reconciliation, customer support, client records, content operations and staff/security administration.

### Interaction and layout requirements

- Design and verify narrow layouts from 360 CSS pixels upward, including common 360, 375, 390 and 430 pixel phone widths. Support portrait and landscape without hiding essential actions.
- Keep responsive navigation reachable without consuming the working area. The active workspace, account identity and security/session controls must remain understandable on a small screen.
- Keep primary actions visible and reachable. Sticky actions must not cover content, keyboard focus or system navigation; respect device safe-area insets.
- Use touch targets of at least 44 by 44 CSS pixels where practical, with spacing that prevents adjacent destructive or financial actions being tapped accidentally.
- Do not require horizontal scrolling for core tasks. Convert wide tables into readable stacked records/cards or deliberate mobile detail views while preserving fields, status and permissions. Secondary analytical tables may scroll only when clearly indicated and usable.
- Forms must use phone-appropriate input types, labels, validation, readable error placement and sensible focus order. Keep important identifiers and monetary amounts visible during review. Do not rely on hover, right-click, keyboard shortcuts or desktop-only interactions.
- Ensure dialogs, menus, date/time controls, file uploads, search, filters, pagination and confirmation steps work with touch and the on-screen keyboard. The keyboard must not obscure the active field or final submit/confirm action.
- Present financial amounts, customer identity, account references, claim status and irreversible actions clearly. Require explicit confirmation for high-impact actions.
- Preserve server-side authorization, record scopes, CSRF/origin protections, reauthentication and audit behavior identically across desktop and mobile. Responsive presentation is not a security boundary.
- Meet accessible contrast, visible focus, semantic labels and screen-reader status announcements. Do not communicate status by colour alone.

### Mobile acceptance

Test every administrative workspace at minimum 360px and 390px viewport widths plus a representative larger phone width. Exercise real workflows: sign-in/reauthentication, navigation, search, scoped record access, validation, uploads where supported, pending/empty/error states, confirmation dialogs, long records and successful/failed mutations. Specifically test field claim submission and cashier handover, including short-received claims, on a touch device or equivalent mobile browser automation. Verify no clipped controls, accidental page overflow, keyboard obstruction, inaccessible menus or browser-console errors. Desktop regression coverage remains required.

This is a product and release requirement, not a statement that the current admin UI has already passed these tests.

## Workspaces and routes

| Area | Pages | Protected APIs |
| --- | --- | --- |
| Customer Support | `/admin/support` | `/api/admin/support[/:ticketId]`; checks support permissions and independent client/partner scopes |
| Media & Content | `/admin/content`, `/admin/news`, `/admin/newsletter` | `/api/admin/governance/content`, `/upload`, `/media`; existing news/newsletter APIs |
| Sales & Marketplace | `/admin/products` | Existing `/api/admin/products[/:slug]` with permission/publishing checks |
| Partnership Program | `/admin/partners` | `/api/admin/partner-programme/{overview,tiers,members,promos,payments}` |
| Client & Agro-Real Estate | `/admin/clients`, `/admin/client-records` | Existing client/token APIs; `/api/admin/governance/client-records`, scoped uploads |
| Finance & Payments | `/admin/finance` | `/api/admin/governance/finance` reads, exports, approval actions and reconciliation |
| Super Admin | `/admin/users`, `/admin/audit`, `/admin/settings` | `/api/admin/governance/{users,audit,settings}` |

Unauthenticated APIs return 401; authenticated permission failures return 403; inaccessible records and department pages return 404; incompatible state/duplicate operations return 409. Forms show errors without exposing stack traces or provider credentials. Existing public/client/partner routes retain their authentication boundaries.

Read-only or publication-specific grants are independent from write grants. For example a content publisher uses the explicit publish action, while a content editor imports article drafts and cannot alter a published article. Existing full publishers continue to import article links directly into the four-slide carousel. Blog images always come from the source article; no manual blog-image control was added.

## Content and media

Managed content supports announcements, homepage updates, public resources, partner resources and promotions with unique URL keys, plaintext body, metadata summary, optional safe link, media reference, audience, optional current-tier allowlist, and draft/published/archived states. Homepage key `about` replaces the existing About text only when published. Only published public records appear in public managed-content sections; partner-only material is excluded from public pages and generic media routes. Older records without an audience remain public for compatibility. Draft preview never publishes a record.

Media supports signature/MIME-checked JPG, PNG, WebP, MP4 and WebM, up to 20 MB. Partner resources additionally support PDF uploads under the same size cap. Replacement uploads create a new asset; choose it on the content and republish. Folder/title metadata organizes assets. Archiving a referenced published asset is blocked. Private client PDF/image documents are limited to 5 MB and cannot be selected as public content media. Partner resources are listed and downloaded through a dedicated route that checks current active membership and current tier on every request; an empty tier allowlist means all registered tiers and a nonempty list is explicit. Document downloads use attachments, authentication/scope checks and no-store headers. Uploads are stored outside the public directory; file signature checks are not malware scanning. Upload files are immutable; orphan file cleanup is an offline maintenance task.

Products support draft, published and archived states. Existing DELETE becomes archive, preserving record/history. Public catalogue/detail routes still show only published listings. Quantitative stock, orders, fulfillment, commercial payments and performance analytics are unavailable because there is no source ledger. Availability labels remain supported.

## Persistence and accountability

Existing `products.json`, `news.json`, `newsletter.json`, `clients.json` and `partner-programme.json` remain authoritative. New collections: `administration.json`, `audit.json`, `finance.json`, `managed-content.json`, `assets.json`, `client-notes.json`, `migrations.json` and `support-tickets.json`. Relationships reference stable record IDs and are validated by services; uniqueness and transitions are enforced under the storage mutex. No SQL foreign keys or RLS are claimed.

The single-process adapter serializes coordinated document writes. A redo journal is written before document replacement, file contents are synced, and startup/read recovery replays an incomplete transaction. Ordinary failed callbacks stage nothing. Corrupt journals fail closed and require operator recovery. This protects application-level coordinated writes; it does not provide multi-process locking, arbitrary hardware-failure guarantees or a distributed transaction with Paystack.

Audit events include stable ID, named actor ID, action, resource, UTC time, outcome, correlation ID, reason and redacted changes. No application route edits/deletes audit events. Events link previous/current SHA-256 hashes. This detects accidental/telltale changes when checked against trusted backups, but a disk administrator can recompute a chain; it is not externally immutable. Passwords, session/activation/invitation tokens, full bank accounts and unnecessary profile fields are redacted. Before/after payloads are bounded. Super Admin filters global history by actor/action/resource/date; departments receive only their relevant history. Histories begin at migration, with earlier partner events retained in their existing legacy list.

In-app operational notifications derive from real scoped records: incomplete registrations, payment exceptions, refunds needing attention, withdrawal reviews, financial approvals and denied privileged operations. No new notification provider or automatic email campaign was introduced.

Dashboard customer support is account-bound across two ownership domains: client ID and partner ID. Customer API routes resolve the selected role from its existing cookie and only return the matching account's tickets. The support role receives only name/email context and records allowed by its existing client/partner scopes. Staff action logs omit message and internal-note text. See [ADR 0006](../decisions/0006-dashboard-customer-support.md) for state transitions, limits and production retention requirements.

## Shared client services and savings

The client repository stores client identities, scrypt password hashes, hashed activation tokens and hashed sessions in PostgreSQL or the local file store. `/dashboard/client` is the shared overview; `/dashboard/client/agro-real-estate`, `/dashboard/client/flexisave`, `/dashboard/client/food-package-savings` and the existing `/dashboard/client/profile` use the same server layout and session. Navigation reads current server assignments. Unassigned/suspended services return 404 on private routes and APIs. Identity/profile responses redact Agro fields when that service is unavailable.

`client-services.ts` owns stable assignments (`id`, `clientId`, recognized service, enabled/suspended/inactive status, timestamps, responsible actors, append-only transition history). Access is distinct from enrollment and account activation. An inactive assignment must be enabled before it can be suspended; duplicate statuses/unknown services/nonexistent clients fail. The existing Agro client-creation workflow still assigns initial Agro access. Additional services never issue/consume an activation token or reset sessions/passwords.

Migration 3 backs up current JSON to `migration-backups/client-services-v3-*`, then atomically backfills one Agro assignment per existing client, preserving any existing assignment status. Its marker prevents later reads from re-enabling suspended services. Both the existing migration command/admin sign-in and first client service read can run it idempotently. It does not rewrite `clients.json`. Self-signup runs the legacy backfill before adding a new record.

Free signup uses `/api/client/signup`. A rate-limited email challenge expires after ten minutes. After confirming the code, the server creates a new client with `accessStatus = basic`, `verified = false`, a password hash and no sessions or services. The existing text column supports this state without a schema change. Only a separate password sign-in opens the dashboard. A matching email on file routes the user to sign-in or staff-issued activation without replacing the record.

Staff verify identity on the existing client record at `/admin/clients`. Verification changes basic access to active. Staff then assign the relevant services. Suspending or revoking access blocks sign-in, and removing staff verification cannot restore basic access. A token for a staff-prepared record is single-use and is invalidated if the recorded email changes.

| Collection | Responsibility |
| --- | --- |
| `client-services.json` | Service entitlement and access history |
| `savings-config.json` | Versioned approved contribution plans and separately published product-linked food offers |
| `savings-accounts.json` | Enrollment/account state, representative, client consent, frozen plan/package agreement, actual fulfillment history |
| `finance-payments.json` | Durable server-priced savings payment intents and verified provider state |
| `finance-ledger.json` | Append-only Finance contributions and linked compensating reversals/refunds; the sole savings balance/allocation source |
| Existing `finance.json` | Savings withdrawal requests alongside existing review/approval operations |

There is no stored editable savings balance and no parallel provider adapter. Partner registration/refund truth remains in `partner-programme.json`; its existing derived Finance entries are unchanged. The legacy Agro recorded balance remains an explicitly manual administrative value and is never treated as savings funds.

New explicit permissions are `clients.services.read/manage`, `savings.read`, `savings.plans.manage`, `savings.offers.manage/publish`, `savings.enrollments.manage/review`, `savings.accounts.activate`, `savings.fulfillment.manage`, and `savings.withdrawals.review`. Super Admin receives them; existing client editors do not gain them automatically. `field_representative` includes scoped client, service and savings read access, enrollment management and `savings.cash.claim` for pending claims. It confers no assignment, approval, activation, configuration or financial execution authority. The cashier role includes `savings.cash.receive`. Only Finance personnel can hold `savings.cash.reconcile`. Cash permissions imply `savings.cash.read` and an explicit denial of cash read blocks cash actions. Staff identity and client scope are checked independently of role. Assign grants and scopes deliberately in the staff workspace. Finance's existing read/reconcile/withdrawal approval/execution permissions remain separate.

`/api/admin/clients/[id]/services` extends client administration. `/api/admin/savings` uses central admin authorization, transaction-time identity revalidation, scopes and audit context. `/api/client/services` returns only the authenticated client's assignment summaries; `/api/client/services/[service]` resolves client identity from the session and verifies account ownership/service on every action. Request-supplied client IDs, balance, targets, fulfillment states and payment-success flags have no authority. All multi-record mutations share the existing serialized transaction and redo journal.


## Dual-channel savings collection: required design and current gap

FlexiSave and Food Package Savings must support two contribution channels while maintaining one authoritative balance per savings account:

- **Digital bank transfer:** create a server-priced contribution intent, associate it with the savings account and a unique reference, and credit the ledger only after authoritative provider verification. A browser redirect, customer-supplied receipt, or unverified webhook payload is never sufficient. Provider event replay must be idempotent; exceptions, duplicate provider transaction IDs, reversals and refunds remain visible to Finance.
- **Physical cash:** field representatives submit pending claims by entering the customer user ID and claimed amount. The server derives claimant identity and submission time and enforces the representative's client scope. A claim is not a receipt, does not mean De Jadon has received the cash and does not credit savings. At the office, the cashier sees the customer name, user ID, active savings account and claim, physically counts the handover, records the actual amount received and validates/rejects/short-receives the claim. Only successful cashier validation posts the actual received amount to the shared savings ledger and updates the customer balance.
- **Shared ledger:** both verified digital contributions and cashier-validated cash contributions append source-labelled entries to `finance-ledger.json` in the current implementation; neither channel writes an editable balance. Each entry retains its source channel and unique idempotency/reference key. Reversals and corrections are compensating entries, never silent edits or deletions. Cash records remain distinguishable from Paystack receipts in statements and Finance reports.
- **Cash accountability:** test workflow permissions are `savings.cash.claim`, `savings.cash.receive` and `savings.cash.reconcile`. Enforce separation by staff identity: a claimant cannot validate their own claim, a cashier cannot validate a claim they submitted, and a person cannot reconcile a batch containing claims they submitted or validated. Super Admin does not bypass these restrictions. Track pending claimed amounts per representative as unvalidated exposure, not verified custody. Finance reconciles cashier-validated office cash against subsequent deposits.
- **Customer visibility:** show contribution date, amount, channel, receipt/reference and resulting ledger-derived balance. Do not expose internal staff notes or privileged audit metadata.

**Implementation status:** the current `SavingsPayment` and `FinanceLedgerEntry` types are Paystack-test-specific, and the current contribution path is provider-verified. There is no staff cash-collection record/action or cash reconciliation workflow yet. The above is a required extension, not a description of functionality already shipped. Live digital collection and all cash collection must remain disabled until the corresponding controls, approved custody/handling procedures and business terms are implemented and authorized.
## Approved target architecture: PostgreSQL and OCI

The current sections above describe the implementation that exists in this branch: JSON collections, a process-local transaction queue and a redo journal. They are not a description of the approved production target. ADR [0007](../decisions/0007-postgresql-and-oci-deployment.md) approves a pre-production move to PostgreSQL and OCI Frankfurt (`eu-frankfurt-1`). Until that migration is implemented and released, the JSON single-process restrictions remain active.

### Identity boundaries

The target database must retain three distinct identity domains:

| Domain | Identity and session ownership | Entry point |
| --- | --- | --- |
| Client | Client profile, credentials, activation tokens and client sessions | Existing client login/dashboard |
| Partner | Partner profile, credentials, verification challenges and partner sessions | Partnership Program login |
| Staff | Named staff, credentials, invitations, roles, grants/denials, scopes and staff sessions | `/admin` |

Shared authentication utilities are acceptable; shared account records or interchangeable sessions are not. A client session must not authenticate a partner or staff request. A partner session must not authenticate a client or staff request. Staff accounts are provisioned by authorized administrators and have no public self-registration.

Staff administration remains exclusively under `/admin`. There must be no staff/admin link in the public header, footer, public login choices, client portal or partner portal. The staff route is still internet-reachable: every page, API and mutation must enforce server-side authentication, current account status, permissions, resource scope, session validity and audit requirements. Absence of a public link is not an authorization mechanism.

The current invitation activation route is `/admin-activate`. During the route migration, make the canonical staff activation path part of the `/admin` route family (for example `/admin/activate`); retain the old path only as a temporary compatibility redirect if required. This is a target change, not a claim that the route has already moved.

### Relational domain boundaries

The PostgreSQL schema must model domain ownership and transaction invariants rather than mirror every JSON file as one opaque row. At minimum, the implementation schema must cover:

- client identities, credentials, activation records, sessions, service assignments and service history;
- partner identities, credentials, email challenges, sessions, tiers/versions, entitlements, promo reservations, registration/upgrade payment records and refunds;
- staff identities, invitations, sessions, role assignments, grants, denials, client/partner scopes, second-approval settings and bootstrap state;
- marketplace products, product versions/history, publication state and media metadata;
- managed content, news, newsletter consent/subscribers, assets and partner resources;
- support tickets, messages, assignments, status history and internal notes;
- Agro-Real Estate client records, property/investment/process records, documents and client notes;
- savings plans, food offers, enrollment/consent snapshots, savings accounts, provider payment intents, one shared append-only contribution ledger, cash collection receipts, cash reconciliation/deposit records, withdrawal requests and fulfillment history;
- financial operations, approvals, provider refund/transfer observations, audit events and migration metadata.

Use foreign keys and unique constraints for ownership and identity, and indexes for normalized email, session hashes, provider references, account ownership, status/time queries, audit filters and reconciliation queues. Use JSONB only for bounded provider snapshots, frozen terms and flexible metadata; it must not replace relational identity, money or ownership fields.

### Financial transaction boundaries

Provider calls remain outside open SQL transactions. Persist an intent or execution claim, call the provider, independently verify the result, then commit the verified state and ledger/audit effects in a database transaction. Reconcile ambiguous outcomes before retrying.

A verified digital savings receipt and a confirmed staff cash collection both post to the same savings ledger, but their source records remain distinguishable. Unique provider references/transaction IDs and cash receipt/idempotency keys prevent duplicate credits. Confirmed ledger entries are not edited or deleted; reversals use linked compensating entries. Cash reconciliation must separately account for cash physically held and later deposits. A staff-recorded cash receipt is not proof of bank settlement.

Money remains integer kobo with an explicit currency code. Database constraints and transaction locking must protect target caps, one-open-account rules, payment replay, cash receipt uniqueness, withdrawal reservations and approval separation. The existing Partnership Program financial records remain a separate domain from savings ledger accounting.

### Runtime and storage boundaries

PostgreSQL becomes authoritative for transactional data. Binary media and private documents move to private object storage after the exact OCI regional service is verified. Store object keys and metadata in PostgreSQL; do not expose private document buckets through public static URLs. The runtime must use a least-privilege application database role, separate migration/operations roles, TLS and private network access.

The first deployment remains a modular monolith. Before adding replicas, replace process-local rate limiting, job claims, scheduled reconciliation coordination, caches or other in-memory state with shared/atomic mechanisms. PostgreSQL alone does not make those components replica-safe.

The exact schema, region/service gates, backup and restore requirements, migration phases and data-protection review are specified in [ADR 0007](../decisions/0007-postgresql-and-oci-deployment.md).
