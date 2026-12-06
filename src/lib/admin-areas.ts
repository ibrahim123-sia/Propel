import type { AdminArea } from "./permissions";

/**
 * Which part of the admin a path belongs to (roles, 03): the most specific prefix wins.
 * Pages check it through requireAdminPage(); the menu hides what a role cannot open.
 */
const prefixes: Array<[string, AdminArea]> = [
  ["/admin/settings/users", "admin"],
  ["/admin/settings/security", "admin"],
  ["/admin/settings/integrations", "admin"],
  ["/admin/settings/audit", "admin"],
  ["/admin/settings", "settings"],
  ["/admin/setup", "setup"],
  ["/admin/reports", "reports"],
  ["/admin/website", "website"],
  ["/admin/campaigns", "website"],
  ["/admin/media", "media"],
  ["/admin/properties", "listings"],
  ["/admin/projects", "listings"],
  ["/admin/inbox", "crm"],
  ["/admin/leads", "crm"],
  ["/admin/contacts", "crm"],
  ["/admin/viewings", "crm"],
  ["/admin/profile", "any"],
];

export function areaForAdminPath(path: string): AdminArea {
  const clean = path.split(/[?#]/)[0]!;
  let best: [string, AdminArea] | null = null;
  for (const entry of prefixes)
    if (clean === entry[0] || clean.startsWith(`${entry[0]}/`))
      if (!best || entry[0].length > best[0].length) best = entry;
  // The dashboard itself: each role is sent to its own start page from there.
  return best?.[1] ?? "any";
}
