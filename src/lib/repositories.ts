import { isDeepStrictEqual } from "node:util";
import { sql } from "@/lib/database";
import type { CollectionName } from "@/lib/site-storage";
import type { ClientRecord } from "@/lib/client-store";
import type { Administration } from "@/lib/admin-store";
import type { ProgrammeState } from "@/lib/partner-store";
import type { SupportTicket } from "@/lib/support-store";
import type {
  SavingsAccount,
  SavingsPayment,
  ServiceAssignment,
  SavingsPlanConfig,
  FoodSavingsOffer,
} from "@/lib/savings-types";
import type { MarketplaceProduct } from "@/lib/marketplace-data";

type Row = Record<string, unknown>;
type Table = { name: string; keys: string[]; order: string };
const table = (name: string, keys = "id", order = ""): Table => ({ name, keys: keys.split(" "), order });
const tables = {
  clients: [
    table("clients", "id", '"createdAt"'),
    table("client_credentials"),
    table("client_activation"),
    table("client_sessions", "hash"),
    table("client_processes", "clientId id", "position"),
    table("client_withdrawals", "clientId id", "position"),
  ],
  administration: [
    table("settings"),
    table("staff"),
    table("staff_credentials"),
    table("staff_invitations"),
    table("staff_sessions"),
    table("staff_roles", "adminId role"),
    table("staff_permissions", "adminId permission denied"),
    table("staff_clients", "adminId clientId"),
    table("staff_partners", "adminId partnerId"),
  ],
  "partner-programme": [
    table("partner_tiers"),
    table("partner_promos"),
    table("partners", "id", '"createdAt"'),
    table("partner_credentials"),
    table("partner_challenges"),
    table("partner_sessions", "hash"),
    table("partner_payments", "reference", '"createdAt"'),
  ],
  "client-services": [table("services"), table("service_history", "id", "at")],
  "savings-accounts": [
    table("savings_accounts", "id", '"createdAt"'),
    table("savings_history", "id", "at"),
    table("fulfillment_history", "id", "at"),
  ],
  "savings-config": [table("plans"), table("offers")],
  "support-tickets": [table("tickets"), table("messages", "id", '"createdAt"'), table("notes", "id", '"createdAt"')],
  "finance-payments": [table("savings_payments", "id", '"createdAt"'), table("savings_refunds")],
  "finance-ledger": [table("savings_ledger", "id", "sequence")],
  audit: [table("audit_events", "id", "sequence")],
  "managed-content": [table("content", "id", '"createdAt"')],
  "client-notes": [table("client_notes", "id", "at")],
  assets: [table("assets", "id", '"createdAt"')],
  finance: [table("finance_operations", "id", '"createdAt"')],
  news: [table("news", "id", "position")],
  newsletter: [table("newsletter", "id", '"subscribedAt" DESC')],
  products: [table("products", "slug", "position")],
} satisfies Record<Exclude<CollectionName, "migrations"> | "products", Table[]>;
export type Domain = keyof typeof tables;
const quote = (key: string) => '"' + key.replaceAll('"', '""') + '"';
const columns = new Map<string, { name: string; type: number }[]>();
const childRows = (rows: Row[], key: string, id: unknown) =>
  rows.filter((r) => r[key] === id).map(({ [key]: _parent, ...rest }) => rest);
const values = (rows: Row[], key: string, id: unknown) => childRows(rows, "adminId", id).map((row) => row[key]);
const credentials = (rows: Row[], id: unknown) => rows.find((r) => r.id === id);
const money = (amount: unknown) => (amount == null ? null : Number(amount) / 100);
function minor(amount?: number | null) {
  if (amount == null) return null;
  const result = Math.round(amount * 100);
  if (!Number.isSafeInteger(result) || result / 100 !== amount) throw new Error("Invalid kobo precision.");
  return result;
}
function decode(value: unknown, type: number) {
  if (value instanceof Date) return value.toISOString();
  if (type === 20 && value !== null) {
    const number = Number(value);
    if (!Number.isSafeInteger(number)) throw new Error("Unsafe database integer.");
    return number;
  }
  return value;
}
async function load(spec: Table, owner?: string): Promise<Row[]> {
  const filter = owner
    ? ["clients", "client_credentials", "client_activation"].includes(spec.name)
      ? " WHERE id=$1"
      : ' WHERE "clientId"=$1'
    : "";
  const result = await sql().query(
    "SELECT * FROM " + spec.name + filter + (spec.order ? " ORDER BY " + spec.order : ""),
    owner ? [owner] : [],
  );
  const fields = result.fields.filter((f) => f.name !== "sequence").map((f) => ({ name: f.name, type: f.dataTypeID }));
  columns.set(spec.name, fields);
  return result.rows.map((row) =>
    Object.fromEntries(
      fields
        .filter(
          (f) =>
            f.name !== "position" &&
            (f.name !== "currency" || ["savings_payments", "savings_ledger"].includes(spec.name)),
        )
        .map((f) => [f.name, decode(row[f.name], f.type)]),
    ),
  );
}

