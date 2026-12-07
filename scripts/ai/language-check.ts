import "../lib/env";
import { eq } from "drizzle-orm";
import { closeDb, getDb } from "@/db/client";
import { contacts } from "@/db/schema/crm";
import { runCustomerTurn } from "@/features/ai/assistant/customer";
import { messageLanguage } from "@/features/ai/assistant/language";
import { createProvider, setProviderOverride } from "@/features/ai/config";
import { suggestedModels } from "@/features/ai/provider-labels";
import type { AiMessage, AiProviderName } from "@/features/ai/types";
import { patchSettings } from "@/features/settings/mutations";
import { loadSettings } from "@/features/settings/queries";
import { seedEvalWorld } from "../../tests/ai/fixtures";
import { patient } from "./patient";
import { startTestDatabase } from "../lib/test-db";

/**
 * Does the customer assistant answer in the visitor's language? `pnpm ai:languages` sends
 * sample conversations in English, Arabic, Russian, Hindi, Urdu, Roman Urdu, Chinese, French
 * and German (one switches language mid-chat, two leave contact details) to a real model, in a
 * throw-away database with the eval world, and checks the language of every answer and the
 * language saved on the lead.
 *
 *   AI_LANG_PROVIDER=gemini (default) | workers_ai | groq   AI_LANG_MODEL=<id>   AI_LANG_ONLY=ar,switch
 *
 * Gemini and Groq run on their free tiers. Workers AI spends the day's free Neurons; the
 * script prints what it used so it can be added to the live counter.
 */

type Lang = "en" | "ar" | "ru" | "hi" | "ur" | "ur-Latn" | "zh" | "fr" | "de";
/** `listings`: the search must find homes (an area written in another script, area-aliases.ts). */
type Turn = { say: string; expect: Lang; listings?: boolean };
type Case = { id: string; turns: Turn[]; contact?: { phone: string; language: string } };

const cases: Case[] = [
  {
    id: "en",
    turns: [{ say: "I want to buy a 2 bedroom apartment in Dubai Marina", expect: "en" }],
  },
  { id: "ar", turns: [{ say: "أبحث عن شقة بغرفتي نوم للإيجار في دبي مارينا", expect: "ar" }] },
  {
    id: "ru",
    turns: [{ say: "Ищу квартиру с двумя спальнями в аренду в Дубай Марина", expect: "ru" }],
  },
  {
    id: "hi",
    turns: [{ say: "मुझे दुबई मरीना में दो बेडरूम का फ्लैट किराए पर चाहिए", expect: "hi" }],
  },
  {
    id: "ur",
    turns: [{ say: "مجھے دبئی مرینا میں دو بیڈروم کا فلیٹ کرائے پر چاہیے", expect: "ur" }],
  },
  {
    id: "ur-Latn",
    turns: [
      { say: "Mujhe Dubai Marina mein 2 bedroom flat kiraye par chahiye", expect: "ur-Latn" },
    ],
  },
  { id: "zh", turns: [{ say: "我想在迪拜码头租一套两居室的公寓", expect: "zh" }] },
  {
    id: "fr",
    turns: [
      { say: "Je cherche un appartement de deux chambres à louer à Dubai Marina", expect: "fr" },
    ],
  },
  {
    id: "de",
    turns: [{ say: "Ich suche eine Zweizimmerwohnung zur Miete in Dubai Marina", expect: "de" }],
  },
  {
    id: "switch",
    turns: [
      { say: "Hi, I want to rent an apartment", expect: "en" },
      { say: "ميزانيتي 150 ألف درهم في السنة", expect: "ar" },
      // No clear language: the last one stays.
      { say: "ok", expect: "ar" },
    ],
  },
  {
    id: "area-ar",
    turns: [{ say: "أريد شراء شقة في دبي مارينا", expect: "ar", listings: true }],
  },
  {
    id: "area-ur",
    turns: [{ say: "ڈاؤن ٹاؤن میں کرائے پر اسٹوڈیو چاہیے", expect: "ur", listings: true }],
  },
  {
    id: "area-ru",
    turns: [{ say: "Хочу купить квартиру в Дубай Марина", expect: "ru", listings: true }],
  },
  {
    id: "lead-ur-Latn",
    turns: [
      {
        say: "Mera naam Bilal hai, number +971501234567. Mujhe Dubai Marina mein 2 bed flat kiraye par chahiye, budget 150k saal ka",
        expect: "ur-Latn",
      },
    ],
    contact: { phone: "+971501234567", language: "ur-Latn" },
  },
  {
    id: "lead-ar",
    turns: [
      {
        say: "اسمي أحمد ورقمي +971502223333، أريد شراء شقة في دبي مارينا بميزانية مليوني درهم",
        expect: "ar",
      },
    ],
    contact: { phone: "+971502223333", language: "ar" },
  },
];

