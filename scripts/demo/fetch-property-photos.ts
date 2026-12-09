import "../lib/env";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import sharp, { type OverlayOptions } from "sharp";
import {
  libraryDir,
  manifests,
  storageKeyFor,
  type LibraryShot,
  type PhotoManifest,
  type Room,
} from "../../src/db/seed/photo-library";
import { demoPresets } from "../../src/db/seed/presets";
import type { SeedPreset } from "../../src/db/seed/types";
import { slugify } from "../../src/lib/slug";
import { getStorage } from "../../src/lib/storage";
import { localDataPath } from "../lib/paths";

/**
 * `pnpm photos:fetch [--preset=haven-dune] [--dry-run] [--sheets=<dir>] [--upload]`
 *
 * Chooses real photos for the demo presets: every listing, project, the home hero, page images,
 * blog covers and area guides get their own photos, matched to the type, size and area, never
 * one photo twice. Source: the Pixabay API (PIXABAY_API_KEY; free to use, also commercially;
 * the site credits Pixabay in the footer and photographers are recorded in
 * docs/photo-credits.json). Each photo is downloaded once from its `largeImageURL` (1280 px
 * wide; Pixabay links are never used on the site), cropped to 3:2 and saved as 1280 px WebP
 * (quality 80) in the local library (~/.propel/seed-photos/library/<preset>/). The manifest
 * (src/db/seed/presets/photos/) records the choice for the seed.
 *
 * Idempotent: shots already in the manifest are kept unless their photo is on the block list
 * (scripts/demo/photo-blocklist.json, photos rejected by eye on the contact sheets: people,
 * logos, text, watermarks, wrong room); only missing ones are filled. Slots the search fills
 * badly take a photo chosen by eye, or are left out, in scripts/demo/photo-picks.json;
 * `--browse="<query>" --sheets=<dir>` shows any search's results with their ids for that.
 * --dry-run prints the plan and writes nothing except the local search cache (with --sheets:
 * previews of the new picks). --sheets writes contact sheets of every gallery for the review.
 * --upload copies the library files to the storage
 * (`seed-library/<preset>/`), skipping files already there: with STORAGE_DRIVER=r2 that is the
 * demo's bucket, which the nightly reset reads.
 */

const { values: args } = parseArgs({
  options: {
    preset: { type: "string", multiple: true },
    "dry-run": { type: "boolean", default: false },
    sheets: { type: "string" },
    upload: { type: "boolean", default: false },
    browse: { type: "string" },
    page: { type: "string" },
  },
});
const dryRun = args["dry-run"];
const presetKeys = args.preset?.length ? args.preset : Object.keys(manifests);
const ROOT = resolve(import.meta.dirname, "../..");
const BLOCKLIST = join(ROOT, "scripts/demo/photo-blocklist.json");
const PICKS = join(ROOT, "scripts/demo/photo-picks.json");
const CREDITS = join(ROOT, "docs/photo-credits.json");
const manifestPath = (preset: string) => join(ROOT, `src/db/seed/presets/photos/${preset}.json`);
const CACHE = localDataPath("seed-photos", "pixabay-cache");
/** Pixabay's image links expire after a day; its terms ask for caching up to 24 hours. */
const CACHE_HOURS = 20;

const WIDTH = 1280;
const HEIGHT = 853;

/// Search pools ------------------------------------------------------------------------------

type Pool = {
  /** Short, tag-like searches (Pixabay matches every word against the tags). */
  queries: string[];
  /**
   * One of the photo's first tags must match. Pixabay lists the main subject first; a match
   * further down ("bathroom" on a close-up of a soap dispenser) says little.
   */
  must: RegExp;
  /** Architectural renders are fine here (off-plan projects). */
  renders?: boolean;
  /** Older styles are fine here (US houses: craftsman, farmhouse, cottage). */
  traditional?: boolean;
  /** Tags that rule a photo out for this pool (wrong kind of pool, gym, building...). */
  avoid?: RegExp;
};

const pool = (queries: string[], must: RegExp, extra: Partial<Pool> = {}): Pool => ({
  queries,
  must,
  ...extra,
});
/** Famous single buildings and whole-city views: a listing's building must not be one. */
const LANDMARKS =
  /burj al arab|atlantis|ferris|wheel|museum|frame|cayan|mosque|hotel|burj khalifa|tallest|empire state|chrysler|eiffel|lotte|shanghai tower|willis|one world|aerial|bird's[- ]eye|drone|panorama|staircase|stairs|foyer|pylon|power line|electric|transmission/i;
/** Sports and public pools, pool toys and water close-ups: not a residents' pool. */
const SPORT_POOL =
  /olympic|competition|\brace\b|swimmers|athlet|\blanes?\b|\btire\b|float|inflatable|public|aqua ?park|water ?park|\bslide|indoor|\bspa\b|bath ?house|thermal|water surface|ripples?|underwater|robot|cleaner|caustics?|waves?\b|goggles|fins\b|sunglasses|ladder|cover|neon|fog|black and white/i;
/** Interiors: bright, current and tidy rooms, not moody, dated or cluttered ones. */
const ROOM_AVOID =
  /\b(dark|night|moody|candles?|candlelight|vintage|retro|antique|rustic|old|victorian|boudoir|bed chamber|floral|cluttered|desk|office|laptop|work|study|library|books?|bookshelf|hotel|hostel|empty room|renovation|construction)\b/i;
const TOWER = /dubai|marina|jumeirah|skyscraper|high[- ]?rise|tower/i;

