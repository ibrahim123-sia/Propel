import Link from "next/link";
import { DemoTour } from "@/components/admin/demo-tour";
import { adminNav } from "@/components/admin/nav";
import { areaForAdminPath } from "@/lib/admin-areas";
import { ServiceWorker } from "@/components/admin/service-worker";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminUserMenu } from "@/components/admin/admin-user-menu";
import { saveAdminTheme } from "@/features/admin-users/actions";
import { requireAdminPage } from "@/lib/auth/guards";
import { getDb } from "@/db/client";
import { loadAiConfig, switchOn } from "@/features/ai/config";
import { moduleKeys, modules } from "@/features/modules/registry";
import { loadSettings } from "@/features/settings/queries";
import { can, canUse } from "@/lib/permissions";
import { integrationStatus } from "@/features/system/queries";
import { admin, format } from "@/lib/i18n";

// Every admin screen depends on the signed-in admin; blocking on the server is fine here.
export const instant = false;
// Admin tables and the sidebar hold many links: one shared App Shell per route instead of a
// prefetch per link. The public site keeps the per-link default (next.config.ts).
export const prefetch = "partial";

export default async function AdminPortalLayout({ children }: LayoutProps<"/admin">) {
  const { user } = await requireAdminPage();
  const db = await getDb();
  const [ai, integrations, general, on] = await Promise.all([
    loadAiConfig(db),
    integrationStatus(db),
    loadSettings("general", db),
    loadSettings("modules", db),
  ]);
  // Modules that are off (Settings -> Modules) leave the menu; their pages answer 404.
  // and what the admin's role cannot open (an agent: no settings, setup or reports).
  const hiddenNav = [
    ...moduleKeys.filter((k) => !on[k]).flatMap((k) => modules[k].adminPaths),
    ...adminNav
      .flatMap((g) => g.items.map((i) => i.href))
      .filter(
        (href) => !canUse(user.adminRole, href === "/admin" ? "reports" : areaForAdminPath(href)),
      ),
  ];
  // 13 §3: an integration that stopped working shows on every admin screen until it is fixed.
  const failing = integrations.filter((i) => i.state === "error");
  const assistant =
    ai.enabled &&
    switchOn(ai, "adminAssistant") &&
    can(user.role, "admin.assistant") &&
    canUse(user.adminRole, "assistant");
  return (
    <AdminShell
      productName={general.productName}
      hiddenNav={hiddenNav}
      assistant={assistant}
      theme={user.adminTheme}
      saveTheme={saveAdminTheme}
      userMenu={<AdminUserMenu name={user.name} email={user.email} />}
      banner={
        <>
          <ServiceWorker />
          {user.readOnly && (
            <>
              <div role="status" className="bg-ink px-4 py-2 text-center text-[13px] text-surface">
                {admin.readOnly.banner}
              </div>
              <DemoTour />
            </>
          )}
          {failing.length > 0 && (
            <div
              role="alert"
              className="bg-danger px-4 py-2 text-center text-[13px] text-on-accent"
            >
              {format(admin.integrationErrorBanner, {
                names: failing.map((i) => i.name).join(", "),
              })}{" "}
              <Link href="/admin/settings/integrations" className="font-semibold underline">
                {admin.integrationErrorLink}
              </Link>
            </div>
          )}
        </>
      }
    >
      {children}
    </AdminShell>
  );
}
