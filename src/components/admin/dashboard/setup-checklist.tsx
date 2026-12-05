"use client";

import { CheckCircle2Icon, CircleIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { SetupStep } from "@/features/setup/checklist";
import { updateSetupChecklist } from "@/features/setup/actions";

/** "Set up your agency": the first-run steps, with progress; each can be skipped for now. */
export function SetupChecklist({ steps, skipped }: { steps: SetupStep[]; skipped: string[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const finished = steps.filter((s) => s.done || skipped.includes(s.key)).length;
  const run = (input: Parameters<typeof updateSetupChecklist>[0]) =>
    start(async () => {
      const res = await updateSetupChecklist(input);
      if (!res.ok) toast.error(res.error);
      router.refresh();
    });

  return (
    <section
      aria-labelledby="setup-checklist"
      className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="setup-checklist" className="text-[15px] font-semibold text-ink">
            Set up your agency
          </h2>
          <p className="text-[13px] text-text-muted">
            {finished} of {steps.length} done. Skip a step for now and come back to it any time.
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close the setup checklist"
          disabled={pending}
          onClick={() => run({ closed: true })}
        >
          <XIcon />
        </Button>
      </div>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={finished}
        aria-label="Setup progress"
      >
        <div
          className="h-full bg-accent"
          style={{ width: `${Math.round((finished / steps.length) * 100)}%` }}
        />
      </div>
      <ol className="divide-y divide-border">
        {steps.map((s, i) => {
          const isSkipped = !s.done && skipped.includes(s.key);
          return (
            <li key={s.key} className="flex items-start gap-3 py-2.5">
              {s.done ? (
                <CheckCircle2Icon
                  className="mt-0.5 size-4 shrink-0 text-success"
                  aria-label="Done"
                />
              ) : (
                <CircleIcon className="mt-0.5 size-4 shrink-0 text-text-muted" aria-hidden />
              )}
              <div className="min-w-0 flex-1">
                <Link
                  href={s.href}
                  className="text-[13.5px] font-medium text-ink underline-offset-4 hover:underline"
                >
                  {i + 1}. {s.title}
                </Link>
                <p className="text-[12.5px] text-text-muted">
                  {isSkipped ? "Skipped for now. " : ""}
                  {s.detail}
                </p>
              </div>
              {!s.done && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={pending}
                  onClick={() => run(isSkipped ? { unskip: s.key } : { skip: s.key })}
                >
                  {isSkipped ? "Undo skip" : "Skip"}
                </Button>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
