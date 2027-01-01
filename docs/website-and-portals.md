# De Jadon Group

> This branch adds a PostgreSQL test workflow for cashier handovers and bank transfers. See [setup and release limits](admin/postgres-setup.md). No live savings or withdrawal service has been enabled.

De Jadon Group is a Nigerian investment and wealth-creation company focused on practical opportunities for individuals, families, businesses and organizations to build and preserve wealth.

The current website presents the group's active public business areas:

- **Agriculture**: crop farming, livestock and agricultural products.
- **Agro-Real Estate**: agricultural land sales, agricultural consultancy/advice and farm development.
- **Partnership Program**: a referral-based program where partners can introduce prospective customers and earn a 10% commission when a referred prospect becomes a paying client.

## Agriculture

Current agricultural operations presented on the site include:

- Palm
- Pepper
- Cassava
- Poultry
- Fishery
- Black Soldier Fly (BSF / maggot)

Current products supplied for publication:

- Fish Heads
- Cutlets
- Fish Tail

## Agro-Real Estate

De Jadon Group defines Agro-Real Estate as the combination of agriculture and real estate, where land is acquired, developed, managed or sold specifically for agricultural purposes and related investments.

Current services:

1. Agricultural Land Sales
2. Agricultural Consultancy / Advice
3. Farm Development

The supplied customer process covers inspection, subscription, payment, allocation and transfer documentation.

## Partnership Program

The current confirmed referral rule is:

> Partners receive a 10% commission when a referred prospect becomes a paying client.

Partner tiers, fees, benefits and promo codes are configured by the Super Admin at `/admin/partners` (tiers may also be managed by authorized Partnership Program staff). No example tier prices or benefits are seeded into the live programme.

Partner marketing resources are published by authorized content staff in Admin → Media & Content. A resource can be limited to named current tiers; leaving the tier list empty makes it available to every registered partner tier. Private uploads are served only after the partner session and current membership are checked. See the [partner-resource decision](decisions/0003-partner-resource-access.md) for the compatibility and privacy rules.

## Contact

**Office:** Shop C15 Ebube Dike Shopping Mall, Umuodu Road, Good Will Junction, Nodu, Okpuno, Awka, Anambra State.

**Phone:** 08070458759

**Email:** dejadongroup@gmail.com

**Working hours:** 8:30am – 5:00pm

## Website Content

The website content is based on the information supplied by De Jadon Group during the content collection process. Items that have not been formally supplied, including additional product catalogue details, product photography, business-section videos, social links and expanded Partnership Program terms, are intentionally not fabricated.

## Project

This repository contains the De Jadon Group public website and its supporting content structure.

Built for De Jadon Group.

## Marketplace administration

The marketplace is managed at `/admin/products`. Administrators can upload JPG, PNG or WebP photos (up to 5 MB), enter NGN prices and pack sizes, describe products, set availability, and save drafts or publish listings. Published changes are read by the public catalogue without rebuilding the website. Drafts are hidden from product listings and direct product URLs.

To enable administrator sign-in, copy `.env.example` to `.env.local`, set `ADMIN_EMAIL` and a strong, unique `ADMIN_PASSWORD` of at least 12 characters, then restart the application. These credentials are separate from client accounts and partner preview accounts. Never commit `.env.local` or real credentials.

The application stores products and uploaded photos on the server in `.data/` by default. In production, set `DEJADON_DATA_DIR` to an absolute directory on a persistent disk and run one application instance. Back up that directory together; it contains `products.json` and `uploads/`. Deployments on ephemeral or read-only filesystems require a persistent database/object-storage adapter before using product administration. Existing catalogue items start without invented prices or product photos.

Admin APIs require persisted, revocable HTTP-only sessions, explicit permissions and resource scopes. See [administrative architecture](admin/architecture.md) and the [deployment runbook](admin/operations.md) for current staff provisioning and department boundaries.

## Free client signup

1. Choose **Client → Sign up** at `/login?role=client&mode=signup`. Enter a name, email address and phone number. Choose and confirm a password of 10–128 characters.
2. Request the six-digit email code. Enter it within ten minutes, then select **Verify email**.
3. Sign in with the confirmed email and password. The code creates no session. The free dashboard includes a client ID, profile and support. No payment or activation token is required for a new account.
4. For service access, staff search for that ID in **Clients**, check the client’s identity, save verification and assign the appropriate services. The client keeps the same account and password.

## Staff-prepared client records

If an email is already on file, signup preserves that record. Registered clients sign in. Clients with an existing record awaiting activation use the one-time token from staff.

