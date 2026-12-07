import "server-only";
import { and, asc, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import { currentAgencyId } from "@/db/schema/_common";
import { pages } from "@/db/schema/cms";
import { areaGuides, faqs, menus, postCategories, posts, testimonials } from "@/db/schema/content";
import {
  badges,
  developers,
  facilities,
  locations,
  poiTypes,
  propertyTypes,
} from "@/db/schema/master-data";
import { media } from "@/db/schema/media";
import { paymentPlanSteps, paymentPlans } from "@/db/schema/payment-plans";
import { agents } from "@/db/schema/people";
import { projectUnitTypes, projects } from "@/db/schema/projects";
import { areaPriceStats } from "@/db/schema/stats";
import { loadSettings } from "@/features/settings/queries";
import { properties, propertyMedia } from "@/db/schema/properties";
import { pluralType } from "@/features/search/labels";
import { suggestSummaryLabel } from "@/features/payment-plans/schema";
import { bedsRange } from "@/features/projects/beds";
import { contentTranslations } from "@/db/schema/translations";
import {
  menuLabels,
  sectionTexts,
  translatable,
  type TranslatableType,
  type TranslationValues,
} from "./registry";

/** Website -> Translations: what can be picked, its English and what is translated so far. */

export type TranslationItem = { id: string; label: string; hint: string | null };

const agency = () => currentAgencyId();

/** Items of one kind, newest first, matching the search (at most 50). */
export async function translationItems(
  db: DbOrTx,
  type: TranslatableType,
  q: string,
  limit = 50,
): Promise<TranslationItem[]> {
  const like = `%${q.trim().replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
  const has = q.trim().length > 0;
  switch (type) {
    case "property":
      return (
        await db
          .select({ id: properties.id, title: properties.title, ref: properties.reference })
          .from(properties)
          .where(
            and(
              eq(properties.agencyId, agency()),
              isNull(properties.deletedAt),
              has
                ? or(ilike(properties.title, like), ilike(properties.reference, like))
                : undefined,
            ),
          )
          .orderBy(desc(properties.updatedAt))
          .limit(limit)
      ).map((r) => ({ id: r.id, label: r.title, hint: r.ref }));
    case "post":
      return (
        await db
          .select({ id: posts.id, title: posts.title, status: posts.status })
          .from(posts)
          .where(
            and(
              eq(posts.agencyId, agency()),
              isNull(posts.deletedAt),
              has ? ilike(posts.title, like) : undefined,
            ),
          )
          .orderBy(desc(posts.updatedAt))
          .limit(limit)
      ).map((r) => ({ id: r.id, label: r.title, hint: r.status }));
    case "area_guide":
      return (
        await db
          .select({ id: areaGuides.id, title: areaGuides.title, status: areaGuides.status })
          .from(areaGuides)
          .where(
            and(
              eq(areaGuides.agencyId, agency()),
              isNull(areaGuides.deletedAt),
              has ? ilike(areaGuides.title, like) : undefined,
            ),
          )
          .orderBy(desc(areaGuides.updatedAt))
          .limit(limit)
      ).map((r) => ({ id: r.id, label: r.title, hint: r.status }));
    case "faq":
      return (
        await db
          .select({ id: faqs.id, question: faqs.question, group: faqs.group })
          .from(faqs)
          .where(and(eq(faqs.agencyId, agency()), has ? ilike(faqs.question, like) : undefined))
          .orderBy(asc(faqs.group), asc(faqs.sortOrder))
          .limit(limit)
      ).map((r) => ({ id: r.id, label: r.question, hint: r.group }));
    case "menu":
      return (
        await db
          .select({ id: menus.id, title: menus.title, location: menus.location })
          .from(menus)
          .where(eq(menus.agencyId, agency()))
          .orderBy(asc(menus.location))
      ).map((r) => ({
        id: r.id,
        label: r.title || r.location.replace(/_/g, " "),
        hint: r.location.replace(/_/g, " "),
      }));
    case "page":
      return (
        await db
          .select({ id: pages.id, title: pages.title, slug: pages.slug })
          .from(pages)
          .where(
            and(
              eq(pages.agencyId, agency()),
              isNull(pages.deletedAt),
              has ? ilike(pages.title, like) : undefined,
            ),
          )
          .orderBy(desc(pages.updatedAt))
          .limit(limit)
      ).map((r) => ({ id: r.id, label: r.title, hint: `/${r.slug}` }));
    case "project":
      return (
        await db
          .select({ id: projects.id, name: projects.name, slug: projects.slug })
          .from(projects)
          .where(and(eq(projects.agencyId, agency()), has ? ilike(projects.name, like) : undefined))
          .orderBy(asc(projects.name))
          .limit(limit)
      ).map((r) => ({ id: r.id, label: r.name, hint: `/projects/${r.slug}` }));
    case "names":
      return [{ id: agency(), label: "Names", hint: "areas, types, facilities, badges, places" }];
  }
}

/**
 * The names the site shows from the agency's data, each by its English (what the "names"
 * glossary translates): areas, property types and their plurals, facilities, badges, kinds of
 * nearby places, short photo texts, agents' titles and reply times, payment plan labels, price
 * sources, and the site's own texts from Settings (description, opening hours, assistant).
 */
export async function englishNames(db: DbOrTx): Promise<Record<string, string>> {
  const a = agency();
  const [locs, types, facs, bdgs, kinds, alts, propAlts, people, plans, steps, sources] =
    await Promise.all([
      db.select({ v: locations.name }).from(locations).where(eq(locations.agencyId, a)),
      db.select({ v: propertyTypes.name }).from(propertyTypes).where(eq(propertyTypes.agencyId, a)),
      db.select({ v: facilities.name }).from(facilities).where(eq(facilities.agencyId, a)),
      db.select({ v: badges.name }).from(badges).where(eq(badges.agencyId, a)),
      db.select({ v: poiTypes.name }).from(poiTypes).where(eq(poiTypes.agencyId, a)),
      db
        .selectDistinct({ alt: media.alt, caption: media.caption })
        .from(media)
        .where(eq(media.agencyId, a)),
      db
        .selectDistinct({ alt: propertyMedia.alt, caption: propertyMedia.caption })
        .from(propertyMedia)
        .innerJoin(properties, eq(properties.id, propertyMedia.propertyId))
        .where(eq(properties.agencyId, a)),
      db
        .select({
          title: agents.title,
          reply: agents.replyTimeText,
          languages: agents.languages,
          bio: agents.bio,
        })
        .from(agents)
        .where(eq(agents.agencyId, a)),
      db
        .select({ name: paymentPlans.name, summary: paymentPlans.summaryLabel })
        .from(paymentPlans)
        .where(eq(paymentPlans.agencyId, a)),
      db
        .select({
          planId: paymentPlanSteps.paymentPlanId,
          stage: paymentPlanSteps.stage,
          percent: paymentPlanSteps.percent,
          label: paymentPlanSteps.label,
          timing: paymentPlanSteps.timingText,
        })
        .from(paymentPlanSteps)
        .where(eq(paymentPlanSteps.agencyId, a))
        .orderBy(asc(paymentPlanSteps.paymentPlanId), asc(paymentPlanSteps.sortOrder)),
      db
        .selectDistinct({ note: areaPriceStats.sourceNote })
        .from(areaPriceStats)
        .where(eq(areaPriceStats.agencyId, a)),
    ]);
  const [homes, projs, units, devs, quotes, cats] = await Promise.all([
    db
      .select({
        fee: properties.agencyFeeText,
        furnishing: properties.furnishing,
        ownership: properties.ownership,
        view: properties.view,
        handover: properties.handoverText,
      })
      .from(properties)
      .where(eq(properties.agencyId, a)),
    db
      .select({
        summary: projects.unitTypesSummary,
        highlights: projects.highlights,
        handover: projects.handoverText,
      })
      .from(projects)
      .where(eq(projects.agencyId, a)),
    db
      .select({
        v: projectUnitTypes.name,
        projectId: projectUnitTypes.projectId,
        beds: projectUnitTypes.beds,
      })
      .from(projectUnitTypes)
      .where(eq(projectUnitTypes.agencyId, a)),
    db.select({ v: developers.description }).from(developers).where(eq(developers.agencyId, a)),
    db
      .select({ quote: testimonials.quote, role: testimonials.roleText })
      .from(testimonials)
      .where(eq(testimonials.agencyId, a)),
    db
      .select({ name: postCategories.name, description: postCategories.description })
      .from(postCategories)
      .where(eq(postCategories.agencyId, a)),
  ]);
  const [general, contact, ai, website, market] = await Promise.all([
    loadSettings("general", db),
    loadSettings("contact", db),
    loadSettings("ai", db),
    loadSettings("website", db),
    loadSettings("market", db),
  ]);
  const out: Record<string, string> = {};
  const add = (v: string | null | undefined) => {
    const s = v?.trim();
    if (s && s.length <= 600) out[s] = s;
  };
  for (const r of [...locs, ...facs, ...bdgs, ...kinds]) add(r.v);
  for (const r of types) {
    add(r.v);
    add(pluralType(r.v));
  }
  for (const r of [...alts, ...propAlts]) {
    add(r.alt);
    add(r.caption);
  }
  for (const r of people) {
    add(r.title);
    add(r.reply);
    add(r.bio);
  }
  for (const r of plans) {
    add(r.name);
    add(r.summary);
  }
  for (const r of steps) {
    add(r.label);
    add(r.timing);
  }
  for (const r of sources) add(r.note);
  for (const r of homes) {
    for (const v of [r.fee, r.furnishing, r.ownership, r.handover, ...r.view]) add(v);
  }
  for (const r of projs) for (const v of [r.summary, r.handover, ...r.highlights]) add(v);
  for (const r of [...units, ...devs]) add(r.v);
  // Texts the site builds from the data: "Studio to 3 beds", "70/30 post-handover".
  const bedsByProject = Map.groupBy(units, (u) => u.projectId);
  for (const list of bedsByProject.values()) add(bedsRange(list.map((u) => u.beds)));
  for (const list of Map.groupBy(steps, (st) => st.planId).values())
    add(suggestSummaryLabel(list.map((st) => ({ ...st, timingText: st.timing }))));
  for (const r of quotes) {
    add(r.quote);
    add(r.role);
  }
  for (const r of cats) {
    add(r.name);
    add(r.description);
  }
  // Area guides: highlights and the facts box.
  const guides = await db
    .select({ highlights: areaGuides.highlights, stats: areaGuides.stats })
    .from(areaGuides)
    .where(and(eq(areaGuides.agencyId, a), isNull(areaGuides.deletedAt)));
  for (const g of guides) {
    for (const h of g.highlights) add(h);
    for (const st of g.stats) for (const v of [st.label, st.value, st.source]) add(v);
  }
  // Footer column titles and the links to the legal pages.
  const [menuTitles, pageTitles] = await Promise.all([
    db.select({ v: menus.title }).from(menus).where(eq(menus.agencyId, a)),
    db
      .select({ v: pages.title })
      .from(pages)
      .where(and(eq(pages.agencyId, a), isNull(pages.deletedAt))),
  ]);
  for (const r of [...menuTitles, ...pageTitles]) add(r.v);
  for (const v of [market.permit.label, ...market.ownershipTypes, ...market.furnishingOptions])
    add(v);
  for (const r of people) for (const v of r.languages) add(v);
  for (const v of [
    general.shortDescription,
    general.poweredBy.text,
    contact.openingHours,
    ai.assistantName,
    website.footer.text,
  ])
    add(v);
  return Object.fromEntries(Object.entries(out).sort(([x], [y]) => x.localeCompare(y)));
}

/** The item's English, field by field (what a translation replaces). Null when it is gone. */
export async function englishOf(
  db: DbOrTx,
  type: TranslatableType,
  id: string,
): Promise<TranslationValues | null> {
  const own = <T extends { agencyId: unknown; id: unknown }>(t: T) =>
    and(eq(t.agencyId as never, agency()), eq(t.id as never, id));
  switch (type) {
    case "property": {
      const [r] = await db
        .select({
          title: properties.title,
          descriptionHtml: properties.descriptionHtml,
          highlights: properties.highlights,
        })
        .from(properties)
        .where(own(properties));
      return r
        ? {
            title: r.title,
            descriptionHtml: r.descriptionHtml ?? "",
            highlights: r.highlights.join("\n"),
          }
        : null;
    }
    case "post": {
      const [r] = await db
        .select({ title: posts.title, excerpt: posts.excerpt, bodyHtml: posts.bodyHtml })
        .from(posts)
        .where(own(posts));
      return r ? { title: r.title, excerpt: r.excerpt ?? "", bodyHtml: r.bodyHtml ?? "" } : null;
    }
    case "area_guide": {
      const [r] = await db
        .select({ title: areaGuides.title, intro: areaGuides.intro, bodyHtml: areaGuides.bodyHtml })
        .from(areaGuides)
        .where(own(areaGuides));
      return r ? { title: r.title, intro: r.intro ?? "", bodyHtml: r.bodyHtml ?? "" } : null;
    }
    case "faq": {
      const [r] = await db
        .select({ question: faqs.question, answerHtml: faqs.answerHtml })
        .from(faqs)
        .where(own(faqs));
      return r ? { question: r.question, answerHtml: r.answerHtml } : null;
    }
    case "menu": {
      const [r] = await db.select({ items: menus.items }).from(menus).where(own(menus));
      return r ? { labels: menuLabels(r.items) } : null;
    }
    case "page": {
      const [r] = await db
        .select({ title: pages.title, sections: pages.sections })
        .from(pages)
        .where(own(pages));
      return r ? { title: r.title, texts: sectionTexts(r.sections) } : null;
    }
    case "project": {
      const [r] = await db
        .select({ descriptionHtml: projects.descriptionHtml })
        .from(projects)
        .where(own(projects));
      return r ? { descriptionHtml: r.descriptionHtml ?? "" } : null;
    }
    case "names":
      return id === agency() ? { names: await englishNames(db) } : null;
  }
}

/** What is translated so far: language -> field -> value, with whether AI drafted it. */
export async function savedTranslations(
  db: DbOrTx,
  type: TranslatableType,
  id: string,
): Promise<Record<string, { values: TranslationValues; aiFields: string[] }>> {
  const rows = await db
    .select({
      locale: contentTranslations.locale,
      field: contentTranslations.field,
      value: contentTranslations.value,
      source: contentTranslations.source,
    })
    .from(contentTranslations)
    .where(
      and(
        eq(contentTranslations.agencyId, agency()),
        eq(contentTranslations.entityType, type),
        eq(contentTranslations.entityId, id),
      ),
    );
  const out: Record<string, { values: TranslationValues; aiFields: string[] }> = {};
  for (const r of rows) {
    const entry = (out[r.locale] ??= { values: {}, aiFields: [] });
    entry.values[r.field] = r.value;
    if (r.source === "ai") entry.aiFields.push(r.field);
  }
  return out;
}

/** Saves one language of one item: empty fields are removed (the English shows again). */
export async function writeTranslation(
  db: DbOrTx,
  input: {
    type: TranslatableType;
    id: string;
    locale: string;
    values: TranslationValues;
    aiFields: string[];
    actorId: string | null;
  },
): Promise<void> {
  const fields = translatable[input.type].fields;
  for (const [field, raw] of Object.entries(input.values)) {
    if (!(field in fields)) continue;
    const value =
      typeof raw === "string"
        ? raw.trim()
        : Object.fromEntries(Object.entries(raw).filter(([, v]) => v.trim()));
    const empty = typeof value === "string" ? !value : Object.keys(value).length === 0;
    const where = and(
      eq(contentTranslations.agencyId, agency()),
      eq(contentTranslations.entityType, input.type),
      eq(contentTranslations.entityId, input.id),
      eq(contentTranslations.locale, input.locale),
      eq(contentTranslations.field, field),
    );
    if (empty) {
      await db.delete(contentTranslations).where(where);
      continue;
    }
    const source = input.aiFields.includes(field) ? "ai" : "manual";
    await db
      .insert(contentTranslations)
      .values({
        entityType: input.type,
        entityId: input.id,
        locale: input.locale,
        field,
        value,
        source,
        createdBy: input.actorId,
        updatedBy: input.actorId,
      })
      .onConflictDoUpdate({
        target: [
          contentTranslations.entityType,
          contentTranslations.entityId,
          contentTranslations.locale,
          contentTranslations.field,
        ],
        set: { value, source, updatedBy: input.actorId, updatedAt: sql`now()` },
      });
  }
}