const pools: Record<string, Pool> = {
  "ext-tower-water": pool(
    ["dubai marina towers", "dubai marina", "jumeirah beach residence", "dubai skyscrapers"],
    TOWER,
    { avoid: LANDMARKS },
  ),
  "ext-tower-city": pool(
    ["dubai skyscraper", "dubai residential tower", "business bay dubai", "dubai buildings"],
    TOWER,
    { avoid: LANDMARKS },
  ),
  "ext-tower-us": pool(
    ["austin downtown", "condo tower", "apartment tower"],
    /austin|condo|tower|high[- ]?rise|apartment/i,
    { avoid: new RegExp(`${LANDMARKS.source}|new york|manhattan|nyc|chicago`, "i") },
  ),
  "ext-midrise": pool(
    ["apartment building", "residential building", "modern apartments"],
    /apartment|residential|condo|balcon|housing|building/i,
    { avoid: /colou?rful|laundry|door|window|old town|historic|village/i },
  ),
  "ext-villa": pool(["modern villa", "luxury villa", "villa pool"], /villa|mansion/i, {
    avoid:
      /suburb|garage|craftsman|bungalow|cottage|interior|room|american|siding|front yard|driveway/i,
  }),
  "ext-townhouse": pool(
    ["modern townhouse", "modern terraced houses", "residential complex houses"],
    /townhouses?|town house|row houses?|terraced|townhomes?/i,
    {
      avoid:
        /colou?rful|wooden|village|rice|cottage|holiday homes|old town|historic|apartment|block|high-rise|balconies/i,
    },
  ),
  "ext-house-us": pool(
    ["craftsman house", "suburban house", "bungalow house"],
    /house|home|bungalow|cottage/i,
    { traditional: true, avoid: /interior|room|hut|shack/i },
  ),
  "ext-townhouse-us": pool(
    ["townhouses", "townhomes", "row houses"],
    /townhouse|townhome|town house|row house|houses|homes/i,
    { traditional: true, avoid: /colou?rful|interior|room/i },
  ),
  "ext-office": pool(
    ["office building", "business tower", "glass office building"],
    /office|business|building|tower|skyscraper/i,
    { avoid: /colou?rful|art\b|graffiti|reflection|abstract/i },
  ),
  "ext-retail": pool(
    ["shop front", "storefront", "shop window"],
    /storefront|shop ?front|shop window|retail|store|shop/i,
    {
      avoid:
        /bicycle|bike|repair|workshop|mechanic|bakery|food|fruit|market|fashion|clothes|closed|vintage|old|antique|bags|shoes/i,
    },
  ),
  "ext-offplan-tower": pool(
    ["skyscraper construction", "residential tower", "modern tower"],
    /tower|skyscraper|construction|high[- ]?rise|crane|residential/i,
    { renders: true, avoid: /aerial|panorama|night|historic|old|patina|black-and-white|orange/i },
  ),
  "ext-offplan-villa": pool(
    ["new houses", "villa architecture", "modern house architecture"],
    /villa|house|home|houses|architecture|residential/i,
    { renders: true, avoid: /interior|room|garage|suburb/i },
  ),
  studio: pool(
    ["studio apartment", "loft apartment", "small apartment"],
    /studio|apartment|loft/i,
    {
      avoid: ROOM_AVOID,
    },
  ),
  "living-compact": pool(
    ["small living room", "apartment living room", "cozy living room"],
    /living|lounge|sofa|couch/i,
    { avoid: ROOM_AVOID },
  ),
  living: pool(
    ["living room", "modern living room", "living room interior"],
    /living|sofa|couch/i,
    {
      avoid: ROOM_AVOID,
    },
  ),
  "living-luxury": pool(
    ["luxury living room", "luxury interior", "villa interior"],
    /living|lounge|sofa|couch|interior/i,
    { avoid: ROOM_AVOID },
  ),
  dining: pool(["dining room", "dining table"], /dining/i, {
    avoid: /food|meal|dinner|breakfast|wine|glass|plate|cutlery|candle|restaurant|dark/i,
  }),
  "dining-luxury": pool(["luxury dining room", "elegant dining room"], /dining/i, {
    avoid: /food|meal|dinner|breakfast|wine|cutlery|candle|restaurant|dark|antique|vintage/i,
  }),
  "kitchen-compact": pool(["small kitchen", "apartment kitchen"], /kitchen/i, {
    avoid: /faucet|tap|sink|cooking|food|plants?|cactus|rustic|old|vintage|dark/i,
  }),
  kitchen: pool(["modern kitchen", "kitchen interior"], /kitchen/i, {
    avoid: /faucet|tap|sink|cooking|food|plants?|cactus|rustic|old|vintage|dark/i,
  }),
  "kitchen-luxury": pool(["luxury kitchen", "kitchen island"], /kitchen/i, {
    avoid: /faucet|tap|sink|cooking|food|rustic|old|vintage|wood|dark/i,
  }),
  bedroom: pool(["bedroom", "modern bedroom"], /bedroom|\bbed\b/i, {
    avoid: /laptop|coffee|breakfast|sheets|pillow|duvet|blanket|sleep|cat|dog|teddy|close|floral/i,
  }),
  bedroom2: pool(["bedroom interior", "bedroom design", "guest bedroom"], /bedroom|\bbed\b/i, {
    avoid:
      /laptop|coffee|breakfast|sheets|pillow|duvet|blanket|sleep|boudoir|bed chamber|antique|vintage|floral|guest room sign|teddy/i,
  }),
  "bedroom-luxury": pool(["luxury bedroom", "master bedroom"], /bedroom|\bbed\b/i, {
    avoid: /laptop|coffee|breakfast|sheets|duvet|sleep|antique|vintage|floral|hotel/i,
  }),
  bathroom: pool(["bathroom", "modern bathroom"], /bathroom|bath|shower/i, {
    avoid:
      /faucet|tap|soap|dispenser|towel|sink|close|jungle|plants|toothbrush|cosmetics|shower ?head|curtain|toilet paper|bottles|retro|vintage/i,
  }),
  "bathroom-luxury": pool(["luxury bathroom", "bathtub marble"], /bathroom|bathtub|bath\b/i, {
    avoid:
      /faucet|tap|soap|dispenser|towel|close|jungle|plants|cosmetics|candles?|petals|shower ?head|curtain|retro|vintage/i,
  }),
  balcony: pool(["balcony chairs", "balcony view", "apartment balcony"], /balcon|terrace/i, {
    avoid:
      /hundertwasser|flowers?|geranium|facade|façade|\bart\b|rain|wet|drops|plants|old|rattan|wicker|forest|clutter/i,
  }),
  terrace: pool(["rooftop terrace", "terrace lounge"], /terrace|rooftop|roof|patio|deck/i, {
    avoid: /steel|structure|construction|restaurant|bar|cafe/i,
  }),
  "view-sea": pool(["sea view balcony", "sea view", "ocean view"], /sea|ocean|beach|coast/i, {
    avoid: /bird|seagull|wave|surf|storm|rocks?|cliff|ship|boat/i,
  }),
  "view-marina": pool(
    ["dubai marina yachts", "dubai marina night", "dubai marina"],
    /marina|yacht|dubai/i,
    { avoid: /fishing|village|souk|madinat/i },
  ),
  "view-dubai": pool(
    ["dubai skyline", "burj khalifa view", "dubai downtown night"],
    /dubai|skyline|burj|downtown/i,
  ),
  "view-city": pool(["austin skyline", "austin texas", "city skyline"], /austin|skyline|city/i),
  "view-water": pool(
    ["dubai creek", "dubai canal", "dubai water canal"],
    /dubai|creek|canal|waterfront/i,
    { avoid: /souk|abra|boat|market|old|heritage/i },
  ),
  "view-golf": pool(["golf course landscape", "golf course"], /golf/i, {
    avoid: /ball|club|clubs|tee|hole|cup|putt|shoe|golfer|equipment|cart|flag/i,
  }),
  "view-park": pool(["city park", "park lawn trees"], /park/i, {
    avoid: /bench|grass blades|meadow|close|autumn|winter|snow|playground/i,
  }),
  "pool-building": pool(
    ["residential swimming pool", "apartment pool", "swimming pool"],
    /pool|swimming/i,
    { avoid: SPORT_POOL },
  ),
  "pool-rooftop": pool(["rooftop pool", "infinity pool"], /pool|swimming|infinity/i, {
    avoid: SPORT_POOL,
  }),
  "pool-villa": pool(["villa pool", "private pool"], /pool|swimming/i, {
    avoid: new RegExp(`${SPORT_POOL.source}|garden shed|above ground`, "i"),
  }),
  gym: pool(["gym interior", "fitness room", "treadmill gym"], /gym|fitness|treadmill/i, {
    avoid:
      /physio|therap|rehab|healing|boxing|yoga|crossfit|kettlebells?|dumbbells?|barbells?|weights?\b|plates?|bodybuild|muscle|close|balls?\b|figur|frog|\bbag\b/i,
  }),
  lobby: pool(["lobby", "hotel lobby", "apartment lobby"], /lobby|reception|entrance|foyer/i, {
    avoid: /dark|staircase|stairs|red carpet|church|museum|station|airport/i,
  }),
  garden: pool(
    ["garden furniture lawn", "patio garden", "backyard lawn"],
    /garden|patio|backyard|lawn|terrace/i,
    {
      avoid:
        /bird|birdhouse|mower|flowers?|blossom|close|macro|tools?|gnome|vegetable|tree|autumn|snow|rain/i,
    },
  ),
  beach: pool(["tropical beach", "beach palm trees", "white sand beach"], /beach|sand|shore/i, {
    avoid: /palm leaf|leaves|frond|close|shell|footprint|sunset|storm|rocks?/i,
  }),
  "street-villas": pool(
    ["residential street", "housing estate", "modern housing"],
    /street|road|houses|homes|residential|estate|housing/i,
    { avoid: /old town|historic|colou?rful|village|alley|cobble/i },
  ),
  "street-us": pool(
    ["suburban street", "neighborhood houses"],
    /street|road|houses|homes|neighbou?rhood|residential|suburb/i,
    { traditional: true },
  ),
  "office-open": pool(
    ["office interior", "open space office", "modern office space"],
    /office|workspace|workplace/i,
    {
      avoid:
        /laptop|computer|macbook|notebook|tablet|ipad|phone|keyboard|desk setup|coffee|close|dark|home office/i,
    },
  ),
  meeting: pool(["meeting room", "conference room"], /meeting|conference|boardroom/i, {
    avoid: /laptop|computer|notebook|phone|dark|close/i,
  }),
  reception: pool(["office reception", "reception desk", "office lobby"], /reception|lobby/i, {
    avoid: /hotel|dark|bell|sign/i,
  }),
  pantry: pool(["office kitchen", "kitchenette"], /kitchen|kitchenette|pantry/i, {
    avoid: /faucet|tap|sink|food|cooking|dark|rustic|old/i,
  }),
  retail: pool(
    ["empty store interior", "shop interior", "showroom interior"],
    /store|shop|retail|showroom|boutique/i,
    {
      avoid:
        /clothes|clothing|fashion|bags?|handbags?|shoes|cart|trolley|closed|food|grocery|supermarket|market|bakery|vintage|antique|toys?|books?|wine|pharmacy|products|shelves|cosmetic|brand|perfume|colou?rful|display|signs?/i,
    },
  ),
  promenade: pool(
    ["waterfront promenade", "canal walk", "dubai canal"],
    /promenade|waterfront|walkway|canal|boardwalk/i,
    { avoid: /mountains?|fjord|lake|cliff|forest|river ?walk/i },
  ),
  porch: pool(["front porch", "porch"], /porch|veranda/i, { traditional: true }),
  backyard: pool(["backyard", "patio deck"], /backyard|patio|yard|deck/i, {
    traditional: true,
    avoid: /bird|mower|close|tools?|snow|dog/i,
  }),
  "hero-villa": pool(["luxury villa pool", "villa swimming pool"], /villa|pool/i),
  "hero-house": pool(["house exterior", "family home"], /house|home/i, { traditional: true }),
  moving: pool(["moving boxes", "cardboard boxes"], /box|moving/i),
};

