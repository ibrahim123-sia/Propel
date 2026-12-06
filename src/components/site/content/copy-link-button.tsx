"use client";

import { toast } from "sonner";
import { useTexts } from "@/components/i18n/texts";

export function CopyLinkButton({ url, className }: { url: string; className?: string }) {
  const { content } = useTexts();
  const t = content.insights;
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          toast.success(t.copied);
        } catch {
          toast.error(t.copyFailed);
        }
      }}
    >
      {t.copyLink}
    </button>
  );
}
