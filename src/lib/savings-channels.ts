import { appBaseUrl } from "@/lib/partner-services";

export function savingsCheckout() {
  if (process.env.SAVINGS_PAYMENTS_MODE !== "test" || !process.env.PAYSTACK_SECRET_KEY?.startsWith("sk_test_"))
    return null;
  try {
    const channel: "bank_transfer" | "paystack" = process.env.SAVINGS_BANK_TRANSFER === "test" ? "bank_transfer" : "paystack";
    return { origin: appBaseUrl(), channel } as const;
  } catch {
    return null;
  }
}