/** Area guide photos: the place itself, else the city around it. */
function areaPool(name: string, city: string): Pool {
  return pool([name, `${city} skyline`], /./, { traditional: true, avoid: LANDMARKS });
}

// Never: people or pets, text, logos and number plates, decorations, decay, close-ups and
// gadgets, or a picture that is not a photo. Pixabay's tags miss things, so every photo is
// also checked by eye.
const PEOPLE =
  /\b(man|men|woman|women|person|people|girl|girls|boy|boys|child|children|kid|kids|baby|toddler|couple|family|lady|ladies|guy|guys|businessman|businesswoman|worker|workers|employee|employees|colleagues|team|selfie|hand|hands|face|portrait|smiling|holding|wearing|crowd|tourist|tourists|dog|dogs|cat|cats|puppy|kitten|pet|pets|bride|groom|silhouette|human|model|female|male|legs?|feet|golfer)\b/i;
const TEXT =
  /\b(logo|logos|sign|signs|signage|text|neon|lettering|letters|poster|posters|billboard|brand|branding|advert|advertisement|banner|car|cars|truck|taxi|plate|plates|watermark|menu|price|quote|font|typography|apple|macbook|iphone|ipad|laptop|computer)\b/i;
const DECOR =
  /\b(christmas|xmas|halloween|easter|birthday|party|wedding|valentine|abandoned|ruin|ruins|derelict|lost place|messy|dirty|damaged|broken|demolition|restaurant|cafe|bar|nightclub|hospital|church|mosque|temple|museum|castle|palace|close-?up|closeup|macro|bokeh|teddy|toy)\b/i;
