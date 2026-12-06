import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DemoActions } from "@/components/site/demo-actions";

import { env } from "@/lib/env";
import { texts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { demo: t } = await texts();
  return { title: t.title, robots: { index: false } };
}

/** The demo's front door for agency owners (16 §3). Only on the demo deployment (DEMO_MODE). */
export default async function DemoPage() {
  const { demo: t } = await texts();
  if (!env().DEMO_MODE) notFound();
  return (
    <section className="container-site flex max-w-3xl flex-col gap-8 py-12 md:py-20">
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-[36px] leading-tight text-ink md:text-[44px]">
          {t.title}
        </h1>
        {t.intro.map((line) => (
          <p key={line} className="text-[17px] text-text-muted">
            {line}
          </p>
        ))}
      </div>
      <DemoActions />
      <div className="flex flex-col gap-3">
        <h2 className="font-display text-[22px] text-ink">{t.getTitle}</h2>
        <ul className="flex list-disc flex-col gap-2 ps-5 text-[16px] text-ink">
          {t.get.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
