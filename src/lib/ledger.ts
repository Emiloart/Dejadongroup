import { hasDatabase, sql, transaction } from "@/lib/database";
import { readCollection, updateCollection } from "@/lib/site-storage";
import type { FinanceLedgerEntry } from "@/lib/savings-types";

// Callers supply a server-resolved account or authenticated client.
export async function ledgerFor(owner: { accountId: string } | { clientId: string }): Promise<FinanceLedgerEntry[]> {
  const byAccount = "accountId" in owner;
  const id = byAccount ? owner.accountId : owner.clientId;
  if (!hasDatabase())
    return (await readCollection<FinanceLedgerEntry>("finance-ledger")).filter((e) =>
      byAccount ? e.accountId === id : e.clientId === id,
    );
  return transaction(
    async () =>
      (
        await sql().query<FinanceLedgerEntry>(
          `
    SELECT id,"clientId","accountId",reference,kind,"amountKobo"::float8 AS "amountKobo",currency,direction,"reversesId",
     "createdAt","providerMode",channel,"actorId" FROM savings_ledger WHERE ${byAccount ? '"accountId"' : '"clientId"'}=$1 ORDER BY sequence`,
          [id],
        )
      ).rows.map((row) => ({ ...row, createdAt: new Date(row.createdAt).toISOString() })),
    true,
  );
}
export function postLedgerEntry(entry: FinanceLedgerEntry) {
  if (!hasDatabase())
    return updateCollection<FinanceLedgerEntry, void>("finance-ledger", (items) => ({
      items: [...items, entry],
      result: undefined,
    }));
  return transaction(async () => {
    await sql().query(
      `INSERT INTO savings_ledger (id,"clientId","accountId",reference,kind,"amountKobo",currency,direction,
     "reversesId","createdAt","providerMode",channel,"actorId","cashReceiptId","paymentReference")
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
      [
        entry.id,
        entry.clientId,
        entry.accountId,
        entry.reference,
        entry.kind,
        entry.amountKobo,
        entry.currency,
        entry.direction,
        entry.reversesId,
        entry.createdAt,
        entry.providerMode,
        entry.channel,
        entry.actorId,
        entry.channel === "cash" ? entry.reference : null,
        entry.channel === "cash" ? null : entry.reference,
      ],
    );
  });
}
