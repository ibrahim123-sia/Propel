import { AiProviderError, type AiProvider } from "@/features/ai/types";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Free API tiers (Groq: 8,000 tokens a minute; Gemini: a few requests a minute) answer 429
 * long before the eval is done. The eval waits as long as the provider says ("try again in
 * 4.1s"), or 20 s, and asks again, up to 12 times per call; the site itself does not wait.
 */
export function patient(inner: AiProvider): AiProvider {
  const waitFor = (err: unknown) => {
    if (!(err instanceof AiProviderError) || err.status !== 429) return null;
    const s =
      /try again in ([\d.]+)\s*s/i.exec(err.message) ?? /retry in ([\d.]+)\s*s/i.exec(err.message);
    return Math.min(60_000, Math.ceil((s ? Number(s[1]) : 20) * 1000) + 500);
  };
  return {
    name: inner.name,
    async complete(req) {
      for (let attempt = 0; ; attempt++) {
        try {
          return await inner.complete(req);
        } catch (err) {
          const wait = waitFor(err);
          if (wait === null || attempt >= 12) throw err;
          await sleep(wait);
        }
      }
    },
    async *stream(req) {
      for (let attempt = 0; ; attempt++) {
        let started = false;
        try {
          for await (const e of inner.stream(req)) {
            started = true;
            yield e;
          }
          return;
        } catch (err) {
          const wait = waitFor(err);
          if (started || wait === null || attempt >= 12) throw err;
          await sleep(wait);
        }
      }
    },
  };
}
