import { getCurrentPartnerView } from "@/lib/partner-api";
import { getObject } from "@/lib/object-storage";
export async function GET(request: Request) {
  const member = await getCurrentPartnerView();
  const key = new URL(request.url).searchParams.get("key");
  if (
    !key ||
    !/^[0-9a-f-]{36}\.(png|jpeg|webp)$/.test(key) ||
    member?.partner.photoDataUrl !== "/api/partner/avatar?key=" + key
  )
    return new Response(null, { status: 404 });
  const content = await getObject("avatars/" + key, true);
  return new Response(new Uint8Array(content), {
    headers: {
      "Content-Type": "image/" + key.split(".")[1],
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      Vary: "Cookie",
    },
  });
}