const FAKE =
  /\b(illustration|drawing|sketch|cartoon|miniature|lego|dollhouse|painting|collage|vector|clipart|background|wallpaper|texture|pattern|mockup|mock-up|frame|template|ai generated|generated|surreal|fantasy)\b/i;
/** Places a photo must not name: other countries' cities read as the wrong market. */
const ABROAD =
  /\b(shanghai|china|chinese|beijing|shenzhen|guangzhou|seoul|korea|hong ?kong|singapore|tokyo|japan|taipei|taiwan|bangkok|thailand|kuala lumpur|malaysia|vietnam|india|mumbai|london|paris|france|berlin|frankfurt|hamburg|magdeburg|germany|spain|mallorca|majorca|barcelona|madrid|benidorm|italy|venice|rome|milan|netherlands|amsterdam|rotterdam|poland|warsaw|prague|vienna|austria|budapest|switzerland|zurich|monaco|greece|croatia|portugal|lisbon|turkey|istanbul|russia|moscow|sydney|melbourne|australia|toronto|vancouver|canada|brazil|rio|mexico|panama|doha|qatar|europe|cyprus|protaras|bali|indonesia|helgoland|dusseldorf|düsseldorf|cologne|munich|scotland|england|ireland|norway|sweden|denmark|copenhagen|finland|iceland|africa|egypt|morocco|marrakech|tunisia|cuba|caribbean|cape town|kenya|philippines|manila|batumi|georgia|tbilisi|baku|azerbaijan|san antonio)\b/i;
const USA =
  /\b(usa|america|american|united states|new york|manhattan|nyc|chicago|miami|florida|las vegas|los angeles|california|san diego|san francisco|seattle|boston|hawaii)\b/i;
const GULF = /\b(dubai|uae|u a e|emirates|abu dhabi|arab|desert|mosque)\b/i;
const RENDER = /\b(render|rendering|3d|cgi|visuali[sz]ation)\b/i;
const OLD =
  /\b(old|vintage|retro|rustic|antique|cabin|log|barn|farmhouse|cottage|victorian|medieval|historic)\b/i;

// What each listing, project and page gets ----------------------------------------------

type Slot = { room: Room; pool: string };
type Target = {
  preset: string;
  section: "listings" | "projects" | "site";
  key: string;
  label: string;
  slots: Slot[];
  /** Alt text of site photos, per slot. */
  alts?: string[];
};

const s = (room: Room, poolKey: string): Slot => ({ room, pool: poolKey });

type Flavour = { tower: string; view: string; street: string };

function flavour(presetKey: string, loc: string): Flavour {
  if (presetKey === "us-demo") {
    const city = loc === "downtown" || loc === "soco";
    return {
      tower: loc === "downtown" ? "ext-tower-us" : "ext-midrise",
      view: city ? "view-city" : "view-park",
      street: "street-us",
    };
  }
  const tower: Record<string, string> = {
    marina: "ext-tower-water",
    jbr: "ext-tower-water",
    palm: "ext-tower-water",
    creek: "ext-tower-water",
    downtown: "ext-tower-city",
    bay: "ext-tower-city",
  };
  const view: Record<string, string> = {
    marina: "view-marina",
    jbr: "view-sea",
    palm: "view-sea",
    downtown: "view-dubai",
    bay: "view-dubai",
    creek: "view-water",
    hills: "view-golf",
    jvc: "view-park",
  };
  return {
    tower: tower[loc] ?? "ext-midrise",
    view: view[loc] ?? "view-dubai",
    street: "street-villas",
  };
}

function shapeOf(preset: SeedPreset, typeKey: string): string {
  const t = preset.propertyTypes.find((x) => x.key === typeKey);
  return (
    t?.shape ??
    { villa: "house", townhouse: "house", office: "commercial", shop: "shop", plot: "plot" }[
      typeKey
    ] ??
    "apartment"
  );
}

/** Rooms of a flat by size: small flats get small rooms, large ones large rooms. */
function flatRooms(beds: number, f: Flavour, offPlan: boolean): Slot[] {
  const outside = s("exterior", offPlan ? "ext-offplan-tower" : f.tower);
  const amenities = offPlan
    ? [s("pool", "pool-rooftop"), s("gym", "gym"), s("lobby", "lobby")]
    : [s("view", f.view), s("pool", "pool-building")];
  if (beds === 0)
    return [
      outside,
      s("studio", "studio"),
      s("kitchen", "kitchen-compact"),
      s("bathroom", "bathroom"),
      s("balcony", "balcony"),
      ...amenities,
      ...(offPlan ? [] : [s("gym", "gym")]),
    ];
  if (beds === 1)
    return [
      outside,
      s("living", "living-compact"),
      s("kitchen", "kitchen-compact"),
      s("bedroom", "bedroom"),
      s("bathroom", "bathroom"),
      ...amenities,
      ...(offPlan ? [] : [s("gym", "gym")]),
    ];
  return [
    outside,
    s("living", "living"),
    s("dining", "dining"),
    s("kitchen", "kitchen"),
    s("bedroom", beds >= 3 ? "bedroom-luxury" : "bedroom"),
    s("bedroom2", "bedroom2"),
    s("bathroom", "bathroom"),
    ...(beds >= 3 && !offPlan ? [s("balcony", "balcony")] : []),
    ...amenities,
  ];
}

