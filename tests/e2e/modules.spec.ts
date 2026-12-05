import { expect, test } from "@playwright/test";
import { setSettings, signInAsAdmin } from "./helpers";

test("modules: a module switched off leaves the admin menu, its pages 404, back on restores it", async ({
  page,
  request,
}, testInfo) => {
  test.skip(testInfo.project.name === "phone", "desktop run is enough");
  test.setTimeout(600_000);
  await signInAsAdmin(page, request);
  try {
    await setSettings(request, "modules", { blog: false });
    await page.goto("/admin");
    const menu = page.getByRole("navigation", { name: "Admin" });
    await expect(menu.getByRole("link", { name: "Pages" })).toBeVisible();
    await expect(menu.getByRole("link", { name: "Blog" })).toHaveCount(0);
    // A streamed page keeps status 200 once it has started; the not-found page is what counts.
    await page.goto("/admin/website/blog");
    await expect(page.getByRole("heading", { name: "Not found", level: 1 })).toBeVisible();
    await page.goto("/insights");
    await expect(
      page.getByRole("heading", { name: "We couldn't find that page", level: 1 }),
    ).toBeVisible();

    // The switch itself, on Settings -> Modules.
    await page.goto("/admin/settings/modules");
    await page.getByRole("switch", { name: "Blog / insights" }).click();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Settings saved")).toBeVisible();
    await page.goto("/insights");
    await expect(
      page.getByRole("heading", { name: "We couldn't find that page", level: 1 }),
    ).toHaveCount(0);
  } finally {
    await setSettings(request, "modules", { blog: true });
  }
});
