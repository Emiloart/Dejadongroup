import { NextResponse } from "next/server";
import { adminOperation, requireAdmin } from "@/lib/admin-access";
import { cashView, processCash, cashEnabled } from "@/lib/cash";
import { contentApiError, readContentBody } from "@/lib/content-api";
import { AdminError } from "@/lib/admin-store";

const json = (data: unknown) => NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });
export async function GET() {
  try {
    return json(await cashView(await requireAdmin("savings.cash.read")));
  } catch (error) {
    return contentApiError(error);
  }
}
export async function POST(request: Request) {
  try {
    if (!cashEnabled()) throw new AdminError("Cash collection is disabled.", 503);
    const input = await readContentBody(request);
    const permission =
      input.action === "claim"
        ? "savings.cash.claim"
        : input.action === "receive"
          ? "savings.cash.receive"
          : "savings.cash.reconcile";
    const reference = await adminOperation(
      request,
      permission,
      (admin) => processCash(admin, input),
      undefined,
      input.action !== "claim",
    );
    return json({ reference });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "23505")
      return contentApiError(new AdminError("Record already processed. Refresh before continuing.", 409));
    return contentApiError(error);
  }
}