When staff first save a new client, the server assigns a unique Client ID in the original dashboard format `DJ-C-` followed by 12 uppercase hexadecimal characters. The client dashboard and profile display it. Staff can search by ID in **Clients** and enter it in **Cash collections**. Each client keeps one ID across services and activation. Existing IDs remain valid. The activation token and each savings account reference are separate.

1. Open `/admin/clients`, add the client's verified name and information, and save the record. Email is optional at this stage; if entered, activation must use that same address.
2. Mark the information as verified and save. Enter the property name/location/reference, investment plan and progress, process steps, an **Actual Date with your own label** as available. Blank dates and balances display as unavailable rather than invented values. Manual balances are recorded through Finance approvals with reasons/references; client editors cannot arbitrarily alter them or mark withdrawals paid.
3. Issue an activation token. Copy it immediately and provide it directly to the verified client; the raw token is shown only once. Tokens expire after seven days, can be revoked, and are invalidated by issuing a replacement. Client invite/referral links are not used.
4. The client chooses **Client → Activate account** at `/login`, enters the token, an email address (including Gmail), and a password of 10–128 characters. Successful activation consumes the token. Future sign-ins use email and password.

`/dashboard/client` shows only the signed-in client's property and map location, investment plan/progress, processes, Actual Date and label, balance, and withdrawal requests filtered by Pending, Processing or Successful. `/dashboard/client/profile` lets clients update their phone, email, and password; changing email or password requires the current password. Verified names and property/financial records are maintained by the administrator. Withdrawal records track requests; the dashboard does not send payments or calculate balances automatically. Admin updates appear on the client's next page load.

Production uses PostgreSQL for client accounts and records. File-based development stores them in `clients.json` under `DEJADON_DATA_DIR`. Passwords use salted scrypt hashes; activation tokens and opaque session tokens are stored as hashes. Sessions use HTTP-only, SameSite cookies, are secure in production, and expire after eight hours. Password changes revoke previous sessions; sign-out revokes the current session. Removing verification revokes pending tokens and signs out that client. Authentication/profile writes verify their origin and limit attempts; deployments should also apply rate limits at their trusted reverse proxy. File-based deployments require a single instance and persistent storage.

Earlier browser-local client preview accounts cannot access these records and must be activated using an administrator-issued token. Partner accounts use the separate verified registration flow below. Run `npm run build` followed by `npm run test:clients` to check the account workflow with isolated temporary records.

## Partnership Program registration and administration

Partner accounts now live on the server. Earlier browser preview accounts do not grant membership and must register and verify their email. Client and partner sessions remain independent so users can switch portals without signing out of the other account.

Registration has two stages:

1. Enter full name, email and password. Resend sends a six-digit email OTP, valid for ten minutes and limited to five attempts. Resends have a 60-second cooldown and replace the previous code. Unverified accounts cannot submit personal details, open checkout or access benefits.
2. After verification, supply phone, account number, location, DOB, occupation and origin/nationality. Choose an available tier, optionally apply a promo code, review the server-calculated total and complete Paystack checkout. A partial account can sign in later to continue registration.

The dashboard shows the current tier, protected member benefit content, registration/payment/refund status and higher-tier previews. Upgrades charge **the difference between the currently published prices** of the current and selected higher tier, floored at zero. Existing benefits remain until payment confirmation. A zero-fee registration or zero-difference upgrade needs no external charge; all verification and personal-detail requirements still apply. Referral links/QR codes, profile photos and usernames, network introductions, product links, marketing resources and the existing finance sections remain. Commission balances and payouts are not invented or calculated from registration payments.

