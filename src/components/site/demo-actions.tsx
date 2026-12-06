"use client";

import { useRouter } from "@/components/i18n/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { openChat } from "@/components/site/chat/open-chat";
import { useTexts } from "@/components/i18n/texts";

/** "Open the admin demo" (one click, no password) and "Try the AI assistant". */
export function DemoActions() {
  const { demo: t } = useTexts();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function openAdmin() {
    setBusy(true);
    setError(false);
    const res = await fetch("/api/auth/demo/sign-in", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    }).catch(() => null);
    if (res?.ok) {
      router.push("/admin");
      return;
    }
    setBusy(false);
    setError(true);
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-5">
        <Button variant="dark" size="md" onClick={openAdmin} disabled={busy}>
          {busy ? t.openingAdmin : t.openAdmin}
        </Button>
        <p className="text-[14px] text-text-muted">{t.adminNote}</p>
        {error && (
          <p role="alert" className="text-[14px] text-danger">
            {t.failed}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-5">
        <Button variant="outline-site" size="md" onClick={() => openChat()}>
          {t.tryAssistant}
        </Button>
        <p className="text-[14px] text-text-muted">{t.assistantNote}</p>
      </div>
    </div>
  );
}
