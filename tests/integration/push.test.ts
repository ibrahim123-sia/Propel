import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/db/client";
import { users } from "@/db/schema/auth";
import { pushSubscriptions } from "@/db/schema/system";
import { notifyAdminsByPush, pushPrefKey } from "@/features/notifications/push";
import { resetEnvCache } from "@/lib/env";
import { newId } from "@/lib/ids";
import { truncate } from "../helpers/db";

const send = vi.fn();
vi.mock("web-push", () => ({
  default: { setVapidDetails: () => undefined, sendNotification: (...a: unknown[]) => send(...a) },
}));

async function admin(email: string, wants: boolean, readOnly = false) {
  const db = await getDb();
  const id = newId();
  await db.insert(users).values({
    id,
    name: email,
    email,
    role: "admin",
    readOnly,
    notifyPrefs: { admin: { [pushPrefKey("newLead")]: wants } },
  });
  await db.insert(pushSubscriptions).values({
    userId: id,
    endpoint: `https://push.example/${id}`,
    p256dh: "key",
    auth: "auth",
  });
  return id;
}

describe("web push to admins", () => {
  beforeEach(async () => {
    await truncate("push_subscriptions", "users");
    send.mockReset();
    process.env.WEB_PUSH_PUBLIC_KEY = "public";
    process.env.WEB_PUSH_PRIVATE_KEY = "private";
    resetEnvCache();
  });
  afterEach(() => {
    delete process.env.WEB_PUSH_PUBLIC_KEY;
    delete process.env.WEB_PUSH_PRIVATE_KEY;
    resetEnvCache();
  });

  it("reaches only admins who chose the event, never the demo viewer", async () => {
    await admin("owner@agency.example", true);
    await admin("quiet@agency.example", false);
    await admin("viewer@demo.propel", true, true);
    const db = await getDb();
    const message = { title: "New lead: Sara", body: "Website form", url: "/admin/leads/1" };
    expect(await notifyAdminsByPush(db, "newLead", message)).toBe(1);
    expect(send).toHaveBeenCalledTimes(1);
    expect(JSON.parse(send.mock.calls[0]![1] as string)).toEqual(message);
  });

  it("drops a subscription the browser no longer has, and is off without keys", async () => {
    await admin("owner@agency.example", true);
    const db = await getDb();
    send.mockRejectedValueOnce(Object.assign(new Error("gone"), { statusCode: 410 }));
    expect(await notifyAdminsByPush(db, "newLead", { title: "x", body: "", url: "/admin" })).toBe(
      0,
    );
    expect(await db.select().from(pushSubscriptions)).toHaveLength(0);

    delete process.env.WEB_PUSH_PRIVATE_KEY;
    resetEnvCache();
    await admin("second@agency.example", true);
    expect(await notifyAdminsByPush(db, "newLead", { title: "x", body: "", url: "/admin" })).toBe(
      0,
    );
    expect(send).toHaveBeenCalledTimes(1);
  });
});