function listingSlots(
  presetKey: string,
  preset: SeedPreset,
  spec: SeedPreset["listings"][number],
): Slot[] {
  const [, typeKey, loc, beds, , , , , extras] = spec;
  const f = flavour(presetKey, loc);
  const offPlan = Boolean(extras.project);
  const shape = shapeOf(preset, typeKey);
  // Pixabay has no usable photos of empty plots (machinery with brand names, car parks,
  // roads): a plot shows the homes next to it and the area's view.
  if (shape === "plot")
    return [
      s(
        "neighbourhood",
        presetKey === "us-demo" ? "ext-house-us" : loc === "jvc" ? "ext-midrise" : "ext-villa",
      ),
      s("view", f.view),
    ];
  if (shape === "shop")
    return [
      s("exterior", "ext-retail"),
      s("retail", "retail"),
      s("retail", "retail"),
      s("promenade", "promenade"),
      s("view", f.view),
    ];
  if (shape === "commercial")
    return [
      s("exterior", "ext-office"),
      s("office", "office-open"),
      s("office", "office-open"),
      s("meeting", "meeting"),
      s("reception", "reception"),
      s("pantry", "pantry"),
      s("lobby", "lobby"),
      s("view", f.view),
    ];
  if (typeKey === "penthouse")
    return [
      s("exterior", "ext-tower-city"),
      s("living", "living-luxury"),
      s("dining", "dining-luxury"),
      s("kitchen", "kitchen-luxury"),
      s("bedroom", "bedroom-luxury"),
      s("bedroom2", "bedroom2"),
      s("bathroom", "bathroom-luxury"),
      s("terrace", "terrace"),
      s("view", f.view),
      s("pool", "pool-rooftop"),
    ];
  if (shape === "house" && presetKey === "us-demo")
    return typeKey === "townhouse"
      ? [
          s("exterior", "ext-townhouse-us"),
          s("living", "living"),
          s("kitchen", "kitchen"),
          s("dining", "dining"),
          s("bedroom", "bedroom"),
          s("bedroom2", "bedroom2"),
          s("bathroom", "bathroom"),
          s("backyard", "backyard"),
        ]
      : [
          s("exterior", "ext-house-us"),
          s("porch", "porch"),
          s("living", "living"),
          s("kitchen", "kitchen"),
          s("dining", "dining"),
          s("bedroom", "bedroom"),
          s("bedroom2", "bedroom2"),
          s("bathroom", "bathroom"),
          s("backyard", "backyard"),
        ];
  if (typeKey === "townhouse")
    return [
      s("exterior", "ext-townhouse"),
      s("living", "living"),
      s("kitchen", "kitchen"),
      s("dining", "dining"),
      s("bedroom", "bedroom"),
      s("bedroom2", "bedroom2"),
      s("bathroom", "bathroom"),
      s("garden", "garden"),
      s("pool", "pool-building"),
    ];
  if (shape === "house")
    return [
      s("exterior", offPlan ? "ext-offplan-villa" : "ext-villa"),
      s("private_pool", "pool-villa"),
      s("living", "living-luxury"),
      s("dining", "dining-luxury"),
      s("kitchen", "kitchen-luxury"),
      s("bedroom", "bedroom-luxury"),
      s("bedroom2", "bedroom2"),
      s("bathroom", "bathroom-luxury"),
      s("garden", "garden"),
      offPlan ? s("street", f.street) : loc === "palm" ? s("beach", "beach") : s("view", f.view),
    ];
  return flatRooms(beds ?? 1, f, offPlan);
}

function targetsFor(presetKey: string): Target[] {
  const preset = demoPresets[presetKey as keyof typeof demoPresets] as SeedPreset;
  const out: Target[] = [];
  for (const spec of preset.listings)
    out.push({
      preset: presetKey,
      section: "listings",
      key: slugify(spec[7]),
      label: spec[7],
      slots: listingSlots(presetKey, preset, spec),
    });
  for (const p of preset.projects) {
    const unitType = preset.listings.find((l) => l[8].project === p.key)?.[1];
    const villas = p.units[0]!.beds >= 4;
    const f = flavour(presetKey, p.location);
    const slots: Slot[] = villas
      ? [
          s("exterior", "ext-offplan-villa"),
          s("street", f.street),
          s("private_pool", "pool-villa"),
          s("living", "living-luxury"),
          s("kitchen", "kitchen-luxury"),
          s("garden", "garden"),
        ]
      : unitType === "townhouse"
        ? [
            s("exterior", "ext-townhouse-us"),
            s("street", f.street),
            s("living", "living"),
            s("kitchen", "kitchen"),
            s("backyard", "backyard"),
          ]
        : [
            s("exterior", "ext-offplan-tower"),
            s("exterior", "ext-offplan-tower"),
            s("lobby", "lobby"),
            s("pool", "pool-rooftop"),
            s("gym", "gym"),
            s("living", "living"),
          ];
    out.push({ preset: presetKey, section: "projects", key: p.key, label: p.name, slots });
  }
  const us = presetKey === "us-demo";
  const site = (key: string, poolKey: string, alt: string) =>
    out.push({
      preset: presetKey,
      section: "site",
      key,
      label: key,
      slots: [s("site", poolKey)],
      alts: [alt],
    });
  site("hero", us ? "hero-house" : "hero-villa", us ? "A family home" : "A villa with a pool");
  site("page:living", "living-luxury", "A bright living room");
  site("page:villa", us ? "ext-house-us" : "ext-villa", "A house with a garden");
  site("page:tower", us ? "view-city" : "ext-tower-city", "Apartment buildings");
  const coverPool: Record<string, string> = {
    tower: "ext-tower-city",
    villa: us ? "ext-house-us" : "ext-villa",
    living: "living",
    bedroom: "bedroom",
    kitchen: "kitchen",
    pool: "pool-villa",
  };
  for (const p of preset.content?.posts ?? []) {
    const poolKey = /off-plan/i.test(p.title)
      ? "ext-offplan-tower"
      : /moving/i.test(p.title)
        ? "moving"
        : coverPool[p.cover]!;
    site(`post:${slugify(p.title)}`, poolKey, p.title);
  }
  const city = preset.locations.find((l) => l.level === "city")?.name ?? "";
  for (const g of preset.content?.guides ?? []) {
    const loc = preset.locations.find((l) => l.key === g.location)!;
    const area = `area:${loc.key}`;
    pools[area] ??= areaPool(loc.name, city);
    out.push({
      preset: presetKey,
      section: "site",
      key: `guide:${g.location}`,
      label: `Area guide: ${loc.name}`,
      slots: [
        s("site", area),
        ...g.photos.map((ph) =>
          s(
            "site",
            ph.picture === "tower"
              ? area
              : ph.picture === "villa"
                ? /townhouse/i.test(ph.caption)
                  ? "ext-townhouse"
                  : "ext-villa"
                : ph.picture === "pool"
                  ? /beach/i.test(ph.caption)
                    ? "pool-villa"
                    : "pool-rooftop"
                  : coverPool[ph.picture]!,
          ),
        ),
      ],
      alts: [loc.name, ...g.photos.map((ph) => ph.caption)],
    });
  }
  return out;
}

// Pixabay -----------------------------------------------------------------------------------

