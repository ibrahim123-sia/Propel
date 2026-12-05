"use client";

import { XIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useHydrated } from "@/lib/use-hydrated";

/** Five stops for the read-only demo viewer (16 §3): what an agency owner should see. */
const steps = [
  {
    href: "/admin",
    title: "Dashboard",
    text: "New leads, how fast they were answered, and what the AI suggests doing next.",
  },
  {
    href: "/admin/inbox",
    title: "Inbox",
    text: "Website chat, WhatsApp and email in one place. The AI replies in the visitor's language; take over or approve its drafts.",
  },
  {
    href: "/admin/leads",
    title: "Leads",
    text: "Open any lead: its score with the reasons, where it came from and what it did, and the homes that match.",
  },
  {
    href: "/admin/viewings",
    title: "Viewings calendar",
    text: "Viewings the AI booked straight from the chat, with the agent and the home.",
  },
  {
    href: "/admin/reports/ai",
    title: "AI report",
    text: "Conversations the AI handled, handed to the team and turned into viewings, and what it cost.",
  },
] as const;

const KEY = "propel-demo-tour";

/** Remembered in this browser only; the tour simply shows again when storage is blocked. */
function readState(): number | "done" {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "done") return "done";
    const n = Number(v);
    return Number.isInteger(n) && n >= 0 && n < steps.length ? n : 0;
  } catch {
    return 0;
  }
}

function writeState(v: number | "done") {
  try {
    localStorage.setItem(KEY, String(v));
  } catch {
    /* private window: nothing to remember */
  }
}

export function DemoTour() {
  const pathname = usePathname();
  const hydrated = useHydrated();
  const [chosen, setStep] = useState<number | "done" | null>(null);
  // The saved step is read once the page is in the browser (the server has no storage).
  const step = chosen ?? (hydrated ? readState() : null);
  if (step === null || step === "done") return null;
  const current = steps[step]!;
  const here = pathname === current.href;
  const go = (n: number | "done") => {
    writeState(n);
    setStep(n);
  };

  return (
    <aside
      aria-label="Demo tour"
      className="fixed inset-x-4 bottom-4 z-40 rounded-2xl border border-border bg-surface p-4 shadow-lg sm:inset-x-auto sm:end-6 sm:bottom-6 sm:w-96"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-[12px] font-semibold tracking-wide text-text-muted uppercase">
          Tour {step + 1} of {steps.length}
        </p>
        <button
          type="button"
          onClick={() => go("done")}
          aria-label="Close the tour"
          className="-m-1 rounded-md p-1 text-text-muted hover:text-ink"
        >
          <XIcon className="size-4" />
        </button>
      </div>
      <h2 className="mt-1 text-[16px] font-semibold text-ink">{current.title}</h2>
      <p className="mt-1 text-[14px] text-text-muted">{current.text}</p>
      <div className="mt-3 flex items-center justify-between gap-2">
        {step > 0 ? (
          <Button variant="ghost" size="sm" asChild onClick={() => go(step - 1)}>
            <Link href={steps[step - 1]!.href}>Back</Link>
          </Button>
        ) : (
          <span />
        )}
        {!here ? (
          <Button size="sm" asChild>
            <Link href={current.href}>Show me</Link>
          </Button>
        ) : step < steps.length - 1 ? (
          <Button size="sm" asChild onClick={() => go(step + 1)}>
            <Link href={steps[step + 1]!.href}>Next: {steps[step + 1]!.title}</Link>
          </Button>
        ) : (
          <Button size="sm" onClick={() => go("done")}>
            Finish
          </Button>
        )}
      </div>
    </aside>
  );
}
