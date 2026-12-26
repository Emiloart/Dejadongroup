# Financial controls and purchased entitlements

## Authority and amounts

`partner-programme.json` remains the source of payment/refund truth. Paystack verification checks reference, integer NGN amount, provider environment, payer email, saved checkout terms and account eligibility. A callback query, browser flag, product administrator or client administrator cannot mark a payment paid. The finance view/exports are derived from those records; no parallel editable paid-state ledger exists.

Financial calculations use integer kobo, including percentage discounts calculated with integer basis-point arithmetic. Existing manually entered client/product NGN decimal display fields are retained for compatibility; adjustment calculations convert validated decimal text to integer kobo before comparison. The application does not automatically accrue investment returns or derive referral commissions from registration payments.

Confirmed payments expose stable financial line-item IDs for registration/upgrade proceeds and, separately, refundable verification fees. Linked refunds have their own stable line-item ID and provider-controlled status. These are distinct ledger allocations under one Paystack charge, not fabricated additional provider charges. Mismatched/rejected receipts remain unallocated rather than being attributed to purchased benefits. CSV reports retain registration and refundable-fee amounts separately.

## Partner rules

Registration requires verified email, all required personal details and confirmed payment/free checkout. Promos apply only to initial registration and validate tier, status, dates, discount, email eligibility and usage/reservations. Only Super Admin changes promo configuration; Partner Programme admins cannot obtain that write permission through additional grants.

A full registration-fee discount requires explicit acknowledgment of the refundable ₦100 fee. Confirmation persists the refund job and immediately requests its refund, as already established by the owner. Bank settlement timing remains Paystack/bank-controlled. Refund settlement does not remove membership from an otherwise valid verification-fee registration.

Upgrades cost the nonnegative difference between the **currently published** current-tier and selected higher-tier prices, as established by the owner. Historical purchase prices never change. Higher tier rank and an available target tier are required; benefits change only after eligible backend confirmation. Free registrations/zero-difference upgrades still require verification and personal details.

Each checkout freezes the target tier’s fee, description and full benefit content. Existing purchased benefits remain frozen when a tier is edited or hidden. A deliberate subsequent upgrade purchases the new target snapshot. Legacy paid purchases without snapshots are frozen at migration using the tier configuration available at cutover. Earlier overwritten benefit versions cannot be reconstructed; the snapshot records its legacy origin. Private snapshots are stripped from public/unpaid checkout and payment-history responses. Active members receive only their entitled current snapshot.

## Review, approval and execution

Financial permissions are separate: transaction read/reconcile, refund review/execute, withdrawal review/approve/execute, manual balance maintenance and reports. Finance reviewers have no execution permission by default. Super Admin grants sensitive execution only to Finance personnel.

The default configurable policy requires a different authorized administrator to approve every manual balance adjustment, withdrawal review and exceptional refund retry. No monetary thresholds are invented. Super Admin can change this policy only with recent password confirmation, an explicit confirmation and a recorded reason. Automatic ₦100 refunds follow the established system rule rather than waiting for an administrator.

Operations have immutable kind, recipient/client, amount and reference snapshots. Review states are `review → approved/rejected`; approved manual adjustments become `executed` after atomic persistence. Duplicate execution returns the existing result. A stale balance or changed refund terms cannot execute against the prior approval. Rejected requests are retained. A changed reviewed withdrawal must be a new request. Initiation, review, approval, claim and outcome events identify their actors and supporting reasons.

Manual balances are administrative records. Use Finance → Request a financial operation → Manual balance adjustment, enter the absolute new balance, supporting reference and reason, then obtain approval and execute. The old and new kobo values are retained. A successful save never means that a bank transfer occurred. Ordinary client editors cannot change balances through the legacy client form or direct API.

Withdrawal requests retain the established public `pending`, `processing`, `successful` statuses. New administrative requests start Pending. Client admins submit the exact request to Finance; Finance independently approves/rejects its internal review. **Approval does not mark it Processing or Successful.** No transfer provider, beneficiary verification or settlement integration exists, so payout execution returns 409 and remains unavailable. Historical statuses are preserved and identified as legacy administrative records, not newly provider-verified settlements. A future payout integration must bind approvals to verified recipients, persist idempotent transfer intents and reconcile authoritative settlement before changing public status.

## Refund safety

