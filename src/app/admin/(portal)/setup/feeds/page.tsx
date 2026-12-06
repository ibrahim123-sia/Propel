import { asc, desc, eq } from "drizzle-orm";
import { PageHeader } from "@/components/admin/page-header";
import { FeedsManager } from "@/components/admin/feeds/feeds-manager";
import { getDb } from "@/db/client";
import { currentAgencyId } from "@/db/schema/_common";
import { listingFeeds } from "@/db/schema/feeds";
import { agents } from "@/db/schema/people";
import { csvFields } from "@/features/properties/csv";
import { siteOrigin } from "@/features/site/url";
import { requireAdminPage } from "@/lib/auth/guards";

export const metadata = { title: "Listing feeds" };
export const instant = false;

export default async function FeedsPage() {
  const { user } = await requireAdminPage();
  const db = await getDb();
  const [feeds, agentRows] = await Promise.all([
    db
      .select()
      .from(listingFeeds)
      .where(eq(listingFeeds.agencyId, currentAgencyId()))
      .orderBy(desc(listingFeeds.createdAt)),
    db
      .select({ id: agents.id, name: agents.name })
      .from(agents)
      .where(eq(agents.agencyId, currentAgencyId()))
      .orderBy(asc(agents.name)),
  ]);
  const origin = siteOrigin();
  return (
    <>
      <PageHeader
        title="Listing feeds"
        description="Import listings from Property Finder, Bayut or any portal or CRM export, and give portals a feed of your live listings."
        breadcrumb={[{ label: "Setup" }, { label: "Listing feeds" }]}
      />
      <FeedsManager
        readOnly={user.readOnly}
        agents={agentRows}
        fields={csvFields
          .filter((f) => f.importable)
          .map((f) => ({ key: f.key, label: f.label, required: Boolean(f.required) }))}
        exportUrls={[
          { label: "Property Finder", url: `${origin}/feeds/property-finder.xml` },
          { label: "Bayut / dubizzle", url: `${origin}/feeds/bayut.xml` },
        ]}
        feeds={feeds.map((f) => ({
          id: f.id,
          name: f.name,
          adapter: f.adapter,
          format: f.format,
          sourceUrl: f.sourceUrl ?? "",
          itemPath: f.itemPath ?? "",
          mapping: f.mapping,
          schedule: f.schedule,
          offMarketMissing: f.offMarketMissing,
          defaultAgentId: f.defaultAgentId,
          publishNew: f.publishNew,
          isActive: f.isActive,
          lastSyncAt: f.lastSyncAt?.toISOString() ?? null,
          lastStatus: f.lastStatus,
        }))}
      />
    </>
  );
}
