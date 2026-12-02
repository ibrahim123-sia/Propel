import { expect, test, type Browser } from "@playwright/test";
import { decidedCookies, seedDemo, setSettings, snap } from "./helpers";

/**
 * The chat widget in the visitor's language: picked from the browser, Arabic and Urdu right to
 * left, a switcher in the header. The built-in test provider answers (its words are English);
 * the assistant's own language rules are checked by `pnpm ai:languages` against a real model.
 */

test.describe.configure({ mode: "serial" });

const aiIntegration = (enabled: boolean) => ({
  ai: {
    enabled,
    provider: "mock",
    chatModel: "claude-sonnet-5-5",
    fastModel: "claude-haiku-5-5",
    gatewayAccountId: "",
    gatewayName: "",
    embeddingProvider: "mock",
    embeddingModel: "@cf/baai/bge-m3",
  },
});

test.beforeAll(async ({ request }) => {
  test.setTimeout(300_000);
  await seedDemo(request);
  await setSettings(request, "integrations", aiIntegration(true));
  await setSettings(request, "ai", { webChat: { enabled: true, askContactFirst: false } });
});

test.afterAll(async ({ request }) => {
  await setSettings(request, "ai", { webChat: { enabled: false, askContactFirst: true } });
  await setSettings(request, "integrations", aiIntegration(false));
});

async function openChat(browser: Browser, locale: string, button: string) {
  const context = await browser.newContext({ storageState: decidedCookies, locale });
  const page = await context.newPage();
  await page.goto("/");
  await page.getByRole("button", { name: button }).click();
  const chat = page.getByRole("dialog");
  await expect(chat).toBeVisible();
  return { context, page, chat };
}

test("English by default, left to right", async ({ browser }) => {
  const { context, page, chat } = await openChat(browser, "en-US", "AI Assistant");
  await expect(chat).toHaveAttribute("dir", "ltr");
  await expect(chat.getByPlaceholder("Ask about a home, an area or a viewing…")).toBeVisible();
  await snap(page, "chat-en");
  await context.close();
});

test("Arabic from the browser: right to left, Arabic labels, a reply", async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page, chat } = await openChat(browser, "ar-AE", "المساعد الذكي");
  await expect(chat).toHaveAttribute("dir", "rtl");
  await expect(chat).toHaveAttribute("lang", "ar");
  await expect(chat.getByText("كيف يمكننا مساعدتك؟")).toBeVisible();
  // The default assistant name ("Assistant" in Settings) in the chat's language.
  await expect(chat.getByRole("heading", { name: "المساعد" })).toBeVisible();
  const box = chat.getByPlaceholder("اسأل عن عقار أو منطقة أو موعد معاينة…");
  await box.fill("أبحث عن شقة للإيجار في دبي مارينا");
  await box.press("Enter");
  // The visitor's own message sits on the end side: the left in Arabic (as in WhatsApp).
  const mine = chat.locator("p.self-end").first();
  await expect(mine).toContainText("أبحث عن شقة");
  const [panelBox, mineBox] = await Promise.all([chat.boundingBox(), mine.boundingBox()]);
  expect(mineBox!.x).toBeLessThan(panelBox!.x + 40);
  // The answer arrives and the Arabic font is in use for Arabic letters.
  await expect(
    chat
      .locator("li p")
      .filter({ hasText: /Assistant|المساعد/ })
      .last(),
  ).toBeVisible({
    timeout: 60_000,
  });
  // next/font names the face after the font ("__Noto_Naskh_Arabic_..."); it loads on use.
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.fonts].some(
          (f) => /Noto.?Naskh.?Arabic/i.test(f.family) && f.status === "loaded",
        ),
      ),
    )
    .toBe(true);
  await snap(page, "chat-ar");
  await context.close();
});

test("Urdu from the switcher, kept for the next page", async ({ browser }) => {
  const { context, page, chat } = await openChat(browser, "en-US", "AI Assistant");
  await chat.getByLabel("Language").selectOption("ur");
  await expect(chat).toHaveAttribute("dir", "rtl");
  await expect(chat.getByPlaceholder("کسی گھر، علاقے یا وزٹ کے بارے میں پوچھیں…")).toBeVisible();
  await expect(chat.getByRole("button", { name: "کرائے کے گھر" })).toBeVisible();
  await snap(page, "chat-ur");
  await page.reload();
  await expect(page.getByRole("button", { name: "اے آئی اسسٹنٹ" })).toBeVisible();
  await context.close();
});
