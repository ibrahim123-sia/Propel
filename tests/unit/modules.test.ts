import { describe, expect, it } from "vitest";
import { withoutOffModules } from "@/features/menus/queries";
import type { SiteLink } from "@/features/menus/schema";
import { moduleKeys, offModuleFor, offTools, type Modules } from "@/features/modules/registry";
import { defaultsFor } from "@/features/settings/schema";

const allOn = Object.fromEntries(moduleKeys.map((k) => [k, true])) as Modules;

describe("modules (Settings -> Modules)", () => {
  it("are all on by default", () => {
    expect(defaultsFor("modules")).toEqual(allOn);
  });

  it("find the module that owns a path, only when it is off", () => {
    const off = { ...allOn, blog: false, offPlan: false };
    expect(offModuleFor("/insights", off)).toBe("blog");
    expect(offModuleFor("/insights/moving-guide", off)).toBe("blog");
    expect(offModuleFor("/projects/marina-crest", off)).toBe("offPlan");
    expect(offModuleFor("/insightful", off)).toBeNull();
    expect(offModuleFor("/buy", off)).toBeNull();
    expect(offModuleFor("/insights", allOn)).toBeNull();
    expect(offModuleFor("/admin/website/blog/123", off, true)).toBe("blog");
    expect(offModuleFor("/admin/website/pages", off, true)).toBeNull();
  });

  it("leave out the assistants' tools and the menu links of modules that are off", () => {
    const off = { ...allOn, mortgage: false, campaigns: false };
    expect([...offTools(off, "assistantTools")]).toEqual(["mortgage_estimate"]);
    expect([...offTools(off, "adminTools")]).toEqual(["create_utm_link"]);
    const link = (href: string, children: SiteLink[] = []): SiteLink => ({
      label: href,
      href,
      newTab: false,
      children,
    });
    expect(
      withoutOffModules(
        [
          link("/buy"),
          link("/tools", [link("/tools/mortgage"), link("/tools/compare")]),
          link("https://x.example/tools/mortgage"),
        ],
        off,
      ).map((l) => [l.href, l.children.map((c) => c.href)]),
    ).toEqual([
      ["/buy", []],
      ["/tools", ["/tools/compare"]],
      ["https://x.example/tools/mortgage", []],
    ]);
  });
});
