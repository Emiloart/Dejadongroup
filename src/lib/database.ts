import { AsyncLocalStorage } from "node:async_hooks";
import { Pool, type PoolClient } from "pg";
import { publicSiteOnly } from "@/lib/launch";
import { partnerPortalEnabled } from "@/lib/partner-portal";

type State = { pool?: Pool; context: AsyncLocalStorage<PoolClient>; portal?: AsyncLocalStorage<boolean> };
const shared = globalThis as typeof globalThis & { dejadonPostgres?: State };
const state: State = (shared.dejadonPostgres ||= { context: new AsyncLocalStorage<PoolClient>() });
const portal = (state.portal ||= new AsyncLocalStorage<boolean>());

// Only the gated partner handlers may opt in. The public catalogue and every
// unrelated route retain the original read-only behaviour and never wake Neon.
export function withPartnerData<T>(operation: () => T): T {
  return partnerPortalEnabled() ? portal.run(true, operation) : operation();
}

export const readOnlyDeployment = () =>
  (publicSiteOnly && !portal.getStore()) ||
  process.env.VERCEL_ENV === "preview" ||
  (!process.env.DATABASE_URL &&
    (Boolean(process.env.VERCEL) || (process.env.NODE_ENV === "production" && process.env.DEJADON_ENV !== "test")));
export const hasDatabase = () => Boolean(process.env.DATABASE_URL) && !readOnlyDeployment();
export function database() {
  if (!hasDatabase()) throw new Error("PostgreSQL is unavailable on this deployment.");
  if (!state.pool) {
    const url = new URL(process.env.DATABASE_URL!);
    if (process.env.DEJADON_ENV === "staging" && process.env.PAYSTACK_SECRET_KEY &&
        !process.env.PAYSTACK_SECRET_KEY.startsWith("sk_test_"))
      throw new Error("Staging requires test-only payment credentials.");
    if (
      process.env.DEJADON_ENV === "production" &&
      (process.env.PAYSTACK_SECRET_KEY?.startsWith("sk_test_") ||
        process.env.SAVINGS_CASH_MODE === "test" ||
        process.env.SAVINGS_PAYMENTS_MODE === "test")
    )
      throw new Error("Test configuration cannot be used with production data.");
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (!local && [...url.searchParams.keys()].some((key) => key.startsWith("ssl")))
      throw new Error("Configure database TLS through DATABASE_CA, not URL parameters.");
    state.pool = new Pool({
      connectionString: url.href,
      max: process.env.RENDER === "true" ? 5 : 12,
      connectionTimeoutMillis: process.env.RENDER === "true" ? 15000 : 5000,
      idleTimeoutMillis: 15000,
      ssl: local ? undefined : { rejectUnauthorized: true, ca: process.env.DATABASE_CA?.replace(/\\n/g, "\n") },
    });
    state.pool.on("error", () => console.error("PostgreSQL connection closed unexpectedly."));
  }
  return state.pool;
}
export function sql() {
  const client = state.context.getStore();
  if (!client) throw new Error("A database transaction is required.");
  return client;
}

// All nested domain operations share one commit. Legacy cross-domain callbacks
// acquire the same transaction lock in every process, including scheduled jobs.
export async function transaction<T>(operation: () => Promise<T>, readOnly = false): Promise<T> {
  if (state.context.getStore()) return operation();
  const client = await database().connect();
  let discard = false;
  try {
    await client.query(readOnly ? "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY" : "BEGIN");
    if (!readOnly) await client.query("SELECT pg_advisory_xact_lock(72041001)");
    const value = await state.context.run(client, operation);
    await client.query("COMMIT");
    return value;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      discard = true;
    }
    throw error;
  } finally {
    client.release(discard);
  }
}
