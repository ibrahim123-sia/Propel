"use client";

import { CheckCircle2Icon, CircleAlertIcon, XCircleIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { FormSection } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import type { HealthLine } from "@/features/system/health";
import { runHealthCheckAction } from "@/features/system/actions";

const icons = {
  ok: <CheckCircle2Icon className="size-4 text-success" aria-label="OK" />,
  warning: <CircleAlertIcon className="size-4 text-accent" aria-label="Warning" />,
  failed: <XCircleIcon className="size-4 text-danger" aria-label="Failed" />,
};

/** Environment, database, storage, scheduler, integrations, AI and email in one list. */
export function HealthCheck({ readOnly }: { readOnly: boolean }) {
  const [lines, setLines] = useState<HealthLine[] | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    const res = await runHealthCheckAction({});
    setBusy(false);
    if (!res.ok) return toast.error(res.error);
    setLines(res.data);
  }

  return (
    <FormSection
      title="Health check"
      description="Checks the environment, database, file storage, scheduler, every integration that is on, the AI provider and email. Run it after an install or when something looks wrong."
    >
      <div>
        <Button variant="outline" onClick={run} disabled={busy || readOnly}>
          {busy ? "Checking…" : "Run the health check"}
        </Button>
      </div>
      {lines && (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {lines.map((l) => (
            <li key={l.name} className="flex items-start gap-3 px-4 py-2.5">
              <span className="mt-0.5">{icons[l.status]}</span>
              <span>
                <span className="block text-[13.5px] font-medium text-ink">{l.name}</span>
                <span className="block text-[12.5px] text-text-muted">{l.detail}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </FormSection>
  );
}
