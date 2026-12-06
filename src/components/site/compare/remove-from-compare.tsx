"use client";

import { XIcon } from "lucide-react";
import { useRouter } from "@/components/i18n/navigation";
import { useTransition } from "react";
import { toggleCompareHome } from "@/features/account/actions";

import { patchMe } from "../account/me";
import { notify } from "../site-toaster";
import { useTexts } from "@/components/i18n/texts";

/** Takes a home off the visitor's own comparison and redraws the table. */
export function RemoveFromCompare({ id, label }: { id: string; label: string }) {
  const { compare: t } = useTexts();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-label={`${t.remove}: ${label}`}
      onClick={() =>
        start(async () => {
          const res = await toggleCompareHome({ propertyId: id });
          if (!res.ok) return void notify.error(res.error);
          patchMe((m) => ({ ...m, compare: res.data.ids }));
          router.refresh();
        })
      }
      className="inline-flex size-8 items-center justify-center rounded-full bg-surface/90 text-ink shadow-soft hover:bg-surface disabled:opacity-50"
    >
      <XIcon className="size-4" aria-hidden />
    </button>
  );
}
