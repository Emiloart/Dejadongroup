import { normalizeClientId } from "@/lib/client-types";
import { savingsCheckout } from "@/lib/savings-channels";
import { createHash, randomUUID } from "node:crypto";
import { appendAudit } from "@/lib/admin-audit";
import { AdminError } from "@/lib/admin-store";
import { can, inScope, type AdminPrincipal, type Permission } from "@/lib/admin-permissions";
import { hasDatabase, sql, transaction } from "@/lib/database";
import { kobo } from "@/lib/finance-store";
import { ownSavingsAccount, packageClosed, savingsTotals } from "@/lib/savings-store";
import type { FinanceLedgerEntry, SavingsService } from "@/lib/savings-types";
import { postLedgerEntry, ledgerFor } from "@/lib/ledger";

export type CashAccount = { id: string; clientId: string; fullName: string; service: SavingsService };
export type CashLine = CashAccount & {
  claim: string;
  claimantId: string;
  representative: string;
  submittedAt: string;
  claimedKobo: number;
  cashierId: string | null;
  batchId: string | null;
  receipt: string | null;
  receivedKobo: number | null;
  outcome: "credited" | "rejected" | "short-received" | null;
  receivedAt: string | null;
  depositedKobo: number | null;
  deposit: string | null;
  reason: string;
  batchSize: number;
  correction: string | null;
  correctionAmount: number | null;
  initiator: string | null;
  approved: boolean;
  correctionReason: string | null;
  depositReason: string | null;
};
export type CashView = { enabled: boolean; checkout: "bank_transfer" | "paystack" | null; accounts: CashAccount[]; lines: CashLine[]; actor: string };
type Input = Record<string, unknown>;
export const cashEnabled = () =>
  hasDatabase() &&
  process.env.SAVINGS_CASH_MODE === "test" &&
  ["development", "test", "staging"].includes(process.env.DEJADON_ENV || "") &&
  !process.env.PAYSTACK_SECRET_KEY?.startsWith("sk_live_");
const fail = (message: string): never => {
  throw new AdminError(message, 409);
};
function requireAction(admin: AdminPrincipal, permission: Permission) {
  if (!cashEnabled()) throw new AdminError("Cash collection is disabled.", 503);
  if (!can(admin, "savings.cash.read") || !can(admin, permission)) throw new AdminError("Cash access denied.", 403);
}
function identifier(value: unknown) {
  if (typeof value !== "string" || !/^[A-Za-z0-9-]{8,90}$/.test(value))
    throw new AdminError("Check the record reference.");
  return value;
}
function reason(value: unknown, required = true) {
  const text = typeof value === "string" ? value.trim() : "";
  if ((required && text.length < 5) || text.length > 500) throw new AdminError("Give a reason of 5–500 characters.");
  return text;
}
const selectLines = `
  SELECT a.id,c."clientId",u."fullName",a.service,c.id AS claim,c."claimantId",s.name AS representative,
    c."submittedAt",c."claimedKobo"::float8 AS "claimedKobo",b."cashierId",b.id AS "batchId",r.id AS receipt,
    r."receivedKobo"::float8 AS "receivedKobo",r.outcome,b."receivedAt",r.reason,d.reference AS deposit,
    d."depositedKobo"::float8 AS "depositedKobo",d.reason AS "depositReason",
    (SELECT count(*)::int FROM cash_receipts rc WHERE rc."batchId"=r."batchId") AS "batchSize",
    x.id AS correction,x."amountKobo"::float8 AS "correctionAmount",x."initiatorId" AS initiator,x.reason AS "correctionReason",ap.id IS NOT NULL AS approved
  FROM cash_claims c JOIN clients u ON u.id=c."clientId" JOIN staff s ON s.id=c."claimantId"
  JOIN savings_accounts a ON a.id=c."accountId"
  LEFT JOIN cash_receipts r ON r."claimId"=c.id LEFT JOIN cash_batches b ON b.id=r."batchId"
  LEFT JOIN cash_deposits d ON d."batchId"=b.id LEFT JOIN cash_corrections x ON x."receiptId"=r.id
  LEFT JOIN cash_approvals ap ON ap.id=x.id`;
