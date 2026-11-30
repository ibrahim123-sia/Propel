import { eq, sql } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import { rateLimits } from "@/db/schema/system";
import { env } from "@/lib/env";

/**
 * Cloudflare Workers AI as a chat provider, in the OpenAI Chat Completions wire format (the
 * same as Groq, see providers/groq.ts). On Cloudflare it goes through the Worker's `AI`
 * binding, which needs no token; elsewhere (Vercel, scripts, the eval) through the REST API
 * with the account id and a token with "Workers AI: Read" (CLOUDFLARE_ACCOUNT_ID,
 * CLOUDFLARE_AI_TOKEN).
 *
 * The account gets 10,000 Neurons a day free (the day starts at 00:00 UTC); beyond that
 * Cloudflare bills them. The owner wants Workers AI used only within that free allowance
 * (2026-11-30), so the assistants move to the free backup provider for the rest of the UTC
 * day once Workers AI is near it. Two counts, the higher one wins: our own estimate of every
 * `@cf/` call (chat, embeddings, transcription; recordUsage adds to it), and, when the token
 * may read account analytics, the Neurons Cloudflare counted for the whole account (other
 * projects share it).
 */

export function workersAiBaseUrl(): string | null {
  const account = env().CLOUDFLARE_ACCOUNT_ID;
  return account ? `https://api.cloudflare.com/client/v4/accounts/${account}/ai/v1` : null;
}

/** 10,000 free Neurons a day at $0.011 per 1,000, in micro-dollars. */
export const WORKERS_AI_FREE_DAILY_MICROS = 110_000;
/** Our own estimate alone: stop at 80% of the free allowance (an estimate is not exact). */
export const WORKERS_AI_DAILY_CAP_MICROS = 88_000;
/** With Cloudflare's own count for the account: stop at 90% (that count lags a few minutes). */
export const WORKERS_AI_ACCOUNT_CAP_MICROS = 99_000;
const MICROS_PER_NEURON = 11;

const utcDay = (now: Date) => now.toISOString().slice(0, 10);
const counterKey = (now: Date) => `workers-ai-micros:${utcDay(now)}`;

/** Adds a Workers AI call's estimated cost to this UTC day's counter (recordUsage calls it). */
export async function addWorkersAiSpend(db: DbOrTx, micros: number, now = new Date()) {
  if (micros <= 0) return;
  const amount = Math.ceil(micros);
  const expires = new Date(`${utcDay(now)}T00:00:00Z`);
  expires.setUTCDate(expires.getUTCDate() + 2);
  await db
    .insert(rateLimits)
    .values({ key: counterKey(now), count: amount, expiresAt: expires })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: { count: sql`${rateLimits.count} + ${amount}` },
    });
}

/** This UTC day's estimated Workers AI spend (every `@cf/` model), in micro-dollars. */
export async function workersAiSpentToday(db: DbOrTx, now = new Date()): Promise<number> {
  const [row] = await db
    .select({ count: rateLimits.count })
    .from(rateLimits)
    .where(eq(rateLimits.key, counterKey(now)));
  return row?.count ?? 0;
}

type GraphqlBody = {
  data?: {
    viewer?: {
      accounts?: { aiInferenceAdaptiveGroups?: { sum?: { totalNeurons?: number } }[] }[];
    };
  };
  errors?: unknown[];
};

/** The last answer from Cloudflare's analytics (plain data, never a pending request). */
let accountCount: { day: string; neurons: number | null; at: number } | null = null;
const ACCOUNT_COUNT_FRESH_MS = 60_000;
/** After a failure (for example a token without "Account Analytics: Read") ask less often. */
const ACCOUNT_COUNT_RETRY_MS = 10 * 60_000;

/**
 * Neurons Cloudflare counted today (UTC) for the whole account, or null when the token may not
 * read account analytics or the query fails.
 */
export async function accountNeuronsToday(now = new Date()): Promise<number | null> {
  const account = env().CLOUDFLARE_ACCOUNT_ID;
  const token = env().CLOUDFLARE_AI_TOKEN;
  if (!account || !token || process.env.NODE_ENV === "test") return null;
  const day = utcDay(now);
  if (accountCount?.day === day) {
    const wait = accountCount.neurons === null ? ACCOUNT_COUNT_RETRY_MS : ACCOUNT_COUNT_FRESH_MS;
    if (Date.now() - accountCount.at < wait) return accountCount.neurons;
  }
  let neurons: number | null = null;
  try {
    const res = await fetch("https://api.cloudflare.com/client/v4/graphql", {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({
        query:
          "query($account: String!, $day: Date!) { viewer { accounts(filter: { accountTag: $account }) { aiInferenceAdaptiveGroups(limit: 1000, filter: { date: $day }) { sum { totalNeurons } } } } }",
        variables: { account, day },
      }),
      signal: AbortSignal.timeout(3000),
    });
    const body = (await res.json().catch(() => null)) as GraphqlBody | null;
    const groups = body?.data?.viewer?.accounts?.[0]?.aiInferenceAdaptiveGroups;
    if (res.ok && !body?.errors?.length && groups)
      neurons = groups.reduce((n, g) => n + (g.sum?.totalNeurons ?? 0), 0);
  } catch {
    // null: our own estimate decides
  }
  accountCount = { day, neurons, at: Date.now() };
  return neurons;
}

/** Workers AI may still answer today without leaving the free allowance. */
export async function workersAiAllowanceLeft(db: DbOrTx, now = new Date()): Promise<boolean> {
  const [ours, account] = await Promise.all([
    workersAiSpentToday(db, now),
    accountNeuronsToday(now),
  ]);
  if (account === null) return ours < WORKERS_AI_DAILY_CAP_MICROS;
  return Math.max(ours, account * MICROS_PER_NEURON) < WORKERS_AI_ACCOUNT_CAP_MICROS;
}