// Reassemble the existing domain contracts from independent relational records.
// Table names, ordering and joins are internal constants, never request values.
export async function readDomain<T>(domain: Domain, clientId?: string): Promise<T[]> {
  if (clientId && domain !== "clients") throw new Error("Invalid client lookup.");
  const records: Row[][] = [];
  for (const spec of tables[domain]) records.push(await load(spec, clientId));
  const [a, b, c, d, e, f, g, h, i] = records;
  let result: unknown[];
  switch (domain) {
    case "clients":
      result = a.map(({ balanceKobo, ...client }) => ({
        ...client,
        balance: money(balanceKobo),
        ...credentials(b, client.id),
        ...credentials(c, client.id),
        sessions: childRows(d, "clientId", client.id),
        processes: childRows(e, "clientId", client.id),
        withdrawals: childRows(f, "clientId", client.id).map(({ amountKobo, ...w }) => ({
          ...w,
          amount: money(amountKobo),
        })),
      }));
      break;
    case "administration":
      result = a.map(({ bootstrapped, requireSecondApproval }) => ({
        version: 2,
        bootstrapped,
        requireSecondApproval,
        sessions: e,
        users: b.map(({ allClients, allPartners, ...u }) => ({
          ...u,
          ...credentials(c, u.id),
          ...credentials(d, u.id),
          roles: values(f, "role", u.id),
          grants: values(
            g.filter((r) => !r.denied),
            "permission",
            u.id,
          ),
          denied: values(
            g.filter((r) => r.denied),
            "permission",
            u.id,
          ),
          scope: {
            clients: allClients ? "all" : values(h, "clientId", u.id),
            partners: allPartners ? "all" : values(i, "partnerId", u.id),
          },
        })),
      }));
      break;
    case "partner-programme":
      result = [
        {
          tiers: a,
          promos: b.map((p) => ({ ...p, value: p.type === "percent" ? Number(p.value) / 100 : p.value })),
          partners: c.map(({ photoKey, ...p }) => ({
            ...p,
            photoDataUrl: photoKey || "",
            ...credentials(d, p.id),
            ...credentials(e, p.id),
            sessions: childRows(f, "partnerId", p.id),
          })),
          payments: g,
          audit: (
            await sql().query(
              `SELECT at, action, "resourceId" AS subject FROM audit_events WHERE resource='partner-programme' ORDER BY sequence DESC LIMIT 100`,
            )
          ).rows
            .reverse()
            .map((e) => ({ ...e, at: e.at.toISOString() })),
        },
      ];
      break;
    case "support-tickets":
      result = a.map(({ clientId, partnerId, ...t }) => ({
        ...t,
        ownerRole: clientId ? "client" : "partner",
        ownerId: clientId || partnerId,
        messages: childRows(b, "ticketId", t.id),
        notes: childRows(c, "ticketId", t.id),
      }));
      break;
    case "savings-config":
      result = [{ plans: a, offers: b }];
      break;
    case "client-services":
      result = a.map((s) => ({ ...s, history: childRows(b, "assignmentId", s.id) }));
      break;
    case "savings-accounts":
      result = a.map(({ stageId, complete, planId: _planId, ...s }) => ({
        ...s,
        history: childRows(b, "accountId", s.id),
        fulfillment: { stageId, complete, updates: childRows(c, "accountId", s.id) },
      }));
      break;
    case "finance-payments":
      result = a.map((p) => ({ ...p, refunds: childRows(b, "paymentId", p.id) }));
      break;
    case "finance":
      result = a.map((o) => ({ ...o, clientId: o.clientId || "" }));
      break;
    case "products":
      result = a.map(({ priceKobo, ...p }) => ({ ...p, price: money(priceKobo) }));
      break;
    case "finance-ledger":
      result = a.map(({ paymentReference: _ref, cashReceiptId: _id, ...entry }) => entry);
      break;
    default:
      result = a;
  }
  return result as T[];
}
const positioned = <T extends object>(rows: T[]) => rows.map((row, position) => ({ ...row, position }));
function split(domain: Domain, data: unknown[]): Row[][] {
  switch (domain) {
    case "clients": {
      const clients = data as ClientRecord[];
      return [
        clients.map((c) => ({ ...c, balanceKobo: minor(c.balance) })),
        clients,
        clients,
        clients.flatMap((c) => c.sessions.map((s) => ({ ...s, clientId: c.id }))),
        clients.flatMap((c) => positioned(c.processes).map((p) => ({ ...p, clientId: c.id }))),
        clients.flatMap((c) =>
          positioned(c.withdrawals).map((w) => ({ ...w, amountKobo: minor(w.amount), clientId: c.id })),
        ),
      ];
    }
    case "administration": {
      const state = data[0] as Administration | undefined;
      const users = state?.users || [];
      return [
        state ? [{ id: 1, ...state }] : [],
        users.map((u) => ({ ...u, allClients: u.scope.clients === "all", allPartners: u.scope.partners === "all" })),
        users,
        users,
        state?.sessions || [],
        users.flatMap((u) => u.roles.map((role) => ({ adminId: u.id, role }))),
        users.flatMap((u) => [
          ...u.grants.map((permission) => ({ adminId: u.id, permission, denied: false })),
          ...u.denied.map((permission) => ({ adminId: u.id, permission, denied: true })),
        ]),
        users.flatMap((u) =>
          u.scope.clients === "all"
            ? []
            : [...new Set(u.scope.clients)].map((clientId) => ({ adminId: u.id, clientId })),
        ),
        users.flatMap((u) =>
          u.scope.partners === "all"
            ? []
            : [...new Set(u.scope.partners)].map((partnerId) => ({ adminId: u.id, partnerId })),
        ),
      ];
    }
    case "partner-programme": {
      const { tiers, promos, partners, payments } = data[0] as ProgrammeState;
      return [
        tiers,
        promos.map((p) => ({ ...p, value: p.type === "percent" ? Math.round(p.value * 100) : p.value })),
        partners.map((p) => ({ ...p, photoKey: p.photoDataUrl || null })),
        partners,
        partners,
        partners.flatMap((p) => p.sessions.map((s) => ({ ...s, partnerId: p.id }))),
        payments,
      ];
    }
    case "support-tickets": {
      const tickets = data as SupportTicket[];
      return [
        tickets.map((t) => ({
          ...t,
          clientId: t.ownerRole === "client" ? t.ownerId : null,
          partnerId: t.ownerRole === "partner" ? t.ownerId : null,
        })),
        tickets.flatMap((t) => t.messages.map((m) => ({ ...m, ticketId: t.id }))),
        tickets.flatMap((t) => t.notes.map((n) => ({ ...n, ticketId: t.id }))),
      ];
    }
    case "savings-config": {
      const config = data[0] as { plans: SavingsPlanConfig[]; offers: FoodSavingsOffer[] };
      return [config.plans, config.offers];
    }
    case "client-services": {
      const assignments = data as ServiceAssignment[];
      return [assignments, assignments.flatMap((a) => a.history.map((e) => ({ ...e, assignmentId: a.id })))];
    }
    case "savings-accounts": {
      const accounts = data as SavingsAccount[];
      return [
        accounts.map((a) => ({ ...a, planId: a.plan.id, ...a.fulfillment })),
        accounts.flatMap((a) => a.history.map((e) => ({ ...e, accountId: a.id }))),
        accounts.flatMap((a) => a.fulfillment.updates.map((e) => ({ ...e, accountId: a.id }))),
      ];
    }
    case "finance-payments": {
      const payments = data as SavingsPayment[];
      return [payments, payments.flatMap((p) => (p.refunds || []).map((r) => ({ ...r, paymentId: p.id })))];
    }
    case "products":
      return [positioned(data as MarketplaceProduct[]).map((p) => ({ ...p, priceKobo: minor(p.price) }))];
    case "finance":
      return [(data as Row[]).map((o) => ({ ...o, clientId: o.clientId || null }))];
    case "news":
      return [positioned(data as Row[])];
    default:
      return [data as Row[]];
  }
}

