"use client";

import Link from "next/link";
import { SwitchField } from "@/components/admin/fields";
import { FormSection } from "@/components/admin/page-header";
import { moduleKeys, modules } from "@/features/modules/registry";
import type { SettingsOf } from "@/features/settings/schema";
import { SettingsForm } from "../settings-form";

/** Settings -> Modules: whole features on or off; their data is kept while off. */
export function ModulesSettingsForm({
  initial,
  readOnly,
}: {
  initial: SettingsOf<"modules">;
  readOnly: boolean;
}) {
  return (
    <SettingsForm group="modules" initial={initial} readOnly={readOnly}>
      {({ value, set }) => (
        <FormSection
          title="Modules"
          description="A module that is off disappears from the admin menu, the website, menus, the sitemap, search filters and the assistants. Nothing is deleted: switching it back on brings everything back."
        >
          {moduleKeys.map((key) => (
            <SwitchField
              key={key}
              label={modules[key].label}
              description={modules[key].description}
              checked={value[key]}
              onChange={(on) => set({ [key]: on } as Partial<SettingsOf<"modules">>)}
            />
          ))}
          <p className="text-[13px] text-text-muted">
            The website assistant, the admin assistant and MCP are switched in{" "}
            <Link href="/admin/settings/ai" className="underline underline-offset-4">
              Settings → AI
            </Link>
            ; WhatsApp in{" "}
            <Link href="/admin/settings/integrations" className="underline underline-offset-4">
              Settings → Integrations
            </Link>
            .
          </p>
        </FormSection>
      )}
    </SettingsForm>
  );
}
