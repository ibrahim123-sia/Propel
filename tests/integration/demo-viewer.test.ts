import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { users } from "@/db/schema/auth";
import { createOrPromoteAdmin } from "@/features/admin-users/create-admin";
import { createAuth } from "@/lib/auth/config";
import { DEMO_VIEWER_EMAIL } from "@/lib/auth/demo-viewer";
import { resetEnvCache } from "@/lib/env";
import { truncate } from "../helpers/db";

const origin = "http://localhost:3000";

async function demoSignIn(demoMode: boolean) {
  process.env.DEMO_MODE = demoMode ? "true" : "false";
  resetEnvCache();
  const auth = createAuth(await getDb(), { nextCookies: false });
  return auth.handler(
    new Request(`${origin}/api/auth/demo/sign-in`, {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: "{}",
    }),
  );
}

describe("passwordless demo viewer (16 §3)", () => {
  beforeEach(() => truncate("users", "sessions", "accounts", "rate_limits", "audit_log"));
  afterEach(() => {
    delete process.env.DEMO_MODE;
    resetEnvCache();
  });

  it("does not exist outside DEMO_MODE", async () => {
    expect((await demoSignIn(false)).status).toBe(404);
    expect(await (await getDb()).select().from(users)).toHaveLength(0);
  });

  it("creates the read-only viewer once, with no password, and signs in", async () => {
    const res = await demoSignIn(true);
    expect(res.status).toBe(200);
    expect(res.headers.getSetCookie().join(";")).toContain("session_token");
    const again = await demoSignIn(true);
    expect(again.status).toBe(200);
    const rows = await (
      await getDb()
    )
      .select({ role: users.role, readOnly: users.readOnly })
      .from(users)
      .where(eq(users.email, DEMO_VIEWER_EMAIL));
    expect(rows).toEqual([{ role: "admin", readOnly: true }]);
  });

  it("refuses when the demo email belongs to an admin who can write", async () => {
    await createOrPromoteAdmin(await getDb(), {
      email: DEMO_VIEWER_EMAIL,
      name: "Not a viewer",
      password: "a-long-password-1",
    });
    expect((await demoSignIn(true)).status).toBe(403);
  });

  it("the viewer cannot change the shared account", async () => {
    const res = await demoSignIn(true);
    const cookie = res.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
    const auth = createAuth(await getDb(), { nextCookies: false });
    const change = await auth.handler(
      new Request(`${origin}/api/auth/update-user`, {
        method: "POST",
        headers: { origin, cookie, "content-type": "application/json" },
        body: JSON.stringify({ name: "Hacked" }),
      }),
    );
    expect(change.status).toBe(403);
    const [viewer] = await (
      await getDb()
    )
      .select({ name: users.name })
      .from(users)
      .where(eq(users.email, DEMO_VIEWER_EMAIL));
    expect(viewer!.name).toBe("Demo viewer");
  });
});