The Super Admin can create/edit tiers, order them, set NGN fees, publish/hide registration options and configure public benefit summaries plus protected member content. Hiding a tier stops new checkouts but preserves existing members. Purchased benefits are frozen at checkout; later tier edits apply to future purchases. Legacy entitlements are frozen at migration using the configuration then available. Higher tier order determines upgrade eligibility. Tier prices and benefits require no code changes. Configure prices and partial discounts to keep positive charges at or above [Paystack's NGN transaction minimum](https://paystack.com/docs/api/#supported-currency); a zero-fee transaction needs no gateway charge.

Promo modification is restricted to the Super Admin. Authorized Partnership Program staff can manage tiers and assigned members; promo reads require a separate explicit permission. Codes support percentage or fixed NGN discounts, eligible tiers, activation, validity dates, total/per-partner usage limits and an optional verified-email allowlist. Promos apply to initial registration only. Usage reservations and tier grants share one atomic server transaction so concurrent checkouts cannot reserve the last use twice. Checkout amounts and terms are saved for up to 30 minutes (or the promo's earlier expiry); changing or disabling a promo affects new quotes. Confirmed uses cannot be reset by renaming a code. Cancelled, underpaid, mismatched or late successful checkouts do not grant membership and queue a full refund.

When a promo covers the full registration fee, checkout instead requires explicit acknowledgement and payment of **₦100 as a refundable eligibility fee**. On server-confirmed success, the backend records the refund job and immediately requests the full ₦100 refund. Membership remains valid after this expected refund. Paystack/banks determine actual credit timing, which is displayed separately; the site does not claim an instant bank credit. Refund events and reconciliation update Pending/Processing/Processed/Failed/Needs Attention statuses. An ambiguous network response is reconciled against existing Paystack refunds before retrying, preventing duplicate refund requests. The Super Admin can reconcile/retry a failed or ambiguous refund; refunds requiring bank details must be completed in Paystack and checked again here.

### Administrative access

Named staff accounts, department permissions, assigned client/partner scopes and revocable sessions are now supported. Environment credentials bootstrap accounts once. See the [administrative runbook](admin/operations.md); changing bootstrap environment values no longer resets persisted staff credentials. Finance review and execution permissions are separate.

### Connect Resend and Paystack

Set the server-only values in `.env.local` using [.env.example](../.env.example): `RESEND_API_KEY`, `RESEND_FROM` (a verified Resend sender), `PAYSTACK_SECRET_KEY`, `APP_BASE_URL` (the site's HTTPS origin), and a random `PARTNER_RECONCILE_SECRET` of at least 32 characters. No service secrets are sent to browsers. Restart the application after configuring them. Missing email/payment credentials fail closed; the application does not simulate delivery or successful payments.

In Paystack, configure the webhook URL as `https://YOUR-DOMAIN/api/paystack/webhook`. Payment callbacks use `/partner-programme/payment`. The backend validates the raw-body HMAC signature, then independently verifies successful transactions, reference, NGN amount, payer email, payment environment and saved checkout eligibility. Callback parameters and client-supplied amounts/statuses cannot activate a tier. Duplicate webhook/callback deliveries are idempotent.

Configure a scheduler to POST to `/api/internal/partner-payments/reconcile` every minute, with `Authorization: Bearer YOUR_PARTNER_RECONCILE_SECRET`. This recovers pending payments and queued refunds after interruptions. Uncertain refund submissions are reconciled and escalated for Super Admin review rather than blindly submitted again. Configure trusted reverse-proxy rate limits as well as the application's authentication/OTP limits.

Use separate persistent data directories for Paystack test and live environments. Payments are labelled with their environment, and test payments do not grant entitlements when live keys are active. `partner-programme.json` stores accounts, salted scrypt password hashes, hashed sessions and OTPs, tier/promo configuration, reservations, payment/refund records and a bounded audit log. Back up this sensitive file with restricted access. This JSON adapter, like the marketplace, requires one application instance and a persistent writable disk; use a transactional database adapter before scaling to multiple instances.

After a production build, `npm run test:partners` runs domain and HTTP integration checks. The HTTP harness preloads test-only provider interception into its child process and uses isolated temporary storage; production application code contains no payment or email bypass. Tests never send real email, charge a customer or request a live refund. Provider references: [Paystack verification](https://paystack.com/docs/payments/verify-payments/), [Paystack webhooks](https://paystack.com/docs/payments/webhooks/), [Paystack refunds](https://paystack.com/docs/payments/refunds/), [Resend email API](https://resend.com/docs/api-reference/emails/send-email).

## Blog, news, and newsletter

Use `/admin/news` to add a public blog or news URL. The server imports the source’s title, original preview image, and opening paragraph (or its description when article text is unavailable). There is no image upload or manual image-editing step. Imports by publishers publish immediately; editors import drafts for review, and and up to four can appear in the homepage carousel. Hide, refresh, remove, or reorder articles in the same workspace. Sites that block automated access, require sign-in, or render their article only in JavaScript may not provide a usable preview.

The preview reader permits only public HTTP(S) pages, validates DNS results and each redirect, pins connections to the validated public address, and limits download sizes and timeouts. Source HTML is converted to plain text; scripts and markup are not rendered in cards.

Newsletter signups are stored with consent timestamps and deduplicated by email address. `/admin/newsletter` provides a private subscriber list, removal controls, and CSV export for use with your email campaign service. The site captures subscriptions; sending newsletters requires your email service and is not performed by the signup form. No outbound email is sent automatically.

`news.json` and `newsletter.json` use the same persistent `DEJADON_DATA_DIR` as the marketplace. Include them in backups. Contact details are shown in the homepage contact section and on `/contact`; the footer uses separate branding, navigation, and copyright rows.

## Shared client services: FlexiSave and Food Package Savings

Clients use their existing account at `/dashboard/client` to access assigned services. Overview summarizes available access, enrollment/account status, current plan, confirmed contributions, due/overdue schedule, pending confirmation and client actions. Existing Agro property/location, investment, processes, labeled actual date, recorded balance and withdrawal history remain visible when assigned, including their existing overview anchors. Profile and sign-out use the same account.

Private service pages are `/dashboard/client/agro-real-estate`, `/dashboard/client/flexisave` and `/dashboard/client/food-package-savings`. Staff assign access under Clients → Assigned services. Refreshing the dashboard exposes the new section without another token, password reset or account. Suspended/deactivated services have no private route/API access. Assignment alone does not activate a financial plan.

FlexiSave supports client or representative-started enrollment, actual agreement and approval states, frozen terms, an activation-anchored schedule, confirmed history, balances, progress and configured withdrawal eligibility. Food Package Savings supports staff-configured offers and the [2027 brochure packages](admin/financial-workflows.md#2027-marketplace-food-packages).

In Marketplace → Food packages, choose a package, start month and daily or monthly rate. The selection survives client sign-in or activation. Review the contents, contribution options, dates and fulfillment terms before confirming. Confirmation adds Food Package Savings to the existing client account if needed. The dashboard shows the pending request immediately and supports only one open food plan.

The review and dashboard show percentage progress and daily and monthly amounts. The full target and remaining balance stay in the staff workspace. After confirmation the selected amount is the next installment and the other amount is an estimate for budgeting. Contributions adjust automatically based on confirmed payments and the time left through 30 November 2027. After staff approval and activation, clients can contribute and track payment history and fulfillment updates. Later listing changes leave agreed packages intact.

The administration screen `/admin/savings` shares existing staff authentication, permissions and scopes. It manages configurations, representative enrollment, review/approval/activation, actual fulfillment updates and withdrawal review. Finance displays saved savings payments and append-only contribution/reversal entries alongside existing partner financial records. No example product/price/financial entitlement is presented as live.

Live savings collections and withdrawal execution are disabled. Only explicitly configured Paystack test payments can produce test records, clearly labelled in the interface. Normal users can review available approved options and submit enrollment requests while collection is unavailable. The [operations runbook](admin/operations.md) and [financial controls](admin/financial-workflows.md) document setup, migration, authoritative money handling and remaining business approvals. Run `npm run test:savings` after a production build for the domain and isolated HTTP/payment fixtures.


## FlexiSave and Food Package Savings: contribution channels

Customers are intended to contribute to an approved savings account through either of two channels:

1. **Bank transfer:** the customer initiates a digital contribution. The system verifies the transfer through the configured payment provider and credits the savings account immediately after authoritative confirmation.
2. **Cash:** the customer pays a De Jadon Group representative in person. An authorized staff member records and confirms the amount collected; the system then credits the same savings account and shows the contribution in the customer's history.

Both channels use one savings balance and one transaction history. Customers should be able to monitor their current confirmed balance, contributions by date and channel, progress against the approved target, and the applicable daily/weekly/monthly schedule. Cash entries must identify the collection receipt/reference; digital entries must identify the provider transaction/reference.

**Current status:** the repository currently supports only isolated Paystack test contributions. Staff-entered cash contributions and cash reconciliation are not implemented, and live savings collection remains disabled. Do not advertise either channel as live until the corresponding production workflows, staff permissions, ledger controls, custody/handling procedures and approved customer terms are in place. Withdrawal approval remains distinct from actual transfer execution.
## Staff access boundary and infrastructure direction

Staff use the dedicated administrative entry point at `/admin`. Staff accounts are provisioned by authorized administrators; there is no public staff self-registration. The public website, footer, customer login and partner login must not link to staff administration. Staff authorization remains enforced on every server-side route and API, regardless of whether a link is visible. The current invitation activation path is `/admin-activate`; the approved route direction is to keep staff activation within the `/admin` route family, with a temporary compatibility redirect if needed.

The current application still uses JSON files and therefore requires one application process and persistent writable storage. This is the implementation state, not the approved target. The approved pre-production direction is PostgreSQL on OCI in Frankfurt (`eu-frankfurt-1`), with object storage for uploaded media/private documents after regional service verification. Do not describe the database or OCI deployment as live until application repositories, migrations, deployment, backup/restore and database-backed tests have been completed.

See [ADR 0007](decisions/0007-postgresql-and-oci-deployment.md) for the target schema boundaries, account separation, financial invariants, migration gates and Nigeria cross-border data-protection review.
