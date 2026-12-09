import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { localDataRoot } from "@/lib/local-data";
import { getStorage } from "@/lib/storage";
import type { Picture } from "./images";
import havenDune from "./presets/photos/haven-dune.json";
import usDemo from "./presets/photos/us-demo.json";

/**
 * The demo's photo library: real photos chosen per listing, project and content page by
 * `pnpm photos:fetch` (scripts/demo/fetch-property-photos.ts). The manifest per preset is
 * committed; the files live outside the repository, in ~/.propel/seed-photos/library/<preset>/
 * on the machine that fetched them and under `seed-library/<preset>/` in the storage (the
 * demo's R2 bucket), where the nightly reset reads them. Without the files the seed draws its
 * placeholder scenes as before.
 */

/** What a photo shows; decides its place in the gallery and its alt text. */
export type Room =
  | "exterior"
  | "living"
  | "studio"
  | "dining"
  | "kitchen"
  | "bedroom"
  | "bedroom2"
  | "bathroom"
  | "view"
  | "balcony"
  | "terrace"
  | "pool"
  | "private_pool"
  | "gym"
  | "lobby"
  | "garden"
  | "beach"
  | "street"
  | "office"
  | "meeting"
  | "reception"
  | "pantry"
  | "retail"
  | "promenade"
  | "plot"
  /** Homes next to a plot (the cover of a plot when no photo of the land itself is good). */
  | "neighbourhood"
  | "porch"
  | "backyard"
  | "site";

export type LibraryShot = {
  room: Room;
  /** Path inside the library, e.g. "listings/studio-with-balcony-in-jvc/01-exterior.webp". */
  file: string;
  width: number;
  height: number;
  bytes: number;
  /** Average colour, the placeholder while the photo loads. */
  color: string;
  /** Alt text for site photos (listings and projects get theirs from the room). */
  alt?: string;
  source: "pixabay" | "pexels" | "unsplash" | "ai";
  photoId: string;
  photographer: string | null;
  photographerUrl: string | null;
  /** The photo's page at the source. */
  url: string;
  /** The search pool it came from (scripts/demo/fetch-property-photos.ts). */
  pool: string;
};

export type PhotoManifest = {
  preset: string;
  /** Listing key (slug of its title) -> photos in gallery order, the cover first. */
  listings: Record<string, LibraryShot[]>;
  /** Project key -> photos, the cover first. */
  projects: Record<string, LibraryShot[]>;
  /** "hero", "page:<image>", "post:<slug>", "guide:<location key>" (cover, then its photos). */
  site: Record<string, LibraryShot[]>;
};

export const manifests: Record<string, PhotoManifest> = {
  "haven-dune": havenDune as PhotoManifest,
  "us-demo": usDemo as PhotoManifest,
};

export const LIBRARY_PREFIX = "seed-library";

export function libraryDir(preset: string): string {
  return join(
    process.env.SEED_PHOTOS_DIR || join(localDataRoot(), "seed-photos"),
    "library",
    preset,
  );
}

export const storageKeyFor = (preset: string, file: string) =>
  `${LIBRARY_PREFIX}/${preset}/${file}`;

export type PhotoLibrary = {
  manifest: PhotoManifest;
  count: number;
  /** The photo's bytes, from the local library or else the storage. */
  read(shot: LibraryShot): Promise<Picture>;
};

/**
 * The library of a preset, or null when it has no manifest entries or its files cannot be
 * found (checked on the first listing photo).
 */
export async function loadPhotoLibrary(preset: string): Promise<PhotoLibrary | null> {
  const manifest = manifests[preset];
  if (!manifest) return null;
  const all = [manifest.listings, manifest.projects, manifest.site].flatMap((m) =>
    Object.values(m).flat(),
  );
  if (!all.length) return null;
  const dir = libraryDir(preset);
  const storage = await getStorage();
  const read = async (shot: LibraryShot): Promise<Picture> => {
    const local = join(dir, shot.file);
    const bytes = existsSync(local)
      ? new Uint8Array(await readFile(local))
      : await storage.getBytes(storageKeyFor(preset, shot.file));
    if (!bytes) throw new Error(`Photo library: ${shot.file} is missing`);
    return {
      bytes,
      mime: "image/webp",
      width: shot.width,
      height: shot.height,
      color: shot.color,
    };
  };
  try {
    await read(all[0]!);
  } catch {
    return null;
  }
  return { manifest, count: all.length, read };
}

const numberWords = ["Studio", "One", "Two", "Three", "Four", "Five", "Six", "Seven"];

/** "two-bed apartment", "studio apartment", "office". */
export function listingNoun(typeName: string, beds: number | null): string {
  const noun = typeName.toLowerCase();
  if (beds == null) return noun;
  if (beds === 0) return `studio ${noun}`;
  return `${(numberWords[beds] ?? String(beds)).toLowerCase()}-bed ${noun}`;
}

const article = (s: string) => (/^[aeiou]/i.test(s) ? `an ${s}` : `a ${s}`);
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Alt text of a listing photo: "Living room of a two-bed apartment in Dubai Marina". */
export function listingPhotoAlt(
  room: Room,
  listing: { noun: string; area: string; house: boolean },
): string {
  const a = `${article(listing.noun)} in ${listing.area}`;
  const building = `the building of ${a}`;
  const text: Record<Room, string> = {
    exterior: listing.house ? `Exterior of ${a}` : `Outside ${building}`,
    living: `Living room of ${a}`,
    studio: `Living and sleeping area of ${a}`,
    dining: `Dining area of ${a}`,
    kitchen: `Kitchen of ${a}`,
    bedroom: `Main bedroom of ${a}`,
    bedroom2: `Second bedroom of ${a}`,
    bathroom: `Bathroom of ${a}`,
    view: `View from ${a}`,
    balcony: `Balcony of ${a}`,
    terrace: `Private terrace of ${a}`,
    pool: `Residents' pool at ${building}`,
    private_pool: `Private pool of ${a}`,
    gym: `Residents' gym at ${building}`,
    lobby: `Lobby of ${building}`,
    garden: `Garden of ${a}`,
    beach: `Beach near ${a}`,
    street: `Street near ${a}`,
    office: `Inside ${a}`,
    meeting: `Meeting room of ${a}`,
    reception: `Reception of ${a}`,
    pantry: `Pantry of ${a}`,
    retail: `Inside ${a}`,
    promenade: `Waterfront walk near ${a}`,
    plot: capital(a),
    neighbourhood: `Homes next to ${a}`,
    porch: `Front porch of ${a}`,
    backyard: `Backyard of ${a}`,
    site: capital(a),
  };
  return text[room];
}

const projectLabels: Partial<Record<Room, string>> = {
  exterior: "The development",
  living: "Living room of a show home",
  kitchen: "Kitchen of a show home",
  bedroom: "Bedroom of a show home",
  bathroom: "Bathroom of a show home",
  pool: "Residents' pool",
  private_pool: "Private pool",
  gym: "Residents' gym",
  lobby: "Lobby",
  garden: "Gardens",
  street: "Community streets",
  view: "The view",
  terrace: "Terrace",
};

/** Alt text of a project photo: "Residents' pool at Marina Crest, Dubai Marina". */
export function projectPhotoAlt(room: Room, project: { name: string; area: string }): string {
  return `${projectLabels[room] ?? capital(room.replace("_", " "))} at ${project.name}, ${project.area}`;
}
