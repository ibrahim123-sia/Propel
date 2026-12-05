import { eq } from "drizzle-orm";
import { PageHeader } from "@/components/admin/page-header";
import { PushSettings } from "@/components/admin/push-settings";
import { getDb } from "@/db/client";
import { users } from "@/db/schema/auth";
import {
  pushConfigured,
  pushEventLabels,
  pushEvents,
  pushPrefKey,
} from "@/features/notifications/push";
import { requireAdminPage } from "@/lib/auth/guards";
import { env } from "@/lib/env";

export const metadata = { title: "Notifications" };
export const instant = false;

/** Each admin's own phone notifications (web push): which events, and this device on or off. */
export default async function AdminProfilePage() {
  const { user } = await requireAdminPage();
  const db = await getDb();
  const [row] = await db
    .select({ prefs: users.notifyPrefs })
    .from(users)
    .where(eq(users.id, user.id));
  const chosen = Object.fromEntries(
    pushEvents.map((e) => [e, Boolean(row?.prefs.admin?.[pushPrefKey(e)])]),
  ) as Record<(typeof pushEvents)[number], boolean>;
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader
        title="Notifications on your phone"
        description="Install the admin on your phone (Add to Home Screen), turn notifications on here, then choose what you want to hear about. Email and WhatsApp alerts stay as set in Settings -> Notifications."
      />
      <PushSettings
        configured={pushConfigured()}
        publicKey={env().WEB_PUSH_PUBLIC_KEY ?? ""}
        initial={chosen}
        labels={pushEventLabels}
        readOnly={user.readOnly}
      />
    </div>
  );
}