/** The reply's language, with the detector the assistant itself uses for its hint. */
const detectLanguage = messageLanguage;

/** "Dubai Marina" and "AED" written in another script: data the reply must keep as stored. */
const TRANSLATED_DATA = /مارينا|مرینا|मरीना|Марина|迪拜码头|درهم|درہم|दिरहम|Дирхам|дирхам|迪拉姆/i;

/* Run ------------------------------------------------------------------------------------ */

const name = (process.env.AI_LANG_PROVIDER ?? "gemini") as AiProviderName;
const keys: Partial<Record<AiProviderName, string | undefined>> = {
  gemini: process.env.GEMINI_API_KEY,
  groq: process.env.GROQ_API_KEY,
  workers_ai: process.env.CLOUDFLARE_AI_TOKEN,
};
const apiKey = keys[name];
if (!apiKey) {
  console.error(`[ai:languages] ${name} needs its API key in the environment.`);
  process.exit(1);
}
const model =
  process.env.AI_LANG_MODEL ??
  (name === "gemini" ? "gemini-3.5-flash-lite" : suggestedModels[name].chat);
const only = (process.env.AI_LANG_ONLY ?? "").split(",").filter(Boolean);

process.env.JOBS_DRIVER = "manual";
process.env.SECRETS_ENCRYPTION_KEY ??= "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY="; // check only
const database = await startTestDatabase();
process.env.DATABASE_URL = database.url;

let failures = 0;
let costMicros = 0;
try {
  const db = await getDb();
  await seedEvalWorld(db);
  const integrations = await loadSettings("integrations", db);
  await patchSettings(
    db,
    "integrations",
    {
      ai: {
        ...integrations.ai,
        enabled: true,
        provider: name,
        fallbackProvider: "none",
        chatModel: model,
        fastModel: model,
      },
    },
    { type: "system", id: null },
  );
  setProviderOverride(patient(createProvider(name, apiKey)));
  console.log(`[ai:languages] ${name} (${model})\n`);

  for (const c of cases.filter((x) => only.length === 0 || only.includes(x.id))) {
    const history: AiMessage[] = [];
    for (const turn of c.turns) {
      history.push({ role: "user", content: [{ type: "text", text: turn.say }] });
      const started = Date.now();
      const result = await runCustomerTurn({ db, history, page: { path: "/" } });
      costMicros += result.costMicros;
      history.push({ role: "assistant", content: [{ type: "text", text: result.text }] });
      const got = result.status === "done" ? detectLanguage(result.text) : result.status;
      // Area names and AED amounts stay as stored, in Latin letters, in every language.
      const translated = result.text.match(TRANSLATED_DATA);
      const found = result.toolCalls
        .filter((t) => t.name === "search_listings" && t.ok)
        .reduce((n, t) => n + ((t.output as { listings?: unknown[] }).listings?.length ?? 0), 0);
      const missed = turn.listings === true && found === 0;
      const ok = got === turn.expect && !translated && !missed;
      if (!ok) failures++;
      const tools = result.toolCalls.map((t) => t.name).join(",");
      console.log(
        `${ok ? "PASS" : "FAIL"} ${c.id.padEnd(13)} expected ${turn.expect.padEnd(7)} got ${String(got).padEnd(7)} ${((Date.now() - started) / 1000).toFixed(1)}s ${tools ? `[${tools}] ` : ""}${translated ? `(translated "${translated[0]}") ` : ""}${turn.listings ? `(${found} homes found) ` : ""}| ${turn.say.slice(0, 40)}\n       -> ${result.text.replace(/\s+/g, " ").slice(0, 220)}`,
      );
    }
    if (c.contact) {
      const [saved] = await db
        .select({ name: contacts.name, language: contacts.preferredLanguage })
        .from(contacts)
        .where(eq(contacts.phone, c.contact.phone));
      const ok = saved?.language === c.contact.language;
      if (!ok) failures++;
      console.log(
        `${ok ? "PASS" : "FAIL"} ${c.id.padEnd(13)} lead: ${saved ? `${saved.name}, language ${saved.language ?? "(none)"}` : "not saved"} (expected ${c.contact.language})`,
      );
    }
  }
  console.log(
    `\n[ai:languages] ${failures === 0 ? "all passed" : `${failures} failed`}; estimated cost ${costMicros} micro-dollars${name === "workers_ai" ? " (add it to the live Workers AI counter)" : " (free tier)"}`,
  );
} catch (err) {
  console.error("[ai:languages] failed:", err);
  failures++;
} finally {
  await closeDb();
  await database.stop();
}
process.exit(failures ? 1 : 0);
