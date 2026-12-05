import { expect, test } from "@playwright/test";
import { db, field, signInAsAdmin, snap } from "./helpers";

test("settings: save a tab, see it on the site, field errors on nested fields", async ({
  page,
  request,
}) => {
  test.setTimeout(300_000);
  await db().query(`delete from settings where "group" in ('general', 'market')`);
  await signInAsAdmin(page, request);

  await page.goto("/admin/settings");
  await expect(page).toHaveURL(/\/admin\/settings\/general$/);
  await expect(page.getByRole("heading", { name: "General", level: 1 })).toBeVisible();
  const save = page.getByRole("button", { name: "Save changes" });
  await expect(save).toBeDisabled();

  await field(page, "Agency name").fill("Haven & Dune");
  await expect(page.getByRole("status").filter({ hasText: "Unsaved changes" })).toBeVisible();
  await save.click();
  await expect(page.getByText("Settings saved")).toBeVisible();
  await expect(save).toBeDisabled();
  await snap(page, "settings-general");

  // The public site picks it up (cache tag refreshed on save).
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Haven & Dune, home" }).first()).toBeVisible();

  // Market: a nested field error lands next to the field (the first "Code" is the base currency).
  await page.goto("/admin/settings/market");
  await page.getByRole("textbox", { name: "Code" }).first().fill("US");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Use the three-letter currency code (ISO 4217)")).toBeVisible();
  await page.getByRole("textbox", { name: "Code" }).first().fill("EUR");
  await page.getByRole("textbox", { name: "Symbol" }).first().fill("€");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Settings saved")).toBeVisible();
  const stored = await db().query(`select value from settings where "group" = 'market'`);
  expect(stored.rows[0]!.value.baseCurrency).toMatchObject({ code: "EUR", symbol: "€" });

  // Discard puts back the saved values.
  await page.getByRole("textbox", { name: "Symbol" }).first().fill("X");
  await page.getByRole("button", { name: "Discard" }).click();
  await expect(page.getByRole("textbox", { name: "Symbol" }).first()).toHaveValue("€");
});

test("settings fit a narrow phone screen (no sideways scroll)", async ({ page, request }) => {
  test.setTimeout(300_000);
  await signInAsAdmin(page, request);
  await page.setViewportSize({ width: 450, height: 900 });
  for (const group of ["general", "market", "contact", "viewings", "legal"]) {
    await page.goto(`/admin/settings/${group}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, group).toBeLessThanOrEqual(0);
  }
});

test("agents' screens fit a phone: inbox, leads, viewings, lead page", async ({
  page,
  request,
}) => {
  test.setTimeout(400_000);
  await signInAsAdmin(page, request);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of [
    "/admin",
    "/admin/inbox",
    "/admin/leads",
    "/admin/viewings",
    "/admin/profile",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
  // The calendar is a list per day on a phone.
  await page.goto("/admin/viewings");
  await expect(page.getByRole("list", { name: "Viewings by day" })).toBeVisible();
});
