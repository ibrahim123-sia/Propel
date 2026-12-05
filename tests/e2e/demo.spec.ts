import { expect, test } from "@playwright/test";

test("demo: one click opens the read-only admin with its tour, and writes are refused", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === "phone", "desktop run is enough");
  test.setTimeout(600_000);
  await page.goto("/demo");
  await expect(page.getByRole("heading", { name: "See Propel at work", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Open the admin demo" }).click();
  await expect(page).toHaveURL(/\/admin$/, {
    timeout: process.env.E2E_MODE === "prod" ? 30_000 : 180_000,
  });
  await expect(page.getByText("You are viewing a read-only demo.")).toBeVisible();

  const tour = page.getByRole("complementary", { name: "Demo tour" });
  await expect(tour.getByText("Tour 1 of 5")).toBeVisible();
  await tour.getByRole("link", { name: "Next: Inbox" }).click();
  await expect(page).toHaveURL(/\/admin\/inbox/);
  await expect(tour.getByText("Tour 2 of 5")).toBeVisible();
  await tour.getByRole("button", { name: "Close the tour" }).click();
  await expect(tour).toHaveCount(0);

  // The server refuses the viewer's exports and account changes, not only the buttons.
  expect((await page.request.get("/api/admin/leads/export")).status()).toBe(403);
  const change = await page.request.post("/api/auth/update-user", {
    data: { name: "Changed" },
    headers: { origin: new URL(page.url()).origin },
  });
  expect(change.status()).toBe(403);
  expect(await change.json()).toMatchObject({ code: "READ_ONLY" });
});
