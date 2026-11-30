import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db/client";
import { loadAiConfig, providerFor } from "@/features/ai/config";
import { recordUsage } from "@/features/ai/usage";
import {
  addWorkersAiSpend,
  WORKERS_AI_DAILY_CAP_MICROS,
  workersAiSpentToday,
} from "@/features/ai/workers-ai";
import { patchSettings } from "@/features/settings/mutations";
import { defaultsFor } from "@/features/settings/schema";
import { resetEnvCache } from "@/lib/env";
import { testAdmin } from "../helpers/admin-context";
import { truncate } from "../helpers/db";

const actor = { type: "admin" as const, id: testAdmin.id };
const keys = ["CLOUDFLARE_ACCOUNT_ID", "CLOUDFLARE_AI_TOKEN", "GROQ_API_KEY"] as const;

describe("Workers AI first, within the free daily allowance", () => {
  beforeEach(async () => {
    await truncate("ai_usage", "settings", "secrets", "rate_limits");
    process.env.CLOUDFLARE_ACCOUNT_ID = "acc";
    process.env.CLOUDFLARE_AI_TOKEN = "cf_test";
    process.env.GROQ_API_KEY = "gsk_test";
    resetEnvCache();
    await patchSettings(
      await getDb(),
      "integrations",
      {
        ai: {
          ...defaultsFor("integrations").ai,
          enabled: true,
          provider: "workers_ai",
          chatModel: "@cf/openai/gpt-oss-120b",
          fastModel: "@cf/openai/gpt-oss-20b",
          fallbackProvider: "groq",
          fallbackChatModel: "openai/gpt-oss-120b",
          fallbackFastModel: "openai/gpt-oss-20b",
        },
      },
      actor,
    );
  });
  afterEach(() => {
    for (const k of keys) delete process.env[k];
    resetEnvCache();
  });

  it("answers on Workers AI until the day's estimate reaches the cap, then on the backup", async () => {
    const db = await getDb();
    expect((await providerFor(await loadAiConfig(db), db)).name).toBe("workers_ai");

    const tokens = { outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };
    // Every Workers AI call counts (embeddings use the same Neurons); other providers never do.
    await recordUsage(
      {
        feature: "embeddings",
        model: "@cf/baai/bge-m3",
        usage: { inputTokens: 100_000, ...tokens },
      },
      { db },
    );
    await recordUsage(
      {
        feature: "customer_chat",
        model: "openai/gpt-oss-120b",
        usage: { inputTokens: 9e6, ...tokens },
      },
      { db },
    );
    const fromEmbeddings = await workersAiSpentToday(db);
    // 100,000 tokens of bge-m3 at $0.012 per million; the Groq call added nothing.
    expect(fromEmbeddings).toBe(1_200);

    await addWorkersAiSpend(db, WORKERS_AI_DAILY_CAP_MICROS - fromEmbeddings - 1);
    expect((await providerFor(await loadAiConfig(db), db)).name).toBe("workers_ai");
    await addWorkersAiSpend(db, 1);
    expect(await workersAiSpentToday(db)).toBe(WORKERS_AI_DAILY_CAP_MICROS);
    expect((await providerFor(await loadAiConfig(db), db)).name).toBe("groq");
  });

  it("counts per UTC day, like Cloudflare's free allowance", async () => {
    const db = await getDb();
    const lateUtc = new Date("2026-12-01T23:59:00Z");
    await addWorkersAiSpend(db, 5_000, lateUtc);
    // 00:01 UTC is a new day for Cloudflare (04:01 in Dubai, the same agency day as before).
    expect(await workersAiSpentToday(db, new Date("2026-12-02T00:01:00Z"))).toBe(0);
    expect(await workersAiSpentToday(db, lateUtc)).toBe(5_000);
  });

  it("uses the backup when the Workers AI token is missing", async () => {
    delete process.env.CLOUDFLARE_AI_TOKEN;
    resetEnvCache();
    const db = await getDb();
    expect((await providerFor(await loadAiConfig(db), db)).name).toBe("groq");
  });
});
