import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import { currentAgencyId } from "@/db/schema/_common";
import { users } from "@/db/schema/auth";
import { pushSubscriptions } from "@/db/schema/system";
import { env } from "@/lib/env";

/**
 * Web push to admins' phones and browsers (the installed admin): each admin chooses the events
 * on their profile, and each browser they turned it on in gets the notification. Off when the
 * VAPID keys are not set. A subscription the browser has dropped is deleted.
 */
export const pushEvents = ["newLead", "leadReplied", "viewingBooked", "viewingCancelled"] as const;
export type PushEvent = (typeof pushEvents)[number];

export const pushEventLabels: Record<PushEvent, string> = {
  newLead: "A new lead comes in",
  leadReplied: "A lead replies",
  viewingBooked: "A viewing is booked",
  viewingCancelled: "A viewing is cancelled or moved",
};

/** The key in users.notifyPrefs.admin for one event. */
export const pushPrefKey = (event: PushEvent) => `push:${event}`;

export function pushConfigured(): boolean {
  const e = env();
  return Boolean(e.WEB_PUSH_PUBLIC_KEY && e.WEB_PUSH_PRIVATE_KEY);
}

export async function notifyAdminsByPush(
  db: DbOrTx,
  event: PushEvent,
  message: { title: string; body: string; url: string; tag?: string },
  /** The lead's agent: agent logins hear only about their own leads; marketing never. */
  leadAgentId: string | null = null,
): Promise<number> {
  if (!pushConfigured()) return 0;
  const admins = await db
    .select({
      id: users.id,
      prefs: users.notifyPrefs,
      adminRole: users.adminRole,
      agentId: users.agentId,
    })
    .from(users)
    .where(
      and(
        eq(users.agencyId, currentAgencyId()),
        eq(users.role, "admin"),
        eq(users.isActive, true),
        eq(users.readOnly, false),
      ),
    );
  const wanted = admins
    .filter((a) => a.prefs.admin?.[pushPrefKey(event)])
    .filter((a) =>
      a.adminRole === "marketing"
        ? false
        : a.adminRole === "agent"
          ? Boolean(leadAgentId) && a.agentId === leadAgentId
          : true,
    )
    .map((a) => a.id);
  if (wanted.length === 0) return 0;
  const subs = await db
    .select()
    .from(pushSubscriptions)
    .where(
      and(
        eq(pushSubscriptions.agencyId, currentAgencyId()),
        inArray(pushSubscriptions.userId, wanted),
      ),
    );
  if (subs.length === 0) return 0;
  const webpush = (await import("web-push")).default;
  const e = env();
  webpush.setVapidDetails(
    e.WEB_PUSH_SUBJECT || `mailto:noreply@${new URL(e.APP_URL).hostname}`,
    e.WEB_PUSH_PUBLIC_KEY!,
    e.WEB_PUSH_PRIVATE_KEY!,
  );
  const payload = JSON.stringify(message);
  let sent = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        payload,
        { TTL: 60 * 60 },
      );
      sent++;
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410)
        await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, s.id));
      else console.error("[push] send failed", status ?? (err as Error).message);
    }
  }
  return sent;
}
