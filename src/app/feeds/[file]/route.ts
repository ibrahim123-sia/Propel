import { bayutXml, exportListings, propertyFinderXml } from "@/features/feeds/export";

/**
 * Export feeds portals pull listings from (Phase 6): /feeds/property-finder.xml and
 * /feeds/bayut.xml. Live listings only, the same facts the website shows.
 */
export async function GET(_request: Request, ctx: { params: Promise<{ file: string }> }) {
  const { file } = await ctx.params;
  const build =
    file === "property-finder.xml" ? propertyFinderXml : file === "bayut.xml" ? bayutXml : null;
  if (!build) return new Response("Not found", { status: 404 });
  return new Response(build(await exportListings()), {
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, max-age=900",
    },
  });
}
