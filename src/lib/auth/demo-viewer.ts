import type { BetterAuthPlugin } from "better-auth";
import { APIError, createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { eq, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { users } from "@/db/schema/auth";

/** The shared read-only account prospects look around the admin with (16 §3). */
export const DEMO_VIEWER_EMAIL = "viewer@demo.propel";

/**
 * "Open the admin demo" on /demo (DEMO_MODE only): signs the visitor in as the read-only demo
 * viewer, no password typed. The viewer is created on first use with no password at all, so
 * this button is the only way in. Agency installs (DEMO_MODE off) answer 404, and the
 * permission check refuses read-only users there anyway.
 */
export function demoViewer(db: Db, enabled: boolean) {
  return {
    id: "demo-viewer",
    endpoints: {
      demoSignIn: createAuthEndpoint("/demo/sign-in", { method: "POST" }, async (ctx) => {
        if (!enabled) throw new APIError("NOT_FOUND");
        const [found] = await db
          .select({ id: users.id, readOnly: users.readOnly, role: users.role })
          .from(users)
          .where(sql`lower(${users.email}) = ${DEMO_VIEWER_EMAIL}`)
          .limit(1);
        // Never sign anyone into an account that can change things.
        if (found && (!found.readOnly || found.role !== "admin"))
          throw new APIError("FORBIDDEN", { message: "The demo account is not read-only." });
        let id = found?.id;
        if (!id) {
          const user = await ctx.context.internalAdapter.createUser(
            { email: DEMO_VIEWER_EMAIL, name: "Demo viewer", emailVerified: true },
            ctx,
          );
          id = user.id;
        }
        // Created through an endpoint, the user starts as a customer: make it the viewer.
        await db
          .update(users)
          .set({ role: "admin", readOnly: true, isActive: true, emailVerified: true })
          .where(eq(users.id, id));
        const user = await ctx.context.internalAdapter.findUserById(id);
        if (!user) throw new APIError("INTERNAL_SERVER_ERROR");
        const session = await ctx.context.internalAdapter.createSession(id, true);
        await setSessionCookie(ctx, { session, user }, true);
        return ctx.json({ ok: true, redirect: "/admin" });
      }),
    },
    rateLimit: [{ pathMatcher: (path: string) => path === "/demo/sign-in", window: 60, max: 10 }],
  } satisfies BetterAuthPlugin;
}