Refund amounts originate from the saved eligible payment (verification fee or rejected-payment receipt); administrators cannot enter arbitrary refund amounts. Retry eligibility checks the original received amount. The provider preflight also checks existing nonfailed refunds before another submission. Only failed/uncertain/attention cases enter exceptional review. Financial reviewers can approve but need a separate execution grant to submit.

Approved refund execution first persists an execution claim, then calls the existing provider reconciliation/retry workflow outside the enclosing transaction, then records the outcome. The provider refund job also retains its own lease/ID/state. A network interruption or lost response remains uncertain and is reconciled against Paystack before another submission. A duplicate request cannot create an additional local approval or blindly duplicate a refund. An abandoned execution claim can be retried after two minutes; provider reconciliation still precedes submission.

A refund operation’s `executed` means the approved retry was checked/submitted, **not settled**. `pending`, `processing`, `processed`, `failed`, `needs-attention` and `uncertain` remain provider-facing states. Failed/uncertain results do not claim successful execution. Paystack bank-detail intervention must happen in Paystack and be reconciled here. There is no invented manual “mark refunded” control.

Configure Paystack webhooks and the reconciliation scheduler in [operations](operations.md). Use separate persistent directories for test and live keys. Never infer live entitlements from test-mode confirmations.

## Client savings: enrollment, agreements and contribution authority

`/admin/savings` manages explicit configurations; no plans, prices, contents, return rates, penalties, maturity dates or offers are seeded. Plans require staff-entered contribution/frequency/interval, grace period, actual terms, client agreement text, phone requirement and explicit withdrawal rules (availability, holding period, retained minimum and target requirement). Staff can draft/publish/withdraw plans. Food offers require an available published food-package marketplace product, actual contents, approved target, published food contribution plans and fulfillment terms. Publishing/withdrawing an already published offer requires the separate offer-publishing permission.

Clients review the current option fingerprint and accept the displayed agreement. Field representatives instead start an enrollment recorded against their own staff ID, leaving consent pending. The client signs in with the existing account to consent. Lifecycle: `started → information_pending → submitted → reviewed → approved`, followed by separate account activation. Direct client requests begin Submitted. Review/approval cannot bypass consent; activation requires a verified active client who has activated their identity, current service access and configured required information. Rejected enrollments remain historical. Accounts can be suspended/resumed by authorized staff.

The selected plan, package name/photo/description/contents/target, fulfillment terms and configured fulfillment stages are frozen at selection. Editing catalogue or configuration changes future options only; stale selection fingerprints fail. Existing agreements cannot be silently amended. Only one open enrollment/account per client per savings service is supported. Multiple concurrent food plans remain disabled until the business confirms the rule; every contribution is allocated to exactly one account.

Contributions use integer kobo. A durable server-priced payment intent is stored before Paystack initialization. The configured installment is capped at the remaining target and must meet Paystack's NGN minimum; the browser cannot supply the amount or target. One pending/exception payment per account prevents competing checkouts. The existing Paystack adapter verifies reference, NGN amount, payer email, test environment and provider transaction ID. A successful redirect/webhook body is insufficient. Cross-reference transaction-ID reuse, over-target receipts and receipts for ineligible accounts become unallocated exceptions requiring Finance review. Unknown verification responses never credit savings.

`finance-ledger.json` records one receipt/allocation per verified reference. Replayed callbacks/reconciliation cannot post it twice. Confirmed balances and progress derive from those entries, never pending transactions or the manual Agro balance. Provider-verified reversals append a linked debit and retain the original receipt. Payment states include Pending, Failed, Cancelled (provider abandoned), Confirmed, Reversed and Exception. An old Success response cannot resurrect reversed funds. No staff action can manually mark a contribution confirmed or edit its ledger balance. Verified provider refund observations retain pending/processing/processed/failed states. Only processed refunds append debits; refund IDs are idempotent, amounts/currency/source transaction are checked, and a subsequent full reversal debits only the amount not already refunded. Original receipts and refund records remain. Savings refund initiation, disputes and arbitrary ledger adjustments remain unavailable and require an approved workflow before live collection.

Schedules begin on actual account activation (UTC date), with the first installment due then. Calendar monthly schedules clamp to the last day of shorter months and preserve the original anchor day thereafter. Confirmed net contributions cover installments in order; overdue counts apply only the agreed grace period, with no invented late fee. Missing/nonpositive targets have no percentage. Reaching a food target leaves fulfillment unrecorded until staff records actual configured stages, in order, under a separate permission. No automatic delivery claim is made.

