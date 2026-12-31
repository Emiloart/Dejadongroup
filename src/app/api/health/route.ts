export const dynamic = "force-dynamic";

// Liveness only. The separate internal readiness check exercises PostgreSQL.
export function GET() {
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
