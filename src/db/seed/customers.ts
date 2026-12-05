import { and, eq, inArray } from "drizzle-orm";
import type { Db } from "../client";
import { users } from "../schema/auth";
import { contacts, leads, viewings } from "../schema/crm";
import { manageTokenFor, manageTokenHash } from "@/features/viewings/book";
import { compareSets, customerPreferences, savedLists, savedSearches } from "../schema/customer";
import { properties } from "../schema/properties";
import { createAuth } from "@/lib/auth/config";
import { saveHome } from "@/features/account/store";
import { filtersToStored, polygonOf } from "@/features/account/searches";
import { parseSearch } from "@/features/search/params";
import { newId } from "@/lib/ids";
import type { WorkingHours } from "../schema/people";
import { zonedDate, zonedTime } from "@/features/viewings/slots";
import type { SeedPreset } from "./types";

/**
 * Demo customers (16 §1 "3 demo customers with saved homes, saved searches and past tours"),
 * fictional people with sign-in passwords printed once by the seed command.
 */
export async function seedCustomers(
  db: Db,
  input: {
    now: Date;
    /** The agency's time zone and hours: past tours were at 11:00 on a working day. */
    timeZone?: string;
    workingHours?: WorkingHours;
    customers: SeedPreset["customers"];
    passwords?: Record<string, string>;
    generatePassword: () => string;
  },
): Promise<Array<{ email: string; password: string }>> {
  const auth = createAuth(db, { nextCookies: false });
  const ctx = await auth.$context;
  const live = await db
    .select({ id: properties.id, purpose: properties.purpose })
    .from(properties)
    .where(and(inArray(properties.status, ["available", "reserved", "under_offer"])))
    .orderBy(properties.reference);
  const sale = live.filter((p) => p.purpose === "sale").map((p) => p.id);
  const rent = live.filter((p) => p.purpose === "rent").map((p) => p.id);
  const out: Array<{ email: string; password: string }> = [];

  for (const [i, p] of input.customers.entries()) {
    const password = input.passwords?.[p.email] ?? input.generatePassword();
    const id = newId();
    await db.delete(users).where(eq(users.email, p.email));
    await db.insert(users).values({
      id,
      name: p.name,
      email: p.email,
      emailVerified: true,
      phone: p.phone,
      role: "customer",
      preferredContact: i === 0 ? "whatsapp" : "email",
    });
    await ctx.internalAdapter.linkAccount({
      userId: id,
      providerId: "credential",
      accountId: id,
      password: await ctx.password.hash(password),
    });
    await db.insert(customerPreferences).values({ userId: id });

    // Saved homes in "Saved" and, for the first customer, a list of their own.
    const picks = (i === 1 ? rent : sale).slice(i * 3, i * 3 + 4);
    for (const propertyId of picks) await saveHome(db, id, { propertyId });
    if (i === 0 && sale[10]) {
      const [own] = await db
        .insert(savedLists)
        .values({ userId: id, name: "For my parents", sortOrder: 1 })
        .returning({ id: savedLists.id });
      await saveHome(db, id, { propertyId: sale[10], listId: own!.id });
    }

    const s = p.search;
    const f = parseSearch(new URLSearchParams(s.query));
    await db.insert(savedSearches).values({
      userId: id,
      name: s.name,
      filters: filtersToStored(f),
      polygon: polygonOf(f),
      alertFrequency: s.frequency,
      createdAt: new Date(input.now.getTime() - (i + 3) * 86_400_000),
    });

    if (i === 0 && sale.length > 2)
      await db.insert(compareSets).values({ userId: id, propertyIds: sale.slice(0, 3) });

    // A past tour (with feedback for the first customer), linked through their contact.
    const [contact] = await db
      .insert(contacts)
      .values({ name: p.name, email: p.email, phone: p.phone, userId: id })
      .returning({ id: contacts.id });
    const toured = picks[0];
    if (toured) {
      const at = pastTourTime(input.now, i + 2, input.timeZone, input.workingHours);
      at.setUTCHours(10, 0, 0, 0);
      // Like a booking on the site: the tour belongs to a lead and has its private link.
      const [lead] = await db
        .insert(leads)
        .values({
          contactId: contact!.id,
          type: i === 1 ? "tenant" : "buyer",
          source: "tour",
          sourceDetail: "booking",
          propertyIds: [toured],
          createdAt: new Date(at.getTime() - 3 * 86_400_000),
          lastActivityAt: at,
          firstResponseAt: new Date(at.getTime() - 3 * 86_400_000 + 20 * 60_000),
        })
        .returning({ id: leads.id });
      const viewingId = newId();
      await db.insert(viewings).values({
        id: viewingId,
        leadId: lead!.id,
        manageTokenHash: await manageTokenHash(await manageTokenFor(viewingId)),
        contactId: contact!.id,
        propertyId: toured,
        type: "in_person",
        startsAt: at,
        endsAt: new Date(at.getTime() + 30 * 60_000),
        status: "done",
        source: "site",
        ...(i === 0
          ? { feedbackRating: 4, feedbackText: "Lovely light; the kitchen is small." }
          : {}),
      });
    }
    out.push({ email: p.email, password });
  }
  return out;
}

/** 11:00 agency time `daysAgo` days back, moved earlier past days the office is closed. */
function pastTourTime(now: Date, daysAgo: number, timeZone = "UTC", hours?: WorkingHours): Date {
  const days = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
  const [y, m, d] = zonedDate(now, timeZone).split("-").map(Number);
  for (let back = daysAgo; back < daysAgo + 7; back++) {
    const date = new Date(Date.UTC(y!, m! - 1, d! - back));
    if (!hours || hours[days[date.getUTCDay()]!]?.length)
      return zonedTime(date.toISOString().slice(0, 10), 11 * 60, timeZone);
  }
  return new Date(now.getTime() - daysAgo * 86_400_000);
}
