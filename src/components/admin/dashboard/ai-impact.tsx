import Link from "next/link";
import { SparklesIcon } from "lucide-react";
import { reports as t } from "@/lib/i18n/dictionaries/reports";

/** "What the AI did for you" (dashboard): the period's AI impact in plain lines. */
export function AiImpactCard({
  lines,
  reportHref,
}: {
  lines: Array<{ label: string; value: string }>;
  reportHref: string;
}) {
  return (
    <section
      aria-labelledby="ai-impact"
      className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4"
    >
      <h2 id="ai-impact" className="flex items-center gap-2 text-[14px] font-semibold text-ink">
        <SparklesIcon className="size-4 text-accent" aria-hidden />
        {t.aiImpact.title}
      </h2>
      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {lines.map((l) => (
          <div key={l.label} className="flex flex-col">
            <dt className="text-[12px] text-text-muted">{l.label}</dt>
            <dd className="text-[14px] font-medium text-ink">{l.value}</dd>
          </div>
        ))}
      </dl>
      <Link
        href={reportHref}
        className="text-[13px] font-medium text-ink underline-offset-4 hover:underline"
      >
        {t.aiImpact.openReport}
      </Link>
    </section>
  );
}
