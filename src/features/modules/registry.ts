/**
 * Whole features an agency can switch off (Settings -> Modules). A module that is off
 * disappears everywhere: admin menu and pages, public pages (404), menus, sitemap, search
 * filters and the assistants' tools. Its data is kept, so switching it back on restores it.
 * The website assistant, WhatsApp, the admin assistant and MCP keep their own switches in
 * Settings -> AI and Integrations.
 */
export const moduleKeys = [
  "offPlan",
  "rentals",
  "blog",
  "areaGuides",
  "campaigns",
  "compare",
  "mortgage",
  "roi",
  "accounts",
] as const;
export type ModuleKey = (typeof moduleKeys)[number];
export type Modules = Record<ModuleKey, boolean>;

export type ModuleInfo = {
  label: string;
  description: string;
  /** Public paths (and everything under them) that answer 404 when the module is off. */
  publicPaths: string[];
  /** Admin paths hidden from the menu and refused when the module is off. */
  adminPaths: string[];
  /** Website and WhatsApp assistant tools that go away with the module. */
  assistantTools: string[];
  /** Admin assistant tools that go away with the module. */
  adminTools: string[];
};

export const modules: Record<ModuleKey, ModuleInfo> = {
  offPlan: {
    label: "Off-plan and projects",
    description: "Off-plan listings, projects, developers and payment plans.",
    publicPaths: ["/off-plan", "/projects", "/developers"],
    adminPaths: ["/admin/projects", "/admin/setup/developers", "/admin/setup/payment-plans"],
    assistantTools: ["get_project"],
    adminTools: [],
  },
  rentals: {
    label: "Rentals",
    description: "Homes to rent: the Rent pages, rent filters and rent prices.",
    publicPaths: ["/rent"],
    adminPaths: [],
    assistantTools: [],
    adminTools: [],
  },
  blog: {
    label: "Blog / insights",
    description: "The Insights pages and the blog editor.",
    publicPaths: ["/insights"],
    adminPaths: ["/admin/website/blog"],
    assistantTools: [],
    adminTools: ["draft_blog_post"],
  },
  areaGuides: {
    label: "Area guides and price trends",
    description: "Area guide pages and the price trend charts.",
    publicPaths: ["/areas"],
    adminPaths: ["/admin/website/area-guides"],
    assistantTools: ["area_info"],
    adminTools: [],
  },
  campaigns: {
    label: "Campaigns",
    description: "Tracking links, QR codes and the campaigns report.",
    publicPaths: ["/go"],
    adminPaths: ["/admin/campaigns"],
    assistantTools: [],
    adminTools: ["create_utm_link"],
  },
  compare: {
    label: "Compare",
    description: "Comparing homes side by side.",
    publicPaths: ["/tools/compare", "/account/compare"],
    adminPaths: [],
    assistantTools: ["compare"],
    adminTools: [],
  },
  mortgage: {
    label: "Mortgage calculator",
    description: "The mortgage calculator and its pre-approval form.",
    publicPaths: ["/tools/mortgage"],
    adminPaths: [],
    assistantTools: ["mortgage_estimate"],
    adminTools: [],
  },
  roi: {
    label: "ROI simulator",
    description: "Rental returns and the ROI report.",
    publicPaths: ["/tools/rental-returns"],
    adminPaths: [],
    assistantTools: ["rental_return"],
    adminTools: [],
  },
  accounts: {
    label: "Registered user accounts",
    description: "Sign-up, the account area, saved homes and searches, and alerts.",
    publicPaths: ["/sign-up", "/account"],
    adminPaths: [],
    assistantTools: [],
    adminTools: [],
  },
};

const under = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

/** The module that owns a path and is switched off, or null. */
export function offModuleFor(path: string, on: Modules, admin = false): ModuleKey | null {
  for (const key of moduleKeys) {
    if (on[key]) continue;
    const paths = admin ? modules[key].adminPaths : modules[key].publicPaths;
    if (paths.some((p) => under(path, p))) return key;
  }
  return null;
}

/** Tool names to leave out for the modules that are off. */
export function offTools(on: Modules, which: "assistantTools" | "adminTools"): Set<string> {
  return new Set(moduleKeys.filter((k) => !on[k]).flatMap((k) => modules[k][which]));
}