type Candidate = {
  id: number;
  pageURL: string;
  tags: string;
  previewURL: string;
  webformatURL: string;
  largeImageURL: string;
  imageWidth: number;
  imageHeight: number;
  user: string;
  user_id: number;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let requests = 0;

async function search(query: string, page: number): Promise<Candidate[]> {
  const file = join(
    CACHE,
    `${createHash("sha1").update(`${query}|${page}`).digest("hex").slice(0, 16)}.json`,
  );
  if (existsSync(file) && Date.now() - (await stat(file)).mtimeMs < CACHE_HOURS * 3_600_000)
    return JSON.parse(await readFile(file, "utf8")) as Candidate[];
  const key = process.env.PIXABAY_API_KEY;
  if (!key) throw new Error("Set PIXABAY_API_KEY (https://pixabay.com/api/docs/).");
  // "id:123" asks for one photo (a pick made by eye).
  const target = query.startsWith("id:")
    ? `&id=${encodeURIComponent(query.slice(3))}`
    : `&q=${encodeURIComponent(query)}&image_type=photo&orientation=horizontal&safesearch=true` +
      `&min_width=${WIDTH}&per_page=200&page=${page}`;
  const url = `https://pixabay.com/api/?key=${encodeURIComponent(key)}${target}`;
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(url, { signal: AbortSignal.timeout(60_000) }).catch(() => null);
    requests++;
    if (res?.ok) {
      const hits = ((await res.json()) as { hits: Candidate[] }).hits;
      await mkdir(CACHE, { recursive: true });
      await writeFile(file, JSON.stringify(hits));
      // About 100 requests a minute: slow down when the window is nearly used up.
      const left = Number(res.headers.get("x-ratelimit-remaining") ?? 100);
      const reset = Number(res.headers.get("x-ratelimit-reset") ?? 60);
      await sleep(left < 5 ? reset * 1000 : 700);
      return hits;
    }
    // Pixabay answers 400 for a page past the last one.
    if (res?.status === 400) return [];
    if (res?.status === 401 || res?.status === 403) throw new Error("Pixabay refused the API key.");
    await sleep(res?.status === 429 ? 60_000 : 5_000 * (attempt + 1));
  }
  console.warn(`[photos] no answer from Pixabay for "${query}"`);
  return [];
}

/** What the photo shows, as far as Pixabay knows: its tags and the words in its page name. */
const describe = (c: Candidate) =>
  `${c.tags} ${c.pageURL.replace(/^.*\/photos\//, "").replace(/[-/\d]+/g, " ")}`;

function acceptable(c: Candidate, p: Pool, preset: string): boolean {
  const text = describe(c);
  if (ABROAD.test(text) || (preset === "us-demo" ? GULF : USA).test(text)) return false;
  if (p.avoid?.test(text)) return false;
  const ratio = c.imageWidth / c.imageHeight;
  if (ratio < 1.3 || ratio > 1.95) return false;
  if (PEOPLE.test(text) || TEXT.test(text) || DECOR.test(text) || FAKE.test(text)) return false;
  if (!p.renders && RENDER.test(text)) return false;
  if (!p.traditional && OLD.test(text)) return false;
  return p.must.test(c.tags.split(",").slice(0, 4).join(","));
}

/** A pool's candidates in search order, interleaving its queries; more pages on demand. */
class PoolCursor {
  private list: Candidate[] = [];
  private pages = 0;
  private index = 0;
  constructor(
    private readonly p: Pool,
    private readonly preset: string,
  ) {}

  private async load(): Promise<boolean> {
    if (this.pages >= 2) return false;
    this.pages++;
    const results: Candidate[][] = [];
    for (const q of this.p.queries) results.push(await search(q, this.pages));
    const before = this.list.length;
    for (let i = 0; i < Math.max(0, ...results.map((r) => r.length)); i++)
      for (const r of results)
        if (r[i] && acceptable(r[i]!, this.p, this.preset)) this.list.push(r[i]!);
    return this.list.length > before;
  }

  async next(skip: (c: Candidate) => boolean): Promise<Candidate | null> {
    for (;;) {
      while (this.index < this.list.length) {
        const c = this.list[this.index++]!;
        if (!skip(c)) return c;
      }
      if (!(await this.load())) return null;
    }
  }
}

// Run ---------------------------------------------------------------------------------------

const blocklist = existsSync(BLOCKLIST)
  ? (JSON.parse(await readFile(BLOCKLIST, "utf8")) as { pixabay: Record<string, string> })
  : { pixabay: {} };
const blocked = (id: string) => id in blocklist.pixabay;