export async function cashView(admin: AdminPrincipal): Promise<CashView> {
  const view: CashView = { enabled: cashEnabled(), checkout: savingsCheckout()?.channel ?? null, accounts: [], lines: [], actor: admin.id };
  if (!view.enabled) return view;
  requireAction(admin, "savings.cash.read");
  return transaction(async () => {
    const scope = admin.scope.clients === "all" ? null : admin.scope.clients;
    if (can(admin, "savings.cash.claim"))
      view.accounts = (
        await sql().query<CashAccount>(
          `
      SELECT a.id,a."clientId",c."fullName",a.service FROM savings_accounts a JOIN clients c ON c.id=a."clientId"
      JOIN services s ON s.id=a."assignmentId" WHERE a."accountStatus"='active' AND c.verified AND c."activatedAt" IS NOT NULL
      AND coalesce(c."accessStatus",'active')='active' AND s.status='enabled' AND ($1::text[] IS NULL OR c.id=ANY($1)) ORDER BY c."fullName", c.id, a.service`,
          [scope],
        )
      ).rows;
    const ownOnly =
      !admin.roles.includes("super_admin") &&
      !can(admin, "savings.cash.receive") &&
      !can(admin, "savings.cash.reconcile");
    if (!ownOnly || can(admin, "savings.cash.claim"))
      view.lines = (
        await sql().query<CashLine>(
          selectLines +
            `
      WHERE ($1::text[] IS NULL OR c."clientId"=ANY($1)) AND ($2::text IS NULL OR c."claimantId"=$2)
      ORDER BY c."submittedAt" DESC`,
          [scope, ownOnly ? admin.id : null],
        )
      ).rows;
    if (!can(admin, "savings.cash.reconcile"))
      view.lines = view.lines.map((l) => ({
        ...l,
        deposit: null,
        depositedKobo: null,
        depositReason: null,
        correctionReason: null,
      }));
    return view;
  }, true);
}
export async function clientCashHistory(clientId: string) {
  if (!hasDatabase()) return [];
  return transaction(
    async () =>
      (
        await sql().query<{
          accountId: string;
          claim: string;
          submittedAt: Date;
          claimedKobo: number;
          receipt: string | null;
          receivedKobo: number | null;
          outcome: string | null;
          receivedAt: Date | null;
        }>(
          `
    SELECT c."accountId", c.id AS claim,c."submittedAt",c."claimedKobo"::float8 AS "claimedKobo",r.id AS receipt,
    r."receivedKobo"::float8 AS "receivedKobo",r.outcome,b."receivedAt"
    FROM cash_claims c LEFT JOIN cash_receipts r ON c.id=r."claimId" LEFT JOIN cash_batches b ON b.id=r."batchId"
    WHERE c."clientId"=$1 ORDER BY c."submittedAt" DESC`,
          [clientId],
        )
      ).rows.map((row) => ({
        ...row,
        submittedAt: row.submittedAt.toISOString(),
        receivedAt: row.receivedAt?.toISOString() ?? null,
      })),
    true,
  );
}
async function eligible(admin: AdminPrincipal, clientId: string, accountId: string) {
  if (!inScope(admin, "clients", clientId)) throw new AdminError("Account not found.", 404);
  const account = await ownSavingsAccount(clientId, accountId);
  const active = await sql().query(
    `SELECT id FROM clients WHERE id=$1 AND verified AND "activatedAt" IS NOT NULL AND coalesce("accessStatus",'active')='active' FOR UPDATE`,
    [clientId],
  );
  if (!active.rowCount || account.accountStatus !== "active")
    fail("An active client and savings account are required.");
  return account;
}
async function claim(admin: AdminPrincipal, input: Input) {
  requireAction(admin, "savings.cash.claim");
  const clientId = normalizeClientId(identifier(input.clientId)),
    accountId = identifier(input.accountId),
    key = identifier(input.key);
  const amount = kobo(input.amount);
  if (!amount) fail("Enter the amount claimed.");
  const account = await eligible(admin, clientId, accountId);
  const previous = (await sql().query('SELECT * FROM cash_claims WHERE "requestKey"=$1', [key])).rows[0];
  if (previous) {
    if (previous.claimantId !== admin.id || previous.accountId !== accountId || Number(previous.claimedKobo) !== amount)
      fail("Submission conflicts with an existing claim.");
    return previous.id as string;
  }
  if (packageClosed(account)) fail("This package's contribution period has ended.");
  const id = "CL-" + randomUUID();
  await sql().query(
    'INSERT INTO cash_claims(id,"clientId","accountId","claimantId","claimedKobo","requestKey") VALUES($1,$2,$3,$4,$5,$6)',
    [id, clientId, accountId, admin.id, amount, key],
  );
  await appendAudit({
    actorId: admin.id,
    action: "cash.claimed",
    resource: "cash-claim",
    resourceId: id,
    after: { accountId, amount },
  });
  return id;
}
async function receive(admin: AdminPrincipal, input: Input) {
  requireAction(admin, "savings.cash.receive");
  if (!Array.isArray(input.lines) || !input.lines.length || input.lines.length > 50)
    throw new AdminError("Select 1–50 claims.");
  const key = identifier(input.key);
  const lines = input.lines.map((l: Input) => ({
    claim: identifier(l?.claim),
    received: kobo(l.amount),
    reason: reason(l.reason, false),
  }));
  const total = lines.reduce((sum, l) => sum + l.received, 0);
  if (new Set(lines.map((l) => l.claim)).size !== lines.length || total !== kobo(input.total))
    fail("Use unique claims and check the counted batch total.");
  const fingerprint = createHash("sha256").update(JSON.stringify(lines)).digest("hex");
  const previous = (await sql().query('SELECT * FROM cash_batches WHERE "requestKey"=$1', [key])).rows[0];
  if (previous) {
    if (previous.cashierId !== admin.id || previous.fingerprint !== fingerprint)
      fail("Submission conflicts with an existing batch.");
    return previous.id as string;
  }
  const batch = "BH-" + randomUUID();
  await sql().query(
    'INSERT INTO cash_batches(id,"cashierId","receivedKobo","requestKey",fingerprint) VALUES($1,$2,$3,$4,$5)',
    [batch, admin.id, total, key, fingerprint],
  );
  for (const line of lines) {
    const item = (await sql().query<CashLine>(selectLines + " WHERE c.id=$1", [line.claim])).rows[0];
    if (!item || !inScope(admin, "clients", item.clientId)) throw new AdminError("Claim not found.", 404);
    if (item.claimantId === admin.id) throw new AdminError("You cannot receive your own claim.", 403);
    if (item.receipt) fail("This claim was already processed.");
    if (line.received > item.claimedKobo) fail("Received amount exceeds the claim. Refer the difference to Finance.");
    const outcome = line.received === 0 ? "rejected" : line.received < item.claimedKobo ? "short-received" : "credited";
    if (outcome !== "credited") reason(line.reason);
    const receipt = "CR-" + randomUUID();
    await sql().query(
      'INSERT INTO cash_receipts(id,"claimId","batchId","receivedKobo",reason,outcome) VALUES ($1,$2,$3,$4,$5,$6)',
      [receipt, line.claim, batch, line.received, line.reason, outcome],
    );
    if (line.received) {
      const account = await eligible(admin, item.clientId, item.id);
      const entries = await ledgerFor({ accountId: item.id });
      const remaining = savingsTotals(account, entries).remainingKobo;
      if (remaining !== null && line.received > remaining)
        fail("Cash exceeds the remaining target. Refer to Finance before accepting.");
      await postLedgerEntry({
        id: receipt + ":contribution",
        accountId: item.id,
        clientId: item.clientId,
        reference: receipt,
        kind: "contribution",
        channel: "cash",
        currency: "NGN",
        direction: "credit",
        amountKobo: line.received,
        actorId: admin.id,
        reversesId: null,
        createdAt: new Date().toISOString(),
        providerMode: null,
      });
    }
    await appendAudit({
      actorId: admin.id,
      action: "cash." + outcome,
      resource: "cash-claim",
      resourceId: item.claim,
      reason: line.reason,
      after: {
        batch,
        receipt,
        claimed: item.claimedKobo,
        received: line.received,
        variance: item.claimedKobo - line.received,
      },
    });
  }
  return batch;
}
async function finance(admin: AdminPrincipal, input: Input) {
  requireAction(admin, "savings.cash.reconcile");
  const batch = identifier(input.batch);
  const lines = (await sql().query<CashLine>(selectLines + " WHERE b.id=$1", [batch])).rows;
  if (!lines.length || lines.some((l) => !inScope(admin, "clients", l.clientId)))
    throw new AdminError("Batch not found.", 404);
  if (lines.some((l) => [l.cashierId, l.claimantId].includes(admin.id)))
    throw new AdminError("An independent Finance officer is required for this batch.", 403);
  if (input.action === "deposit") {
    const amount = kobo(input.amount),
      reference = String(input.reference || "").trim();
    if (!/^[A-Za-z0-9._/-]{3,100}$/.test(reference)) throw new AdminError("Enter a valid bank deposit reference.");
    const total = lines.reduce((sum, line) => sum + (line.receivedKobo || 0), 0);
    if (!total || lines[0].deposit) fail("Batch has no outstanding deposit.");
    const detail = reason(input.reason, total !== amount);
    await sql().query(
      'INSERT INTO cash_deposits(id,"batchId","financeId","depositedKobo",reference,reason) VALUES($1,$2,$3,$4,$5,$6)',
      [randomUUID(), batch, admin.id, amount, reference, detail],
    );
    await appendAudit({
      actorId: admin.id,
      action: "cash.deposit",
      resource: "cash-batch",
      resourceId: batch,
      reason: detail,
      after: { reference, total, amount, variance: amount - total },
    });
    return reference;
  }
  const line = lines.find((r) => r.receipt === input.receipt);
  if (!line?.receipt || !line.receivedKobo) throw new AdminError("Receipt not found.", 404);
  if (input.action === "correct") {
    const amount = kobo(input.amount),
      detail = reason(input.reason);
    if (!amount || line.correction || amount > line.receivedKobo)
      fail("Check the correction amount and existing requests.");
    const id = randomUUID();
    await sql().query(
      'INSERT INTO cash_corrections(id,"receiptId","initiatorId","amountKobo",reason) VALUES($1,$2,$3,$4,$5)',
      [id, line.receipt, admin.id, amount, detail],
    );
    await appendAudit({
      actorId: admin.id,
      action: "cash.correction.requested",
      resource: "cash-receipt",
      resourceId: line.receipt,
      reason: detail,
      after: { id, amount },
    });
    return id;
  }
  if (
    input.action !== "approve" ||
    !line.correction ||
    line.correction !== input.correction ||
    line.approved ||
    !line.correctionAmount
  )
    throw new AdminError("Check the correction request.", 409);
  if (line.initiator === admin.id)
    throw new AdminError("A different Finance officer must approve this correction.", 403);
  const account = await ownSavingsAccount(line.clientId, line.id, false);
  const entries = await ledgerFor({ accountId: line.id });
  if (account.fulfillment.stageId || savingsTotals(account, entries).confirmedKobo < line.correctionAmount)
    fail("Review fulfillment and balance before correcting.");
  const reserved = await sql().query(
    `SELECT 1 FROM finance_operations WHERE kind='savings-withdrawal' AND "withdrawalId"=$1 AND state IN ('requested','review','approved','executing')`,
    [line.id],
  );
  if (reserved.rowCount) fail("Resolve outstanding withdrawal reservations first.");
  await sql().query('INSERT INTO cash_approvals(id,"approverId") VALUES($1,$2)', [line.correction, admin.id]);
  const debit: FinanceLedgerEntry = {
    id: line.correction,
    reference: line.receipt,
    clientId: line.clientId,
    accountId: line.id,
    channel: "cash",
    currency: "NGN",
    direction: "debit",
    kind: "reversal",
    amountKobo: line.correctionAmount,
    actorId: admin.id,
    reversesId: line.receipt + ":contribution",
    providerMode: null,
    createdAt: new Date().toISOString(),
  };
  await postLedgerEntry(debit);
  await appendAudit({
    actorId: admin.id,
    action: "cash.correction.approved",
    resource: "cash-receipt",
    resourceId: line.receipt,
    after: debit,
  });
  return line.correction;
}
export function processCash(admin: AdminPrincipal, input: Input) {
  if (input.confirm !== true) throw new AdminError("Confirm this operation.");
  return transaction(() =>
    input.action === "claim"
      ? claim(admin, input)
      : input.action === "receive"
        ? receive(admin, input)
        : finance(admin, input),
  );
}