Savings withdrawals are review requests against configured eligibility and available confirmed balance after the retained minimum and existing reservations. They enter the existing Finance collection as `requested`; a savings reviewer submits the exact request into `review`, then an independent Finance approver approves/rejects under the current approval policy. Eligibility is rechecked during review/approval. Staff can decline new requests; clients can cancel their own unexecuted requests. Outstanding reservations block package fulfillment until resolved. **Execution always returns 409**: no savings transfer/beneficiary/settlement route is approved. No request/approval creates a debit or claims payment.

## Required dual-channel savings contributions

The business requirement is for customers to make daily or otherwise configured contributions through either bank transfer or physical cash. Both channels must update the same savings account and append to the same authoritative savings ledger; there must never be separate editable cash and digital balances.

### Digital bank-transfer contributions

The customer initiates a contribution for an active savings account. The server calculates and persists the amount and unique reference before initiating the configured payment-provider flow. The provider must support and confirm the selected bank-transfer method for the production account. A contribution is credited only after server-side verification establishes the exact reference, NGN amount, currency, provider environment, payer/account association and unique provider transaction identity. Webhook events and scheduled reconciliation are complementary delivery paths; both must be idempotent. The customer balance updates immediately after the verified credit is committed, not when the transfer is merely initiated or reported by the customer.

Do not assume that a Paystack checkout URL automatically provides a dedicated virtual account or a particular transfer experience. Confirm the enabled Paystack payment channels and the actual provider response before documenting the customer instructions. Provider exceptions, duplicate transaction IDs, over-target receipts, reversals and refunds remain subject to Finance review and reconciliation.

### Physical cash contributions

Cash is collected in person by De Jadon Group. An authorized staff member must locate the existing client and the specific active savings account, enter the amount actually received, and confirm the collection. On successful commit, the system appends a cash-channel credit to the same savings ledger and updates the customer's displayed balance/history. A cash entry must not be created from a customer self-report or by an unauthenticated user.

Every cash entry must retain at least: unique collection/receipt reference, client and savings-account IDs, amount in integer kobo, collection date/time, recording staff identity, confirmation state and audit event. Include a reason and supporting reference/evidence where the approved operating procedure requires them. Customer statements identify the channel as Cash; internal staff notes and sensitive evidence remain access-controlled.

Confirmed cash entries must not be silently edited or deleted. Corrections, duplicate-entry resolution and refunds use linked compensating ledger entries with a reason and authorized actor. Provide Finance with a cash collection register and reconciliation process to compare system-recorded collections with physical cash held and subsequent bank deposits. A staff-recorded collection proves the application's receipt record; it does not by itself prove that cash was deposited into a bank account.

### Unified balance and daily schedule

The savings balance, target progress, remaining amount and contribution schedule are derived from confirmed net ledger entries across both channels. Pending digital intents and unconfirmed cash records do not count. Each contribution is allocated to exactly one savings account. Statements preserve channel, reference, timestamp and ledger status. Daily frequency is supported only when the approved plan is configured with a daily interval; the application must not invent an amount, collection time, grace period, penalty, return or maturity term.

### Current implementation gap

The current release implements a Paystack-test-only contribution path and provider-backed ledger credits/reversals/refund observations. It does **not** implement manual cash collection entry, cash-specific ledger provenance, cash collection permissions, customer cash receipts or physical-cash reconciliation. These are required product changes and must not be represented as already available. The existing savings ledger/type currently marks provider mode as test-specific and must be deliberately extended before any production channel is enabled. The live real-money boundary below continues to apply to both channels.

## Mandatory real-money boundary

Savings collection defaults to disabled and supports only `SAVINGS_PAYMENTS_MODE=test` together with an `sk_test_*` key. A live key or the value `live` never enables savings collection. Client and Finance views identify the records as test transactions. Existing partner payments continue using their established configuration independently; use separate test/live data directories.

Before any future live implementation, De Jadon Group must approve the custody/settlement arrangement and provider authorization, actual financial/consent terms, first-due-date convention and grace/withdrawal rules, food contents/targets and fulfillment process, representative responsibilities/required information, concurrent-package policy, bank-recipient verification, transfer settlement and failure/reversal/refund/dispute handling. Configure real published plans/offers only from approved business data. This release establishes no legal/compliance approval, bank account details, guaranteed return, refund right or delivery promise.
