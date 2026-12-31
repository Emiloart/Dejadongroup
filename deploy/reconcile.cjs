const secret = process.env.PARTNER_RECONCILE_SECRET;
if (!secret || secret.length < 32) throw new Error("Missing reconciliation secret");
async function reconcile() {
  const response = await fetch("http://127.0.0.1:3000/api/internal/partner-payments/reconcile", {
    method: "POST",
    headers: { Authorization: "Bearer " + secret },
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) throw new Error("Scheduler request failed with " + response.status);
  const result = await response.json();
  if (result.failed !== 0 || result.errors || result.savings?.errors !== 0)
    throw new Error("Reconciliation requires review");
}
reconcile().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
