"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { adminButton, AdminFeedback, AdminField, adminInput, adminPanel } from "@/components/admin-workspace-ui";
import { normalizeClientId } from "@/lib/client-types";
import type { Permission } from "@/lib/admin-permissions";
import type { CashLine, CashView } from "@/lib/cash";
import { savingsMoney, serviceLabels } from "@/lib/savings-types";

function Amount({ label, name = "amount" }: { label: string; name?: string }) {
  return (
    <AdminField label={label}>
      <input
        required
        name={name}
        inputMode="decimal"
        placeholder="0.00"
        maxLength={13}
        pattern="[0-9]+([.][0-9]{1,2})?"
        className={adminInput}
      />
    </AdminField>
  );
}
function Reason({ required = false }: { required?: boolean }) {
  return (
    <AdminField label="Reason for difference or correction">
      <textarea name="reason" rows={2} minLength={5} maxLength={500} required={required} className={adminInput} />
    </AdminField>
  );
}
function Confirm({ label }: { label: string }) {
  return (
    <>
      <label className="flex items-center gap-3 text-sm">
        <input className="h-5 w-5 shrink-0" type="checkbox" required />I have checked these details.
      </label>
      <button className={adminButton}>{label}</button>
    </>
  );
}
const date = (value: string) =>
  new Date(value).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" });
