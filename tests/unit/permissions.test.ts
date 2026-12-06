import { describe, expect, it } from "vitest";
import { afterSignInPath, safeNext } from "@/lib/auth/schemas";
import { passwordStrength } from "@/lib/password-strength";
import { can, checkAdmin, type SessionUser } from "@/lib/permissions";

const policy = { require2fa: true, adminSessionHours: 12, reauthMinutes: 15 };
const now = new Date("2026-10-20T12:00:00Z");
const minutesAgo = (m: number) => new Date(now.getTime() - m * 60_000);

function user(overrides: Partial<SessionUser> = {}): SessionUser {
  return {
    id: "u1",
    name: "Owner",
    email: "owner@agency.test",
    emailVerified: true,
    image: null,
    role: "admin",
    phone: null,
    isActive: true,
    readOnly: false,
    twoFactorEnabled: true,
    adminTheme: "light",
    adminRole: "owner",
    agentId: null,
    ...overrides,
  };
}

describe("permission table (03)", () => {
  it("lets everyone browse, use tools and send forms", () => {
    for (const role of ["guest", "customer", "admin"] as const) {
      expect(can(role, "site.browse")).toBe(true);
      expect(can(role, "tools.use")).toBe(true);
      expect(can(role, "forms.submit")).toBe(true);
      expect(can(role, "chat.use")).toBe(true);
    }
  });

  it("asks guests to sign up to save", () => {
    expect(can("guest", "saved.manage")).toBe(false);
    expect(can("customer", "saved.manage")).toBe(true);
  });

  it("keeps /admin and the admin assistant for admins only", () => {
    expect(can("guest", "admin.access")).toBe(false);
    expect(can("customer", "admin.access")).toBe(false);
    expect(can("admin", "admin.access")).toBe(true);
    expect(can("customer", "admin.assistant")).toBe(false);
  });
});

describe("checkAdmin", () => {
  it("accepts an active admin with 2FA", () => {
    expect(checkAdmin(user(), minutesAgo(5), policy, {}, now)).toBeNull();
  });

  it("rejects guests and customers", () => {
    expect(checkAdmin(null, null, policy, {}, now)).toBe("UNAUTHENTICATED");
    expect(checkAdmin(user({ role: "customer" }), minutesAgo(1), policy, {}, now)).toBe(
      "FORBIDDEN",
    );
    expect(checkAdmin(user({ isActive: false }), minutesAgo(1), policy, {}, now)).toBe("FORBIDDEN");
  });

  it("ends admin sessions after 12 hours", () => {
    expect(checkAdmin(user(), minutesAgo(12 * 60 + 1), policy, {}, now)).toBe("SESSION_EXPIRED");
  });

  it("requires 2FA unless relaxed in settings (demo)", () => {
    const noTotp = user({ twoFactorEnabled: false });
    expect(checkAdmin(noTotp, minutesAgo(1), policy, {}, now)).toBe("TWO_FACTOR_REQUIRED");
    expect(
      checkAdmin(noTotp, minutesAgo(1), policy, { allowWithoutTwoFactor: true }, now),
    ).toBeNull();
    expect(checkAdmin(noTotp, minutesAgo(1), { ...policy, require2fa: false }, {}, now)).toBeNull();
  });

  it("blocks writes for the read-only demo viewer but not reads", () => {
    const viewer = user({ readOnly: true });
    expect(checkAdmin(viewer, minutesAgo(1), policy, {}, now)).toBeNull();
    expect(checkAdmin(viewer, minutesAgo(1), policy, { write: true }, now)).toBe("READ_ONLY");
  });

  it("lets the demo viewer in without 2FA, only while DEMO_MODE is on", () => {
    const viewer = user({ readOnly: true, twoFactorEnabled: false });
    expect(checkAdmin(viewer, minutesAgo(1), { ...policy, demoMode: true }, {}, now)).toBeNull();
    expect(checkAdmin(viewer, minutesAgo(1), { ...policy, demoMode: false }, {}, now)).toBe(
      "FORBIDDEN",
    );
    // A normal admin still needs 2FA, demo or not.
    expect(
      checkAdmin(
        user({ twoFactorEnabled: false }),
        minutesAgo(1),
        { ...policy, demoMode: true },
        {},
        now,
      ),
    ).toBe("TWO_FACTOR_REQUIRED");
  });

  it("keeps a working admin signed in: the limit counts hours unused", () => {
    // Signed in 20 hours ago, last active an hour ago: still in.
    expect(checkAdmin(user(), minutesAgo(20 * 60), policy, {}, now, minutesAgo(60))).toBeNull();
    // Nothing for 13 hours (limit 12): ended.
    expect(checkAdmin(user(), minutesAgo(20 * 60), policy, {}, now, minutesAgo(13 * 60))).toBe(
      "SESSION_EXPIRED",
    );
  });

  it("asks for a fresh sign-in before sensitive actions", () => {
    expect(checkAdmin(user(), minutesAgo(5), policy, { sensitive: true }, now)).toBeNull();
    expect(checkAdmin(user(), minutesAgo(20), policy, { sensitive: true }, now)).toBe(
      "REAUTH_REQUIRED",
    );
  });
});

describe("password strength", () => {
  it("scores length and variety, rejects common and personal passwords", () => {
    expect(passwordStrength("")).toBe(0);
    expect(passwordStrength("password123456")).toBe(0);
    expect(passwordStrength("sara-khan-2026", ["sara@example.com", "Sara Khan"])).toBe(0);
    expect(passwordStrength("aaaaaaaaaaaa")).toBe(0);
    expect(passwordStrength("tidal-orchard")).toBe(1);
    expect(passwordStrength("Tidal-Orchard-Lamp")).toBe(3);
    expect(passwordStrength("quiet dune lantern ferry river")).toBeGreaterThanOrEqual(2);
  });
});

describe("safeNext (no open redirects)", () => {
  it("only allows same-site relative paths", () => {
    expect(safeNext("/account/saved?x=1", "/account")).toBe("/account/saved?x=1");
    expect(safeNext("https://evil.example", "/account")).toBe("/account");
    expect(safeNext("//evil.example", "/account")).toBe("/account");
    expect(safeNext("/\\evil.example", "/account")).toBe("/account");
    expect(safeNext(null, "/admin")).toBe("/admin");
  });
});

describe("afterSignInPath (one sign-in page for every role)", () => {
  it("sends each role to its own area unless it came from a page", () => {
    expect(afterSignInPath(null, "admin")).toBe("/admin");
    expect(afterSignInPath(null, "customer")).toBe("/account");
    expect(afterSignInPath("/admin/leads", "admin")).toBe("/admin/leads");
    expect(afterSignInPath("/account", "admin")).toBe("/admin");
    expect(afterSignInPath("/rent", "customer")).toBe("/rent");
  });

  it("never sends a customer into the admin, nor anyone off the site", () => {
    expect(afterSignInPath("/admin", "customer")).toBe("/account");
    expect(afterSignInPath("/admin/settings", undefined)).toBe("/account");
    expect(afterSignInPath("//evil.example", "admin")).toBe("/admin");
  });
});