/** Contact sheets from Pixabay's small previews (640 px), 32 to a sheet, each labelled. */
async function previewSheets(
  items: Array<{ c: Candidate; label: string }>,
  out: string,
  prefix: string,
): Promise<void> {
  const dir = resolve(out);
  await mkdir(dir, { recursive: true });
  const TW = 360;
  const TH = 240;
  const L = 24;
  const COLS = 8;
  const PER = COLS * 4;
  const esc = (x: string) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  for (let p = 0; p * PER < items.length; p++) {
    const page = items.slice(p * PER, (p + 1) * PER);
    const layers: OverlayOptions[] = [];
    for (const [j, { c, label }] of page.entries()) {
      const x = (j % COLS) * TW;
      const y = Math.floor(j / COLS) * (TH + L);
      const res = await fetch(c.webformatURL, { signal: AbortSignal.timeout(60_000) });
      if (!res.ok) continue;
      layers.push({
        input: await sharp(new Uint8Array(await res.arrayBuffer()))
          .resize(TW - 6, TH, { fit: "cover" })
          .toBuffer(),
        top: y,
        left: x,
      });
      layers.push({
        input: Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="${TW}" height="${L}"><text x="2" y="17" font-family="Arial" font-size="14">${esc(label)}</text></svg>`,
        ),
        top: y + TH,
        left: x,
      });
    }
    await sharp({
      create: {
        width: COLS * TW,
        height: Math.ceil(page.length / COLS) * (TH + L),
        channels: 3,
        background: "#ffffff",
      },
    })
      .composite(layers)
      .jpeg({ quality: 72 })
      .toFile(join(dir, `${prefix}-${String(p + 1).padStart(2, "0")}.jpg`));
  }
  console.log(`[photos] ${items.length} previews in ${dir}`);
}

// --browse="<query>" [--page=N] --sheets=<dir>: any search's results as contact sheets with
// their ids, to choose picks by eye. Blocked photos and those with people or text tags are
// left out.
if (args.browse) {
  if (!args.sheets) throw new Error("--browse needs --sheets=<dir>");
  const results = (await search(args.browse, Number(args.page ?? 1))).filter(
    (c) => !blocked(String(c.id)) && !PEOPLE.test(describe(c)) && !TEXT.test(describe(c)),
  );
  await previewSheets(
    results.slice(0, 64).map((c) => ({ c, label: String(c.id) })),
    args.sheets,
    `browse-${slugify(args.browse)}-${args.page ?? 1}`,
  );
  process.exit(0);
}
/**
 * Picks made by eye (scripts/demo/photo-picks.json), for slots the search fills badly:
 * "<preset>/<section>/<key>/<slot index>" -> a Pixabay id, or null to leave the slot out.
 */
const picks = existsSync(PICKS)
  ? (JSON.parse(await readFile(PICKS, "utf8")) as { pixabay: Record<string, string | null> })
  : { pixabay: {} };

const allTargets = presetKeys.flatMap(targetsFor);
const current: Record<string, PhotoManifest> = Object.fromEntries(
  presetKeys.map((k) => [k, structuredClone(manifests[k]!)]),
);
const fileName = (t: Target, i: number, slot: Slot, id: string) =>
  `${t.section}/${t.key.replace(":", "-")}/${String(i + 1).padStart(2, "0")}-${slot.room.replace("_", "-")}-${id}.webp`;

// 1. Keep every shot already chosen for the same slot; their photos are taken.
const used = new Set<string>();
const kept = new Map<string, LibraryShot>();
for (const t of allTargets) {
  const old = current[t.preset]![t.section][t.key] ?? [];
  t.slots.forEach((slot, i) => {
    const prefix = fileName(t, i, slot, "").replace(/-\.webp$/, "-");
    const shot = old.find((x) => x.file.startsWith(prefix));
    const pin = picks.pixabay[`${t.preset}/${t.section}/${t.key}/${i}`];
    if (pin !== undefined && shot?.photoId !== pin) return;
    if (shot && shot.pool === slot.pool && !blocked(shot.photoId)) {
      kept.set(`${t.preset}/${t.section}/${t.key}/${i}`, shot);
      used.add(shot.photoId);
    }
  });
}
// Photos the other presets' manifests use are taken too, so no photo repeats across demos.
for (const [k, m] of Object.entries(manifests))
  if (!presetKeys.includes(k))
    for (const shot of [m.listings, m.projects, m.site].flatMap((x) => Object.values(x).flat()))
      used.add(shot.photoId);

// 2. Fill the rest from the pools.
const cursors = new Map<string, PoolCursor>();
const chosen = new Map<string, { slot: Slot; candidate: Candidate }>();
const missing: string[] = [];
let leftOut = 0;
for (const t of allTargets) {
  for (const [i, slot] of t.slots.entries()) {
    const id = `${t.preset}/${t.section}/${t.key}/${i}`;
    if (kept.has(id)) continue;
    const pin = picks.pixabay[id];
    if (pin === null) {
      leftOut++;
      continue;
    }
    if (pin !== undefined) {
      const c = (await search(`id:${pin}`, 1))[0];
      if (!c || used.has(pin)) missing.push(`${t.label} #${i + 1}: pick ${pin} not available`);
      else {
        used.add(pin);
        chosen.set(id, { slot, candidate: c });
      }
      continue;
    }
    const p = pools[slot.pool];
    if (!p) throw new Error(`Unknown pool ${slot.pool}`);
    const cursorKey = `${t.preset}:${slot.pool}`;
    if (!cursors.has(cursorKey)) cursors.set(cursorKey, new PoolCursor(p, t.preset));
    const c = await cursors
      .get(cursorKey)!
      .next((x) => used.has(String(x.id)) || blocked(String(x.id)));
    if (!c) {
      missing.push(`${t.label} #${i + 1} ${slot.room} (${slot.pool})`);
      continue;
    }
    used.add(String(c.id));
    chosen.set(id, { slot, candidate: c });
  }
}

console.log(
  `[photos] ${allTargets.length} galleries, ${kept.size} photos kept, ${chosen.size} new, ` +
    `${missing.length} without a match, ${leftOut} left out, ${requests} Pixabay requests`,
);
for (const m of missing) console.log(`  no match: ${m}`);
if (dryRun) {
  for (const t of allTargets) {
    console.log(`\n${t.preset}/${t.section}/${t.key} (${t.label})`);
    t.slots.forEach((slot, i) => {
      const id = `${t.preset}/${t.section}/${t.key}/${i}`;
      const k = kept.get(id);
      const c = chosen.get(id)?.candidate;
      console.log(
        `  ${String(i + 1).padStart(2)} ${slot.room.padEnd(12)} ${slot.pool.padEnd(18)} ` +
          (k ? `kept ${k.photoId}` : c ? `new ${c.id} "${c.tags}"` : "none"),
      );
    });
  }
  // With --sheets, contact sheets of the new picks from Pixabay's small previews, to review
  // them before anything is downloaded.
  if (args.sheets) {
    const items = allTargets.flatMap((t) =>
      t.slots.flatMap((slot, i) => {
        const c = chosen.get(`${t.preset}/${t.section}/${t.key}/${i}`)?.candidate;
        return c ? [{ c, label: `${t.key.slice(0, 22)} ${i + 1} ${slot.room} ${c.id}` }] : [];
      }),
    );
    await previewSheets(items, args.sheets, "preview");
  }
  console.log("\n[photos] dry run: nothing written.");
  process.exit(0);
}

// 3. Download and convert the new ones; write the manifests and credits.
async function download(c: Candidate, dest: string): Promise<{ bytes: number; color: string }> {
  let bytes: Buffer;
  if (existsSync(dest)) bytes = await readFile(dest);
  else {
    const res = await fetch(c.largeImageURL, { signal: AbortSignal.timeout(120_000) });
    if (!res.ok) throw new Error(`download ${c.id}: HTTP ${res.status}`);
    bytes = await sharp(new Uint8Array(await res.arrayBuffer()))
      .rotate()
      .resize({ width: WIDTH, height: HEIGHT, fit: "cover", position: "centre" })
      .webp({ quality: 80 })
      .toBuffer();
    await mkdir(dirname(dest), { recursive: true });
    await writeFile(dest, bytes);
  }
  // The placeholder colour: the photo shrunk to one pixel.
  const { data } = await sharp(bytes).resize(1, 1).removeAlpha().raw().toBuffer({
    resolveWithObject: true,
  });
  const color = `#${[...data.subarray(0, 3)].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  return { bytes: bytes.byteLength, color };
}

let downloaded = 0;
const failed: string[] = [];
// Four galleries at a time: Pixabay's image server answers slowly one by one.
const pending = [...allTargets];
async function worker() {
  for (let t = pending.shift(); t; t = pending.shift()) await saveGallery(t);
}
await Promise.all(Array.from({ length: 4 }, worker));
async function saveGallery(t: Target) {
  const shots: LibraryShot[] = [];
  for (const [i, slot] of t.slots.entries()) {
    const id = `${t.preset}/${t.section}/${t.key}/${i}`;
    const k = kept.get(id);
    if (k) {
      shots.push({ ...k, ...(t.alts?.[i] ? { alt: t.alts[i] } : {}) });
      continue;
    }
    const pick = chosen.get(id);
    if (!pick) continue;
    const c = pick.candidate;
    const file = fileName(t, i, slot, String(c.id));
    let saved: { bytes: number; color: string };
    try {
      saved = await download(c, join(libraryDir(t.preset), file));
    } catch (err) {
      failed.push(`${t.label} #${i + 1}: ${(err as Error).message}`);
      continue;
    }
    downloaded++;
    if (downloaded % 25 === 0) console.log(`[photos] ${downloaded} downloaded`);
    shots.push({
      room: slot.room,
      file,
      width: WIDTH,
      height: HEIGHT,
      bytes: saved.bytes,
      color: saved.color,
      ...(t.alts?.[i] ? { alt: t.alts[i] } : {}),
      source: "pixabay",
      photoId: String(c.id),
      photographer: c.user || null,
      photographerUrl: c.user ? `https://pixabay.com/users/${c.user}-${c.user_id}/` : null,
      url: c.pageURL,
      pool: slot.pool,
    });
  }
  current[t.preset]![t.section][t.key] = shots;
}
// Galleries were saved out of order: keep the manifest in the presets' order.
for (const k of presetKeys)
  for (const section of ["listings", "projects", "site"] as const) {
    const m = current[k]![section];
    current[k]![section] = Object.fromEntries(
      allTargets
        .filter((t) => t.preset === k && t.section === section && m[t.key])
        .map((t) => [t.key, m[t.key]!]),
    );
  }
