import { connection } from "next/server";
import { getDb } from "@/db/client";
import { optOutOfFollowups, readFollowupStopToken } from "@/features/leads/followups";

async function stop(request: Request): Promise<boolean> {
  await connection();
  const contactId = await readFollowupStopToken(new URL(request.url).searchParams.get("t"));
  if (!contactId) return false;
  await optOutOfFollowups(await getDb(), contactId);
  return true;
}

/** "Stop these messages" in a follow-up email: one click, then a confirmation page. */
export async function GET(request: Request): Promise<Response> {
  const ok = await stop(request);
  const to = new URL("/alerts/unsubscribed", request.url);
  to.searchParams.set("kind", ok ? "followups" : "invalid");
  return new Response(null, {
    status: 303,
    headers: { location: to.toString(), "cache-control": "no-store" },
  });
}

/** One-click unsubscribe from the mail app's own button (List-Unsubscribe-Post, RFC 8058). */
export async function POST(request: Request): Promise<Response> {
  const ok = await stop(request);
  return new Response(ok ? "Unsubscribed" : "Link not valid", {
    status: ok ? 200 : 404,
    headers: { "cache-control": "no-store" },
  });
}
