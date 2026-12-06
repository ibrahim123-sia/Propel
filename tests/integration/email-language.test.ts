import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { users } from "@/db/schema/auth";
import { contacts } from "@/db/schema/crm";
import { emailLog } from "@/db/schema/system";
import { sendTemplate } from "@/features/leads/process";
import { recipientLocale } from "@/features/messages/locale";
import { sendPasswordResetEmail } from "@/lib/auth/emails";
import { newId } from "@/lib/ids";
import { truncate } from "../helpers/db";

describe("customer emails in the customer's language", () => {
  beforeEach(async () => {
    await truncate("email_log", "job_runs", "contacts", "message_templates", "settings");
  });

  it("writes to a contact in their language and to the team in English", async () => {
    const db = await getDb();
    await db.insert(contacts).values([
      { name: "Layla", email: "layla@example.com", preferredLanguage: "ar" },
      { name: "Hans", email: "hans@example.com", preferredLanguage: "de-DE" },
      { name: "Sam", email: "sam@example.com" },
    ]);
    expect(await recipientLocale(db, "LAYLA@example.com")).toBe("ar");
    expect(await recipientLocale(db, "hans@example.com")).toBe("de");
    expect(await recipientLocale(db, "sam@example.com")).toBe("en");

    const vars = {
      name: "Layla",
      what: "HD-1",
      when: "Mon 10:00",
      agencyTime: "",
      how: "",
      agent: "Sara",
      agency: "Haven",
      manageUrl: "https://x.test/v",
    };
    await sendTemplate(
      db,
      "viewing.confirmed",
      ["layla@example.com", "hans@example.com", "sam@example.com"],
      vars,
      "https://x.test/v",
      { type: "viewing", id: newId() },
    );
    const sent = await db.select().from(emailLog);
    const to = (a: string) => sent.find((m) => m.to === a)!;
    expect(to("layla@example.com").subject).toBe("تم حجز معاينتك: Mon 10:00");
    expect(to("layla@example.com").html).toContain('dir="rtl"');
    expect(to("hans@example.com").subject).toBe("Ihre Besichtigung ist gebucht: Mon 10:00");
    expect(to("sam@example.com").subject).toBe("Your viewing is booked: Mon 10:00");

    // An internal email stays English whoever it goes to.
    await sendTemplate(
      db,
      "viewing.booked",
      ["layla@example.com"],
      { ...vars, phone: "", email: "", notes: "" },
      "https://x.test/l",
      { type: "viewing", id: newId() },
    );
    const [internal] = await db
      .select()
      .from(emailLog)
      .where(eq(emailLog.template, "viewing.booked"));
    expect(internal!.subject.startsWith("New viewing")).toBe(true);
  });

  it("sends the password email in the account's language", async () => {
    const db = await getDb();
    await truncate("users");
    await db.insert(users).values({
      id: newId(),
      name: "Олег",
      email: "oleg@example.com",
      emailVerified: true,
      language: "ru",
    });
    await sendPasswordResetEmail(db, {
      email: "oleg@example.com",
      name: "Олег",
      url: "https://x.test/r",
    });
    const [mail] = await db.select().from(emailLog).where(eq(emailLog.to, "oleg@example.com"));
    expect(mail!.subject).toBe("Сброс пароля");
    expect(mail!.html).toContain("Выбрать новый пароль");
  });
});
