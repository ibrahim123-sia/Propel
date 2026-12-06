import { describe, expect, it } from "vitest";
import { genericRecords, parseCsv, parseFeed } from "@/features/feeds/adapters";

const pf = `<?xml version="1.0" encoding="UTF-8"?>
<list last_update="2026-12-01 10:00:00" listing_count="2">
  <property last_update="2026-12-01 10:00:00">
    <reference_number>PF-1001</reference_number>
    <permit_number>71234567</permit_number>
    <offering_type>RS</offering_type>
    <property_type>AP</property_type>
    <price>2450000</price>
    <city>Dubai</city>
    <community>Dubai Marina</community>
    <sub_community>Marina Gate</sub_community>
    <property_name>Marina Gate 1</property_name>
    <title_en><![CDATA[Two-bed with a marina view]]></title_en>
    <description_en><![CDATA[Bright & high floor.]]></description_en>
    <size>1250</size>
    <bedroom>2</bedroom>
    <bathroom>3</bathroom>
    <agent><name>Layla Haddad</name><email>layla@agency.test</email></agent>
    <photo><url last_updated="x">https://cdn.test/1.jpg</url><url last_updated="x">https://cdn.test/2.jpg</url></photo>
  </property>
  <property>
    <reference_number>PF-1002</reference_number>
    <offering_type>RR</offering_type>
    <property_type>VH</property_type>
    <price><yearly>320000</yearly></price>
    <community>Arabian Ranches</community>
    <bedroom>studio</bedroom>
  </property>
</list>`;

describe("listing feed adapters", () => {
  it("reads Property Finder XML", () => {
    const { items, problems } = parseFeed(pf, {
      adapter: "property_finder",
      format: "xml",
      itemPath: null,
      mapping: {},
    });
    expect(problems).toEqual([]);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      ref: "PF-1001",
      locations: ["Marina Gate 1", "Marina Gate", "Dubai Marina", "Dubai"],
      values: {
        title: "Two-bed with a marina view",
        purpose: "sale",
        property_type: "Apartment",
        price: "2450000",
        beds: "2",
        baths: "3",
        size_sqft: "1250",
        permit_number: "71234567",
        agent: "layla@agency.test",
        photo_urls: "https://cdn.test/1.jpg\nhttps://cdn.test/2.jpg",
        description: "Bright & high floor.",
      },
    });
    expect(items[1]!.values).toMatchObject({
      purpose: "rent",
      property_type: "Villa",
      price: "320000",
      rent_period: "year",
      beds: "0",
    });
  });

  it("reads Bayut XML", () => {
    const xml = `<Properties><Property>
      <Property_Ref_No><![CDATA[BY-7]]></Property_Ref_No>
      <Property_purpose>Rent</Property_purpose>
      <Property_Type>Townhouse</Property_Type>
      <Locality>JVC</Locality><City>Dubai</City>
      <Property_Title>Corner townhouse</Property_Title>
      <Property_Size>180</Property_Size><Property_Size_Unit>SQM</Property_Size_Unit>
      <Bedrooms>3</Bedrooms><Price>150000</Price><Rent_Frequency>Monthly</Rent_Frequency>
      <Features><Feature>Pool</Feature><Feature>Gym</Feature></Features>
      <Images><Image>https://cdn.test/a.jpg</Image></Images>
    </Property></Properties>`;
    const { items } = parseFeed(xml, {
      adapter: "bayut",
      format: "xml",
      itemPath: null,
      mapping: {},
    });
    expect(items[0]).toMatchObject({
      ref: "BY-7",
      locations: ["JVC", "Dubai"],
      values: {
        purpose: "rent",
        rent_period: "month",
        size_sqm: "180",
        facilities: "Pool, Gym",
        photo_urls: "https://cdn.test/a.jpg",
      },
    });
  });

  it("maps any JSON or CSV export by its field names", () => {
    const json = JSON.stringify({
      data: {
        items: [
          { id: 9, headline: "Loft", kind: "Apartment", deal: "sale", money: { amount: 900000 } },
        ],
      },
    });
    const config = {
      adapter: "generic" as const,
      format: "json" as const,
      itemPath: "data.items",
      mapping: {
        reference: "id",
        title: "headline",
        property_type: "kind",
        purpose: "deal",
        price: "money.amount",
      },
    };
    expect(genericRecords(json, "json", "data.items").keys).toContain("money.amount");
    expect(parseFeed(json, config).items[0]).toMatchObject({
      ref: "9",
      values: { title: "Loft", property_type: "Apartment", purpose: "sale", price: "900000" },
    });
    const csv = 'Ref,Title,Price\nC-1,"Villa, sea view",5000000\n';
    expect(parseCsv(csv)).toEqual([
      ["Ref", "Title", "Price"],
      ["C-1", "Villa, sea view", "5000000"],
    ]);
    const parsed = parseFeed(csv, {
      ...config,
      format: "csv",
      itemPath: null,
      mapping: { reference: "Ref", title: "Title", price: "Price" },
    });
    expect(parsed.items[0]).toMatchObject({ ref: "C-1", values: { title: "Villa, sea view" } });
  });

  it("says why a file gives no listings", () => {
    expect(
      parseFeed("<list></list>", {
        adapter: "property_finder",
        format: "xml",
        itemPath: null,
        mapping: {},
      }).problems[0],
    ).toMatch(/No <property>/);
    expect(() =>
      parseFeed("{nope", { adapter: "generic", format: "json", itemPath: null, mapping: {} }),
    ).toThrow(/not valid JSON/);
  });
});

describe("export feeds", () => {
  it("are read back by the import adapters", async () => {
    const { bayutXml, propertyFinderXml } = await import("@/features/feeds/export");
    const listing = {
      reference: "HD-1396",
      title: "Two-bed <with> view & pool",
      purpose: "rent" as const,
      completion: "ready" as const,
      type: "Apartment",
      city: "Dubai",
      community: "Dubai Marina",
      subCommunity: "Marina Gate",
      building: "Marina Gate 1",
      price: 180000,
      currency: "AED",
      pricePeriod: "year" as const,
      beds: 2,
      baths: 2,
      sizeSqft: 1250,
      furnishing: "Furnished",
      descriptionHtml: "<p>Bright.</p><p>High floor.</p>",
      permit: "7123",
      agentName: "Layla",
      agentEmail: "layla@agency.test",
      agentPhone: "+971500000000",
      photos: ["https://site.test/media/a.jpg"],
      url: "https://site.test/property/x",
      updatedAt: "2026-12-01T00:00:00.000Z",
    };
    const config = { format: "xml" as const, itemPath: null, mapping: {} };
    const pf = parseFeed(propertyFinderXml([listing]), { ...config, adapter: "property_finder" });
    expect(pf.items[0]).toMatchObject({
      ref: "HD-1396",
      values: {
        title: "Two-bed <with> view & pool",
        purpose: "rent",
        price: "180000",
        rent_period: "year",
        permit_number: "7123",
        photo_urls: "https://site.test/media/a.jpg",
        description: "Bright.\nHigh floor.",
      },
    });
    const by = parseFeed(bayutXml([listing]), { ...config, adapter: "bayut" });
    expect(by.items[0]).toMatchObject({
      ref: "HD-1396",
      locations: ["Marina Gate 1", "Marina Gate", "Dubai Marina", "Dubai"],
      values: { purpose: "rent", beds: "2", size_sqft: "1250" },
    });
  }, 30_000);
});