function Identity({ line }: { line: CashLine }) {
  return (
    <div className="space-y-1 text-sm">
      <strong className="text-base">
        {line.fullName} · {serviceLabels[line.service]}
      </strong>
      <p>Client ID {line.clientId}</p>
      <p>Account {line.id}</p>
      <p>Claim {line.claim}</p>
      <p>
        {line.representative} · {date(line.submittedAt)}
      </p>
      <p>
        Claimed <strong>{savingsMoney(line.claimedKobo)}</strong>
      </p>
    </div>
  );
}
const sum = (rows: CashLine[]) => rows.reduce((n, l) => n + (l.receivedKobo || 0), 0);
export function AdminCash({ permissions }: { permissions: Permission[] }) {
  const [view, setView] = useState<CashView | null>(null);
  const [client, setClient] = useState("");
  const [accountId, setAccountId] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState("");
  const feedback = useRef<HTMLDivElement>(null);
  const sending = useRef(false);
  const reload = useCallback(async () => {
    const response = await fetch("/api/admin/cash", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Cannot load collections.");
    setView(data);
  }, []);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setClient(normalizeClientId(params.get("clientId") || ""));
    setAccountId(params.get("accountId") || "");
    reload().catch((e) => setError(e.message));
  }, [reload]);
  const eligible = view?.accounts.filter((a) => a.clientId === client) || [];
  const customers = new Map(view?.accounts.map((a) => [a.clientId, a.fullName]));
  const account = eligible.length === 1 ? eligible[0] : eligible.find((a) => a.id === accountId);
  function chooseCustomer(id: string) {
    setClient(normalizeClientId(id));
    setAccountId("");
  }
  const pending = view?.lines.filter((l) => !l.outcome) || [];
  const batches = [...new Set(view?.lines.flatMap((l) => (l.batchId ? [l.batchId] : [])))];
  const matches = (l: CashLine) =>
    [l.fullName, l.clientId, l.representative, l.claim, l.batchId, l.receipt].some((v) =>
      v?.toLowerCase().includes(filter.toLowerCase()),
    );
  async function submit(event: FormEvent<HTMLFormElement>, action: string, extra: Record<string, unknown> = {}) {
    event.preventDefault();
    if (sending.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const body: Record<string, unknown> = { ...Object.fromEntries(data), ...extra, action, confirm: true };
    if (action === "receive") {
      body.lines = selected.map((claim) => ({
        claim,
        amount: data.get("amount-" + claim),
        reason: data.get("reason-" + claim),
      }));
      for (const name of data.keys()) if (name !== "total") delete body[name];
    }
    const key = (form.dataset.key ||= crypto.randomUUID());
    sending.current = true;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const response = await fetch("/api/admin/cash", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, key }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to save.");
      form.reset();
      delete form.dataset.key;
      setSelected([]);
      if (action === "claim") chooseCustomer("");
      setNotice(
        (action === "claim" ? "Pending cashier validation. No credit posted. " : "Recorded. ") + result.reference,
      );
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Check the saved record before retrying.");
    } finally {
      sending.current = false;
      setBusy(false);
      feedback.current?.focus();
    }
  }
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl">Cash collections</h1>
        <button
          className="text-sm font-semibold underline"
          disabled={busy}
          onClick={() => {
            setError("");
            reload().catch((e) => setError(e.message));
          }}
        >
          Refresh records
        </button>
      </div>
      <p className="my-5 rounded-lg bg-orange-50 p-4 text-sm text-orange-950">
        {!view ? "Checking cash availability…" : view.enabled
          ? "Test environment only. Use simulated handovers and deposits."
          : "Live cash collection is disabled. Cash entry requires a configured test environment."}
      </p>
      <div ref={feedback} tabIndex={-1}>
        <AdminFeedback error={error} notice={notice} />
      </div>
      {!view && !error && <p role="status">Loading cash records…</p>}
      {view && !permissions.includes("savings.cash.claim") && permissions.includes("admin.roles.manage") && (
        <section className={adminPanel + " mb-6 space-y-3"}>
          <h2 className="text-xl">Set up field collections</h2>
          <p className="text-sm leading-6">
            Invite the person collecting cash as a field representative and assign their client IDs. They sign in
            with their own account and choose Record cash collected. Each customer needs an active savings account.
          </p>
          <Link href="/admin/users" className={adminButton + " inline-flex items-center"}>Manage staff assignments</Link>
        </section>
      )}
      {permissions.includes("savings.cash.claim") && (
        <section id="claim" className="mb-6 scroll-mt-20 space-y-4">
          <form onSubmit={(e) => submit(e, "claim")} className={adminPanel + " space-y-4"}>
            <h2 className="text-2xl">Record cash collected</h2>
            <p className="text-sm leading-6">
              Test only. Submit at the collection point. Your name and the time are recorded automatically.
              The claim stays pending until a separate cashier counts the cash and credits the amount received.
            </p>
            {view?.enabled && !customers.size && (
              <p role="status" className="rounded-lg bg-orange-50 p-3 text-sm leading-6">
                No assigned customers have active savings accounts. Ask your administrator to check your assigned
                client IDs and the customer’s account activation.
                {permissions.includes("savings.read") && (
                  <Link href="/admin/savings" className="ml-1 font-semibold underline">Review savings accounts</Link>
                )}
              </p>
            )}
            <fieldset disabled={busy || !view?.enabled || !customers.size} className="min-w-0 space-y-4">
              <AdminField label="Assigned customer">
                <select value={eligible.length ? client : ""} className={adminInput} onChange={(e) => chooseCustomer(e.target.value)}>
                  <option value="">Choose a customer</option>
                  {[...customers].map(([id, name]) => (
                    <option value={id} key={id}>{name} · {id.slice(-6)}</option>
                  ))}
                </select>
              </AdminField>
              <AdminField label="Client ID">
                <input required value={client} name="clientId" onChange={(e) => chooseCustomer(e.target.value)}
                  className={adminInput} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="Enter or paste the client ID" />
              </AdminField>
              {view?.enabled && client && !eligible.length && (
                <p role="status" className="text-sm">No assigned active savings account matches this ID.</p>
              )}
              <AdminField label="Savings account">
                <select name="accountId" required disabled={!eligible.length} value={account?.id || ""}
                  onChange={(e) => setAccountId(e.target.value)} className={adminInput}>
                  <option value="" disabled>{eligible.length ? "Choose the account" : "Select a customer first"}</option>
                  {eligible.map((a) => (
                    <option key={a.id} value={a.id}>{serviceLabels[a.service]} · {a.id.slice(-8)}</option>
                  ))}
                </select>
              </AdminField>
              <fieldset key={account?.id || "unselected"} disabled={!account} className="min-w-0 space-y-4">
                <Amount label="Amount collected (₦)" />
                {account && <p className="break-words text-sm font-semibold">{account.fullName} · {serviceLabels[account.service]}<span className="mt-1 block select-all break-all font-mono text-xs font-normal">Client ID {account.clientId}</span><span className="mt-1 block select-all break-all font-mono text-xs font-normal">Account ID {account.id}</span></p>}
                <Confirm label="Submit pending claim" />
              </fieldset>
            </fieldset>
          </form>
          <aside className={adminPanel + " space-y-2 text-sm leading-6"}>
            <h2 className="text-xl">Paying digitally?</h2>
            <p>
              The customer signs in on their own device, opens {account ? serviceLabels[account.service] : "their active savings plan"} and
              chooses {view?.checkout === "paystack" ? "Continue to Paystack" : "Pay by bank transfer"}.
              The system sets the amount and verifies the payment. Never enter a transfer as cash.
            </p>
            {view && <p className="font-semibold">{view.checkout ? "Test checkout only." : "Digital checkout is unavailable in this environment."}</p>}
          </aside>
        </section>
      )}
      {view?.enabled && (
        <fieldset disabled={busy} className="space-y-6">
          <section className={adminPanel}>
            <h2 className="text-2xl">Claimed cash awaiting handover</h2>
            <p className="mt-2 text-sm">These amounts are unverified. All times are Lagos time.</p>
            {!pending.length && <p className="mt-4">No claims awaiting validation.</p>}
            {[...new Set(pending.map((l) => l.claimantId))].map((id) => {
              const rows = pending.filter((l) => l.claimantId === id);
              const oldest = rows[rows.length - 1];
              const exceptions = view.lines.filter(
                (l) => l.claimantId === id && (l.outcome === "rejected" || l.outcome === "short-received"),
              ).length;
              return (
                <div className="mt-4 border-t pt-3 text-sm" key={id}>
                  <strong>
                    {oldest.representative} · {savingsMoney(rows.reduce((n, l) => n + l.claimedKobo, 0))}
                  </strong>
                  <p>
                    {rows.length} pending · Oldest {date(oldest.submittedAt)} · {exceptions} exceptions
                  </p>
                </div>
              );
            })}
          </section>
          <AdminField label="Search claims, customers or batches">
            <input type="search" value={filter} className={adminInput} onChange={(e) => setFilter(e.target.value)} />
          </AdminField>
          {permissions.includes("savings.cash.receive") && (
            <form className={adminPanel + " space-y-5"} onSubmit={(e) => submit(e, "receive")}>
              <h2 className="text-2xl">Office handover</h2>
              <p className="text-sm">
                Select claims and count the physical cash for each. Enter zero to reject a claim. Explain any
                difference.
              </p>
              {pending
                .filter((l) => matches(l) || selected.includes(l.claim))
                .map((line) => (
                  <article key={line.claim} className="space-y-3 border-t pt-4">
                    <Identity line={line} />
                    {line.claimantId === view.actor ? (
                      <p>You cannot receive your own claim.</p>
                    ) : (
                      <label className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          className="h-5 w-5"
                          checked={selected.includes(line.claim)}
                          onChange={(e) =>
                            setSelected(
                              e.target.checked ? [...selected, line.claim] : selected.filter((id) => id !== line.claim),
                            )
                          }
                        />
                        Include in handover
                      </label>
                    )}
                    {selected.includes(line.claim) && (
                      <>
                        <Amount label="Cash counted (₦)" name={"amount-" + line.claim} />
                        <AdminField label="Discrepancy reason">
                          <input name={"reason-" + line.claim} className={adminInput} maxLength={500} />
                        </AdminField>
                      </>
                    )}
                  </article>
                ))}
              {selected.length > 0 && (
                <>
                  <Amount name="total" label="Counted batch total (₦)" />
                  <Confirm label="Validate handover and post credits" />
                </>
              )}
            </form>
          )}
          {!permissions.includes("savings.cash.receive") &&
            pending.filter(matches).map((line) => (
              <article className={adminPanel} key={line.claim}>
                <Identity line={line} />
                <p className="mt-2 font-semibold">Pending validation</p>
              </article>
            ))}
          <h2 className="text-2xl">Cash register</h2>
          {!batches.length && <p>No handovers recorded.</p>}
          {batches.map((batch) => {
            const rows = view.lines.filter((r) => r.batchId === batch);
            if (!rows.some(matches)) return null;
            const first = rows[0],
              total = sum(rows);
            const full = rows.length === first.batchSize;
            const independent = full && !rows.some((l) => l.claimantId === view.actor || l.cashierId === view.actor);
            const finance = permissions.includes("savings.cash.reconcile");
            return (
              <section className={adminPanel + " space-y-4"} key={batch}>
                <h3 className="text-xl">
                  {savingsMoney(total)} received{!full && " in scope"}
                </h3>
                <p className="text-sm">
                  {date(first.receivedAt!)} · {batch}
                </p>
                {rows.map((l) => (
                  <details key={l.claim} className="border-t pt-3">
                    <summary className="cursor-pointer font-semibold">
                      {l.fullName} · {l.outcome} · {savingsMoney(l.receivedKobo!)}
                    </summary>
                    <Identity line={l} />
                    <p className="mt-2 text-sm">Record {l.receipt}</p>
                    {l.reason && (
                      <p className="mt-2 text-sm">
                        Difference {savingsMoney(l.claimedKobo - l.receivedKobo!)} · {l.reason}
                      </p>
                    )}
                    {finance &&
                      independent &&
                      !!l.receivedKobo &&
                      (l.correction ? (
                        <form
                          className="mt-4 space-y-3"
                          onSubmit={(e) =>
                            submit(e, "approve", { batch, receipt: l.receipt, correction: l.correction })
                          }
                        >
                          <p>
                            {l.approved ? "Reversed" : "Proposed reversal"} · {savingsMoney(l.correctionAmount!)} ·{" "}
                            {l.correctionReason}
                          </p>
                          {!l.approved && view.actor !== l.initiator && <Confirm label="Approve compensating debit" />}
                        </form>
                      ) : (
                        <details className="mt-3">
                          <summary>Request a correction</summary>
                          <form
                            className="space-y-3"
                            onSubmit={(e) => submit(e, "correct", { batch, receipt: l.receipt })}
                          >
                            <Amount label="Amount to reverse (₦)" />
                            <Reason required />
                            <Confirm label="Request independent approval" />
                          </form>
                        </details>
                      ))}
                  </details>
                ))}
                {finance &&
                  (!independent ? (
                    <p>Requires a separate Finance officer with access to every claim.</p>
                  ) : first.deposit ? (
                    <p>
                      Deposit {first.deposit} · {savingsMoney(first.depositedKobo!)} ·{" "}
                      {first.depositedKobo === total
                        ? "Matched"
                        : "Unresolved variance " + savingsMoney(first.depositedKobo! - total)}{" "}
                      {first.depositReason}
                    </p>
                  ) : (
                    total > 0 && (
                      <form className="space-y-4 border-t pt-4" onSubmit={(e) => submit(e, "deposit", { batch })}>
                        <AdminField label="Bank deposit reference">
                          <input required name="reference" className={adminInput} maxLength={100} />
                        </AdminField>
                        <Amount label="Deposited amount (₦)" />
                        <Reason />
                        <Confirm label="Record deposit" />
                      </form>
                    )
                  ))}
              </section>
            );
          })}
        </fieldset>
      )}
    </div>
  );
}
