"use client";

import { FormFeedback } from "@/components/form-feedback";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ProductMedia } from "@/components/product-media";
import { SavingsOptions } from "@/components/savings-options";
import { SavingsPlanTerms } from "@/components/savings-plan-terms";
import { foodCatalogue } from "@/lib/food-packages";
import { PackageContributions } from "@/components/package-contributions";
import { minimumCheckoutKobo, openSavingsAccount, savingsMoney, serviceLabels } from "@/lib/savings-types";
import type { ClientSavingsView } from "@/lib/savings-store";
const button = "min-h-11 rounded-card bg-ink px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
const panel = "mt-7 min-w-0 rounded-card border border-ink/10 bg-white p-5 sm:p-7";
const statusLabel = (value: string) => value.replaceAll("_", " ");

function DigitalContribution({ record, view, busy, perform }: {
  record: Pick<ClientSavingsView["accounts"][number], "account" | "schedule" | "payments" | "packageClosed" | "funded">;
  view: ClientSavingsView;
  busy: boolean;
  perform: (input: Record<string, unknown>) => Promise<boolean>;
}) {
  const { account, schedule, payments } = record;
  const amount = schedule.amountKobo;
  const pending = payments.find((p) => p.status === "pending" || p.status === "exception");
  const label = view.bankTransferAvailable ? "Pay by bank transfer" : "Continue to Paystack";
  return (
    <section id="contribute" className="mt-6 scroll-mt-20 space-y-3 rounded-card bg-stone-50 p-4 text-sm leading-6">
      <h3 className="text-xl">Make a contribution</h3>
      {pending ? (
        <>
          <p>We need to verify your previous payment of {savingsMoney(pending.amountKobo)} before you can pay again.</p>
          <button type="button" disabled={busy} className={button}
            onClick={() => void perform({ action: "verify", accountId: account.id, reference: pending.reference })}>
            Check payment status
          </button>
        </>
      ) : record.funded ? (
        <p>All contributions are complete.</p>
      ) : record.packageClosed ? (
        <p>The contribution period has ended. Contact support about any remaining balance.</p>
      ) : (
        <>
          <p>Next contribution <strong>{savingsMoney(amount)}</strong></p>
          {!view.testPaymentsAvailable ? (
            <p>Bank transfer is unavailable. Digital checkout is disabled in this environment.</p>
          ) : amount < minimumCheckoutKobo ? (
            <p>This amount is below the payment provider’s minimum. Contact support to review your plan.</p>
          ) : (
            <>
              <button type="button" disabled={busy} className={button}
                onClick={() => void perform({ action: "contribute", accountId: account.id, displayedKobo: amount })}>
                {label} · Test
              </button>
              <p>Follow the instructions in Paystack test checkout. Your balance updates after the payment is verified.</p>
            </>
          )}
        </>
      )}
    </section>
  );
}

