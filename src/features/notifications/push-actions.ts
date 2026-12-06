"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { currentAgencyId } from "@/db/schema/_common";
import { users } from "@/db/schema/auth";
import { pushSubscriptions } from "@/db/schema/system";
import { adminAction } from "@/lib/actions";
import { pushEvents, pushPrefKey } from "./push";

/** Profile -> Notifications: this browser starts getting web push. */
export const subscribeToPush = adminAction(
  z
    .object({
      endpoint: z.url().max(2000),
      keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
      userAgent: z.string().max(300).nullable().default(null),
    })
    .strict(),
  { write: true, area: "any" },
  async (input, ctx) => {
    const db = await getDb();
    await db
      .insert(pushSubscriptions)
      .values({
        userId: ctx.user.id,
        endpoint: input.endpoint,
        p256dh: input.keys.p256dh,
        auth: input.keys.auth,
        userAgent: input.userAgent,
      })
      .onConflictDoUpdate({
        target: pushSubscriptions.endpoint,
        set: {
          userId: ctx.user.id,
          p256dh: input.keys.p256dh,
          auth: input.keys.auth,
          updatedAt: new Date(),
        },
      });
    return { ok: true };
  },
);

/** This browser stops getting web push. */
export const unsubscribeFromPush = adminAction(
  z.object({ endpoint: z.url().max(2000) }).strict(),
  { write: true, area: "any" },
  async ({ endpoint }, ctx) => {
    const db = await getDb();
    await db
      .delete(pushSubscriptions)
      .where(
        and(
          eq(pushSubscriptions.agencyId, currentAgencyId()),
          eq(pushSubscriptions.userId, ctx.user.id),
          eq(pushSubscriptions.endpoint, endpoint),
        ),
      );
    return { ok: true };
  },
);

/** Which events this admin wants on their phone (users.notifyPrefs.admin). */
export const savePushPreferences = adminAction(
  z
    .object(
      Object.fromEntries(pushEvents.map((e) => [e, z.boolean()])) as Record<
        (typeof pushEvents)[number],
        z.ZodBoolean
      >,
    )
    .strict(),
  { write: true, area: "any" },
  async (choice, ctx) => {
    const db = await getDb();
    const [row] = await db
      .select({ prefs: users.notifyPrefs })
      .from(users)
      .where(eq(users.id, ctx.user.id));
    const admin = { ...(row?.prefs.admin ?? {}) };
    for (const e of pushEvents) admin[pushPrefKey(e)] = choice[e];
    await db
      .update(users)
      .set({ notifyPrefs: { ...(row?.prefs ?? {}), admin } })
      .where(eq(users.id, ctx.user.id));
    return choice;
  },
);
