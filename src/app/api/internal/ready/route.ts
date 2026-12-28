import { database, hasDatabase } from "@/lib/database";
export const dynamic = "force-dynamic";
export async function GET() {
  const response = (ready: boolean) =>
    Response.json({ ready }, { status: ready ? 200 : 503, headers: { "Cache-Control": "no-store" } });
  if (!hasDatabase() || (process.env.RATE_LIMIT_KEY?.length ?? 0) < 32) return response(false);
  try {
    const result = await database().query(`SELECT
      has_table_privilege('savings_ledger','INSERT') AND NOT has_table_privilege('savings_ledger','UPDATE,DELETE,TRUNCATE')
      AND has_table_privilege('audit_events','INSERT') AND NOT has_table_privilege('audit_events','UPDATE,DELETE,TRUNCATE')
      AND has_table_privilege('provider_events','INSERT') AND has_table_privilege('cash_claims','INSERT')
      AND has_table_privilege('staff_sessions','SELECT') AS ready`);
    return response(result.rows[0].ready === true);
  } catch {
    return response(false);
  }
}