for (const f of failed) console.warn(`[photos] failed: ${f}`);

for (const k of presetKeys) {
  const m = current[k]!;
  // Only galleries the preset still has.
  for (const section of ["listings", "projects", "site"] as const)
    for (const key of Object.keys(m[section]))
      if (!allTargets.some((t) => t.preset === k && t.section === section && t.key === key))
        delete m[section][key];
  await writeFile(manifestPath(k), `${JSON.stringify(m, null, 2)}\n`);
}
const credits = Object.entries({ ...manifests, ...current }).flatMap(([preset, m]) =>
  (["listings", "projects", "site"] as const).flatMap((section) =>
    Object.entries(m[section]).flatMap(([key, shots]) =>
      shots.map((shot) => ({
        preset,
        section,
        key,
        file: shot.file,
        room: shot.room,
        source: shot.source,
        photoId: shot.photoId,
        photographer: shot.photographer,
        photographerUrl: shot.photographerUrl,
        url: shot.url,
      })),
    ),
  ),
);
await writeFile(CREDITS, `${JSON.stringify(credits, null, 2)}\n`);
const total = Object.values(current)
  .flatMap((m) => [m.listings, m.projects, m.site].flatMap((x) => Object.values(x).flat()))
  .reduce((n, shot) => n + shot.bytes, 0);
console.log(
  `[photos] ${downloaded} downloaded; manifests and docs/photo-credits.json written ` +
    `(${credits.length} photos, ${(total / 1024 / 1024).toFixed(1)} MB in this run's presets)`,
);

// 4. Contact sheets for the review by eye.
if (args.sheets) {
  const dir = resolve(args.sheets);
  await mkdir(dir, { recursive: true });
  const TW = 300;
  const TH = 200;
  const LABEL = 28;
  const groups: Target[][] = [];
  for (let i = 0; i < allTargets.length; i += 4) groups.push(allTargets.slice(i, i + 4));
  const esc = (x: string) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  for (const [g, group] of groups.entries()) {
    const width = TW * 10;
    const height = group.length * (TH + LABEL * 2);
    const layers: OverlayOptions[] = [];
    for (const [row, t] of group.entries()) {
      const y = row * (TH + LABEL * 2);
      const shots = current[t.preset]![t.section][t.key] ?? [];
      layers.push({
        input: Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${LABEL}"><text x="6" y="20" font-family="Arial" font-size="18" font-weight="700">${esc(`${t.preset} ${t.label}`)}</text></svg>`,
        ),
        top: y,
        left: 0,
      });
      for (const [i, shot] of shots.entries()) {
        const thumb = await sharp(join(libraryDir(t.preset), shot.file))
          .resize(TW - 6, TH, { fit: "cover" })
          .toBuffer();
        layers.push({ input: thumb, top: y + LABEL, left: i * TW });
        layers.push({
          input: Buffer.from(
            `<svg xmlns="http://www.w3.org/2000/svg" width="${TW}" height="${LABEL}"><text x="2" y="18" font-family="Arial" font-size="15">${i + 1} ${shot.room} ${shot.photoId}</text></svg>`,
          ),
          top: y + LABEL + TH,
          left: i * TW,
        });
      }
    }
    await sharp({ create: { width, height, channels: 3, background: "#ffffff" } })
      .composite(layers)
      .jpeg({ quality: 70 })
      .toFile(join(dir, `sheet-${String(g + 1).padStart(2, "0")}.jpg`));
  }
  console.log(`[photos] ${groups.length} contact sheets in ${dir}`);
}

// 5. Upload to the storage (the demo's bucket with STORAGE_DRIVER=r2).
if (args.upload) {
  const storage = await getStorage();
  let put = 0;
  let skipped = 0;
  const queue = presetKeys.flatMap((k) =>
    [current[k]!.listings, current[k]!.projects, current[k]!.site]
      .flatMap((x) => Object.values(x).flat())
      .map((shot) => ({ preset: k, shot })),
  );
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) {
        const key = storageKeyFor(job.preset, job.shot.file);
        if (await storage.head(key)) {
          skipped++;
          continue;
        }
        const bytes = new Uint8Array(await readFile(join(libraryDir(job.preset), job.shot.file)));
        await storage.put(key, bytes, "image/webp");
        put++;
        if (put % 50 === 0) console.log(`[photos] ${put} uploaded`);
      }
    }),
  );
  console.log(`[photos] upload to ${storage.name}: ${put} new, ${skipped} already there`);
}
process.exit(0);
