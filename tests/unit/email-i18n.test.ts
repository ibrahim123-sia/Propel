import { describe, expect, it } from "vitest";
import { templateDefaults, type TemplateKey } from "@/features/messages/defaults";
import { customerTemplateKeys, emailTexts, englishEmail } from "@/features/messages/email-i18n";

const vars = (text: string) => [...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort();
const singles = (text: string) =>
  [...text.matchAll(/(?<!\{)\{(\w+)\}(?!\})/g)].map((m) => m[1]).sort();

describe("customer emails in other languages", () => {
  it("cover exactly the templates customers receive", () => {
    const customer = (Object.keys(templateDefaults) as TemplateKey[]).filter(
      (k) => templateDefaults[k].audience === "customer",
    );
    expect([...customerTemplateKeys].sort()).toEqual(customer.sort());
  });

  it.each(["ar", "de", "ru", "hi"])("%s keeps every variable of every template", (locale) => {
    const t = emailTexts(locale);
    for (const key of customerTemplateKeys) {
      const en = englishEmail.templates[key]!;
      const tr = t.templates[key]!;
      expect(tr, key).not.toBe(en);
      expect(vars(tr.subject), `${key} subject`).toEqual(vars(en.subject));
      expect(vars(tr.body), `${key} body`).toEqual(vars(en.body));
      expect(Boolean(tr.button), `${key} button`).toBe(Boolean(en.button));
    }
    expect(singles(t.verify.hello)).toEqual(singles(englishEmail.verify.hello));
    expect(singles(t.alerts.homesMany)).toEqual(["count"]);
    expect(singles(t.licence)).toEqual(["number"]);
  });
});
