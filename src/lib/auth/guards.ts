import "server-only";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getSettings } from "@/features/settings/queries";
import {
  AuthError,
  checkAdmin,
  toSessionUser,
  type AdminCheck,
  type AdminContext,
  type SessionUser,
} from "@/lib/permissions";
import { areaForAdminPath } from "@/lib/admin-areas";
import { env } from "@/lib/env";
import { getSession } from "./server";

/** Signed-in user (any role) or null. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const session = await getSession();
  return session ? toSessionUser(session.user as Record<string, unknown>) : null;
}

/** For Server Actions and route handlers: throws AuthError (see lib/actions.ts). */
export async function requireAdmin(check: AdminCheck = {}): Promise<AdminContext> {
  const session = await getSession();
  const user = session ? toSessionUser(session.user as Record<string, unknown>) : null;
  const signedInAt = session ? new Date(session.session.createdAt) : null;
  const activeAt = session ? new Date(session.session.updatedAt) : null;
  const security = await getSettings("security");
  const error = checkAdmin(
    user,
    signedInAt,
    { ...security, demoMode: env().DEMO_MODE },
    check,
    new Date(),
    activeAt,
  );
  if (error) throw new AuthError(error);
  return {
    user: user!,
    sessionId: session!.session.id,
    signedInAt: signedInAt!,
    actor: { type: "admin", id: user!.id },
  };
}

/** Path of the current request (set by middleware.ts) for "come back here after sign-in". */
export async function currentPath(): Promise<string> {
  const h = await headers();
  return h.get("x-propel-path") ?? "/admin";
}

/**
 * For admin pages and layouts: redirects instead of throwing. The page's part of the admin
 * comes from its address (lib/admin-areas.ts) unless given; an admin whose role cannot open it
 * sees the admin's "Not found" page.
 */
export async function requireAdminPage(check: AdminCheck = {}): Promise<AdminContext> {
  const path = await currentPath();
  try {
    return await requireAdmin({ ...check, area: check.area ?? areaForAdminPath(path) });
  } catch (err) {
    if (!(err instanceof AuthError)) throw err;
    const next = encodeURIComponent(path);
    switch (err.code) {
      case "TWO_FACTOR_REQUIRED":
        redirect("/admin/setup-2fa");
      case "FORBIDDEN": {
        const user = await getCurrentUser();
        if (user?.role === "admin" && user.isActive) notFound();
        redirect(`/sign-in?error=forbidden`);
      }
      case "SESSION_EXPIRED":
      case "REAUTH_REQUIRED":
        redirect(`/sign-in?error=expired&next=${next}`);
      default:
        redirect(`/sign-in?next=${next}`);
    }
  }
}

/** Customer area pages: any signed-in user with a verified email. */
export async function requireCustomerPage(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(await currentPath())}`);
  if (!user.isActive) redirect("/sign-in?error=deactivated");
  return user;
}

/** Customer Server Actions: throws AuthError. Every query must still filter by user.id (03 rule 2). */
export async function requireCustomer(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthError("UNAUTHENTICATED");
  if (!user.isActive) throw new AuthError("FORBIDDEN");
  // The demo viewer signs in as an admin; its account area is look-only too.
  if (user.readOnly) throw new AuthError("READ_ONLY");
  return user;
}