export function ClientSavings({ initialView }: { initialView: ClientSavingsView }) {
  const [view, setView] = useState(initialView); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [notice, setNotice] = useState(""); const checked = useRef(false);
  const endpoint = `/api/client/services/${view.service}`;
  const perform = useCallback(async (input: Record<string, unknown>) => {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
      const result = await response.json();
      // Another payment or a change of day can invalidate an open checkout.
      // Refresh the quote and let the client review it before trying again.
      const refreshQuote = input.action === "contribute" && response.status === 409;
      if (!response.ok && !refreshQuote) throw new Error(result.error || "Unable to save this request.");
      if (response.ok && result.checkoutUrl) { window.location.assign(result.checkoutUrl); return true; }
      const refreshed = await fetch(endpoint, { cache: "no-store" });
      const current = await refreshed.json();
      if (!refreshed.ok) throw new Error(current.error || "Refresh to see your updated records.");
      setView(current);
      if (refreshQuote) throw new Error(result.error || "Review the current contribution before paying.");
      setNotice(input.action === "verify" ? `Provider payment status: ${result.status}.` : "Your request has been saved.");
      return true;
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Please try again."); return false; }
    finally { setBusy(false); }
  }, [endpoint]);
  useEffect(() => {
    if (checked.current) return; checked.current = true;
    const reference = new URLSearchParams(window.location.search).get("reference"); const record = initialView.accounts.find((item) => item.payments.some((payment) => payment.reference === reference));
    if (reference && record) void perform({ action: "verify", accountId: record.account.id, reference });
  }, [initialView.accounts, perform]);
  const open = view.accounts.some(({ account }) => openSavingsAccount(account));
  return <div><h1 className="text-4xl">{serviceLabels[view.service]}</h1><p className="mt-3 text-sm leading-7 text-stone-600">{view.service === "flexisave" ? "Review your enrollment, contribution schedule and confirmed savings records." : "Track your package, payment progress and next contribution."}</p><p className="mt-5 rounded-card bg-orange-50 p-4 text-sm leading-7 text-orange-900">{view.testPaymentsAvailable || view.cashTestEnabled ? "Test environment: contributions and balances shown here are test transactions. No real money is collected or paid out." : "Savings payments are not open yet. You can review available plans and submit enrollment requests. Contact De Jadon Group about payment availability."}</p><div aria-live="polite"><FormFeedback error={error} notice={notice} />{busy ? <p role="status" className="mt-3 text-sm">Updating your records…</p> : null}</div>
    {view.accounts.slice().reverse().map(({ account, totals, schedule, payments, claims, statement, withdrawals, withdrawalEligibility, packageClosed, funded }) => <article key={account.id} className={panel}><div className="flex flex-wrap justify-between gap-3"><h2 className="text-2xl">{account.package?.name || account.plan.name}</h2><p className="text-sm font-semibold capitalize text-agriculture">{account.accountStatus === "not_active" ? `Enrollment ${statusLabel(account.enrollmentStatus)}` : statusLabel(account.accountStatus)}</p></div><p className="mt-2 break-all text-xs text-stone-500">Plan reference {account.id}</p>
      {account.package && (
        <div className="mt-5 grid gap-5 sm:grid-cols-[160px_minmax(0,1fr)]">
          <ProductMedia name={account.package.name} src={account.package.image} alt={account.package.imageAlt} wide={!!account.package.schedule} />
          <div className="text-sm leading-7">
            {account.package.schedule && <>
              <p>{account.package.schedule.startDate} – {account.package.schedule.endDate}</p>
              {account.accountStatus === "not_active" && openSavingsAccount(account) && <p className="mt-2 text-agriculture">Your package is on your dashboard. Payments require staff approval and activation.</p>}
            </>}
            <details open={!account.package.schedule} className="mt-2">
              <summary className="min-h-11 cursor-pointer font-semibold text-agriculture">Package contents and fulfillment</summary>
              <p>{account.package.description}</p>
              <p className="mt-3 whitespace-pre-line">{account.package.contents}</p>
              <p className="mt-3">{account.package.fulfillmentTerms}</p>
            </details>
          </div>
        </div>
      )}
      {account.package?.schedule ? (
        <div className="mt-5">
          <PackageContributions rates={schedule.rates ?? null} frequency={account.plan.frequency === "daily" ? "daily" : "monthly"}
            percent={totals.percent ?? 0} started={totals.confirmedKobo > 0} enrolled />
          {schedule.rates && <p className="mt-3 text-sm leading-6 text-stone-600">Your {account.plan.frequency} amount adjusts with each confirmed payment and the time left. The other rate is a budgeting estimate.</p>}
        </div>
      ) : (
        <>
          {account.package ? <p className="mt-6 text-lg font-semibold text-forest">{savingsMoney(account.plan.contributionKobo)} · {account.plan.frequency}</p> :
          <dl className="mt-6 grid gap-5 sm:grid-cols-3">
            <div><dt className="text-xs text-stone-500">Confirmed contributions / balance</dt><dd className="mt-2 text-2xl">{savingsMoney(totals.balanceKobo)}</dd></div>
            {totals.targetKobo !== null ? <>
              <div><dt className="text-xs text-stone-500">Agreed target</dt><dd className="mt-2 text-xl">{savingsMoney(totals.targetKobo)}</dd></div>
              <div><dt className="text-xs text-stone-500">Remaining</dt><dd className="mt-2 text-xl">{savingsMoney(totals.remainingKobo!)}</dd></div>
            </> : <div><dt className="text-xs text-stone-500">Target</dt><dd className="mt-2 text-sm">This plan has no fixed target.</dd></div>}
          </dl>}
          {totals.percent !== null && <div className="mt-6">
            <label htmlFor={`progress-${account.id}`} className="text-sm font-semibold">Savings progress · {totals.percent === 0 && totals.confirmedKobo > 0 ? "<1" : totals.percent}%</label>
            <progress id={`progress-${account.id}`} value={totals.confirmedKobo} max={totals.targetKobo!} className="mt-3 h-3 w-full accent-agriculture" />
          </div>}
        </>
      )}
      {account.accountStatus === "active" && (
        <DigitalContribution record={{account, schedule, payments, packageClosed, funded}} view={view} busy={busy} perform={perform} />
      )}
      <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-3">
        {!account.package?.schedule && <div><dt className="text-xs text-stone-500">Start date</dt><dd className="mt-2">{account.startDate || "Awaiting activation"}</dd></div>}
        <div><dt className="text-xs text-stone-500">{packageClosed ? "Contribution period" : schedule.due ? "Contribution due" : "Next scheduled contribution"}</dt>
          <dd className="mt-2">{funded ? "Paid in full" : packageClosed ? "Closed" : schedule.nextDue || "Not scheduled yet"}</dd>
        </div>
        {!account.package?.schedule && <div><dt className="text-xs text-stone-500">Overdue contributions</dt><dd className="mt-2">{schedule.overdueCount} {account.plan.graceDays ? `(after ${account.plan.graceDays}-day grace period)` : ""}</dd></div>}
      </dl>
      <details className="mt-6 border-y py-4"><summary className="cursor-pointer text-sm font-semibold">Your agreed plan and terms</summary><div className="mt-5"><SavingsPlanTerms plan={account.plan} adjustable={!!account.package?.schedule} /></div></details>
      {["started", "information_pending"].includes(account.enrollmentStatus) ? <form className="mt-5 space-y-4" onSubmit={(event) => { event.preventDefault(); void perform({ action: "consent", accountId: account.id, agree: true }); }}><label className="flex items-start gap-3 text-sm leading-7"><input required type="checkbox" className="mt-2 h-4 w-4 shrink-0" />I have reviewed and accept the recorded plan agreement{account.package ? ", package contents, contributions and fulfillment terms" : ""}.</label><button disabled={busy} className={button}>Accept agreement and submit for review</button><Link href="/dashboard/client/profile" className="ml-4 inline-flex min-h-11 items-center text-sm font-semibold text-orange-700">Update required profile details</Link></form> : null}
      <section className="mt-7"><h3 className="text-xl">Contributions</h3>
        {statement.length>0 && <ul className="mt-4 divide-y">{statement.slice().reverse().map(entry=><li key={entry.id} className="py-4 text-sm">
          <div className="flex flex-wrap justify-between gap-2"><strong>{entry.direction==="debit"?"−":"+"}{savingsMoney(entry.amountKobo)}</strong>
          <span>{entry.channel==="cash"?"Cash":entry.channel==="bank_transfer"?"Bank transfer":"Paystack"} · {entry.kind} · Test</span></div>
          <p className="mt-2 break-all text-xs">{entry.createdAt.slice(0,10)} · {entry.reference}</p></li>)}</ul>}
        {claims.length>0 && <section className="mt-4 rounded-lg bg-stone-50 p-4"><h4 className="font-semibold">Cash handovers · Test</h4>{claims.map(c=><div key={c.claim} className="mt-3 break-words text-sm">
          <strong>{c.outcome==="credited"?"Credited":c.outcome==="short-received"?"Short-received":c.outcome==="rejected"?"Rejected":"Pending validation"}</strong>
          <p>{savingsMoney(c.claimedKobo)} claimed · {c.submittedAt.slice(0,10)}</p>
          {c.receivedKobo===null?<p>Awaiting cashier validation. This claim is excluded from your balance.</p>:<p>{savingsMoney(c.receivedKobo)} credited. {c.claimedKobo!==c.receivedKobo && "Difference of "+savingsMoney(c.claimedKobo-c.receivedKobo)+". Contact support for review."}</p>}
          <p className="break-all text-xs">{c.receipt || c.claim}</p></div>)}</section>}
        {payments.length>0 && <h4 className="mt-5 font-semibold">Payment provider activity</h4>}{payments.length ? <ul className="mt-4 divide-y">{payments.slice().reverse().map((payment) => <li key={payment.reference} className="py-4 text-sm"><div className="flex flex-wrap justify-between gap-3"><strong>{savingsMoney(payment.amountKobo)}</strong><span className="capitalize">{payment.status} · {payment.providerMode}</span></div><p className="mt-2 break-all text-xs text-stone-500">{payment.reference} · {payment.createdAt.slice(0, 10)}</p>{payment.refunds.map((refund, index) => <p key={index} className="mt-2 text-xs">Provider refund: {savingsMoney(refund.amountKobo)} · {refund.status}</p>)}{payment.exception ? <p className="mt-2 text-xs leading-6 text-orange-800">{payment.exception}</p> : null}{["pending", "exception", "failed", "cancelled"].includes(payment.status) ? <button type="button" className="mt-2 min-h-11 text-sm font-semibold text-orange-700" disabled={busy} onClick={() => void perform({ action: "verify", accountId: account.id, reference: payment.reference })}>Check with payment provider</button> : null}</li>)}</ul> : statement.length || claims.length ? null : <p className="mt-3 text-sm leading-7 text-stone-600">No contribution transactions have been recorded.</p>}</section>
      {account.package ? <section className="mt-7 border-t pt-6"><h3 className="text-xl">Package fulfillment</h3><p className="mt-3 text-sm leading-7">{account.fulfillment.stageId ? account.package.fulfillmentStages.find((stage) => stage.id === account.fulfillment.stageId)?.label : funded ? "Paid in full. Awaiting a staff-recorded fulfillment update." : account.accountStatus === "active" && !packageClosed ? "Savings in progress. No fulfillment update recorded." : "No fulfillment update recorded."}</p>{account.fulfillment.updates.map((update, index) => <p key={index} className="mt-3 text-sm leading-7"><time>{update.at.slice(0, 10)}</time> · {update.reason}</p>)}</section> : null}
      {(!account.package?.schedule || withdrawals.length > 0) && <section className="mt-7 border-t pt-6"><h3 className="text-xl">Withdrawal requests</h3><p className="mt-3 text-sm leading-7">Payout execution is unavailable. Review or approval does not mean money has been sent.</p>{withdrawalEligibility.reasons.map((reason) => <p key={reason} className="mt-2 text-xs leading-6 text-stone-600">{reason}</p>)}{withdrawalEligibility.eligible ? <form className="mt-4 space-y-4" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); void perform({ action: "withdraw", accountId: account.id, amount: form.get("amount"), confirm: form.get("confirm") === "on" }); }}><label className="block text-sm font-semibold">Requested amount (NGN) · Available {savingsMoney(withdrawalEligibility.availableKobo)}<input name="amount" required type="number" min="0.01" step="0.01" max={withdrawalEligibility.availableKobo / 100} className="mt-2 min-h-11 w-full rounded-lg border px-3 sm:max-w-xs" /></label><label className="flex gap-3 text-sm leading-7"><input required name="confirm" type="checkbox" />I confirm this request for review. No payout can be executed.</label><button disabled={busy} className={button}>Submit withdrawal for review</button></form> : null}{withdrawals.length ? <ul className="mt-4 divide-y">{withdrawals.map((request) => <li key={request.id} className="py-3 text-sm"><strong>{savingsMoney(request.amountKobo)}</strong> · {request.state}<span className="mt-2 block break-all text-xs text-stone-500">{request.reference} · {request.updatedAt.slice(0, 10)}</span>{["requested", "review", "approved"].includes(request.state) ? <button type="button" disabled={busy} onClick={() => void perform({ action: "cancel-withdrawal", accountId: account.id, id: request.id })} className="mt-2 min-h-11 text-sm font-semibold text-orange-700">Cancel withdrawal request</button> : null}</li>)}</ul> : <p className="mt-3 text-sm text-stone-500">No withdrawal requests recorded.</p>}</section>}
    </article>)}
    {!open ? <section className="mt-10"><h2 className="mb-5 text-2xl">{view.service === "flexisave" ? "Available savings plans" : "Available package savings offers"}</h2>
      {view.service === "food_package_savings" && <Link href={foodCatalogue} className="mb-5 inline-flex min-h-11 items-center rounded-xl bg-forest px-5 py-2 text-sm font-semibold text-white">Browse marketplace food packages</Link>}
      {(view.service === "flexisave" || view.options.offers.length > 0) && <SavingsOptions options={view.options} busy={busy} onSubmit={(input) => perform({ ...input, action: "enroll" })} />}</section> : null}<p className="mt-8 text-sm leading-7 text-stone-600">Need help with enrollment or an update? <Link href="/contact" className="font-semibold text-orange-700">Contact De Jadon Group</Link></p></div>;
}