// Compare only projected columns. Nested credentials, accounts and histories
// never get serialized into the parent. An existing history row cannot change.
async function persist(spec: Table, before: Row[], after: Row[]) {
  const fields = columns.get(spec.name);
  if (!fields) throw new Error("Load the domain before updating it.");
  const key = (r: Row) => JSON.stringify(spec.keys.map((k) => r[k]));
  const previous = new Map(before.map((r) => [key(r), r]));
  const args = (row: Row) =>
    fields.map(({ name, type }) => {
      const value = row[name] ?? (name === "currency" ? "NGN" : null);
      return value != null && (type === 3802 || type === 114) ? JSON.stringify(value) : value;
    });
  const names = fields.map((f) => quote(f.name));
  const placeholders = fields.map((_, i) => "$" + (i + 1));
  for (const row of after) {
    const old = previous.get(key(row));
    previous.delete(key(row));
    const params = args(row);
    if (old && isDeepStrictEqual(args(old), params)) continue;
    if (old) {
      const set = fields.flatMap((f, i) => (spec.keys.includes(f.name) ? [] : [names[i] + "=" + placeholders[i]]));
      const where = spec.keys.map((k) => quote(k) + "=" + placeholders[names.indexOf(quote(k))]);
      await sql().query("UPDATE " + spec.name + " SET " + set.join(",") + " WHERE " + where.join(" AND "), params);
    } else {
      await sql().query(
        "INSERT INTO " + spec.name + " (" + names.join(",") + ") VALUES (" + placeholders.join(",") + ")",
        params,
      );
    }
  }
  for (const row of previous.values()) {
    const where = spec.keys.map((k, i) => quote(k) + "=$" + (i + 1));
    await sql().query(
      "DELETE FROM " + spec.name + " WHERE " + where.join(" AND "),
      spec.keys.map((k) => row[k]),
    );
  }
}
export async function saveDomain(domain: Domain, before: unknown[], after: unknown[]) {
  if (domain === "finance-ledger" || domain === "audit")
    throw new Error("Append records through the ledger or audit service.");
  const old = split(domain, before),
    updated = split(domain, after);
  for (const [index, spec] of tables[domain].entries()) await persist(spec, old[index], updated[index]);
}
