import { afterEach, describe, expect, it, vi } from "vitest";
// The patched copy from patches/next@16.4.6.patch (the default in-memory 'use cache' handler).
import { createDefaultCacheHandler } from "next/dist/server/lib/cache-handlers/default";

/** Resolves to "hung" if the promise has not settled within `ms`. */
function within<T>(p: Promise<T>, ms = 200): Promise<T | "hung"> {
  return Promise.race([p, new Promise<"hung">((r) => setTimeout(() => r("hung"), ms))]);
}

function entry(text: string) {
  return {
    value: new Response(text).body!,
    tags: [],
    stale: 300,
    timestamp: Date.now(),
    expire: 3600,
    revalidate: 900,
  };
}

const openSets = () =>
  (globalThis as { __propelPendingUseCacheSets?: Map<unknown, number> })
    .__propelPendingUseCacheSets;

afterEach(() => vi.unstubAllGlobals());

describe("default 'use cache' handler patch (Error 1101, 2026-11-30)", () => {
  it("on Workers a get never waits for another request's unfinished write", async () => {
    vi.stubGlobal("navigator", { userAgent: "Cloudflare-Workers" });
    const handler = createDefaultCacheHandler(1024 * 1024);
    // A request cancelled mid-fill: its entry never arrives.
    void handler.set("settings", new Promise(() => undefined));
    expect(await within(handler.get("settings", []))).toBeUndefined();
    expect(openSets()?.size).toBeGreaterThan(0);
  });

  it("a rejected entry still ends the pending write, so later gets do not hang", async () => {
    const handler = createDefaultCacheHandler(1024 * 1024);
    const before = openSets()?.size ?? 0;
    await handler.set("menu", Promise.reject(new Error("render failed")));
    expect(await within(handler.get("menu", []))).toBeUndefined();
    expect(openSets()?.size ?? 0).toBe(before);
  });

  it("still stores and serves entries", async () => {
    const handler = createDefaultCacheHandler(1024 * 1024);
    await handler.set("home", Promise.resolve(entry("hello")));
    const hit = await within(handler.get("home", []));
    expect(hit).not.toBe("hung");
    expect(await new Response((hit as { value: ReadableStream }).value).text()).toBe("hello");
  });
});
