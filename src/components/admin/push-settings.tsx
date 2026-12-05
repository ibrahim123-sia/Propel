"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { SwitchField } from "@/components/admin/fields";
import { FormSection } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { useHydrated } from "@/lib/use-hydrated";
import {
  savePushPreferences,
  subscribeToPush,
  unsubscribeFromPush,
} from "@/features/notifications/push-actions";
import type { PushEvent } from "@/features/notifications/push";

/** The VAPID public key as the bytes PushManager.subscribe wants. */
function keyBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const padded = (base64Url + "===".slice((base64Url.length + 3) % 4))
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

export function PushSettings({
  configured,
  publicKey,
  initial,
  labels,
  readOnly,
}: {
  configured: boolean;
  publicKey: string;
  initial: Record<PushEvent, boolean>;
  labels: Record<PushEvent, string>;
  readOnly: boolean;
}) {
  const [events, setEvents] = useState(initial);
  const hydrated = useHydrated();
  const supported = hydrated && "serviceWorker" in navigator && "PushManager" in window;
  const [state, setDevice] = useState<"unknown" | "on" | "off">("unknown");
  const device = hydrated && !supported ? "unsupported" : state;
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supported) return;
    void navigator.serviceWorker.getRegistration("/admin").then(async (reg) => {
      const sub = await reg?.pushManager.getSubscription();
      setDevice(sub ? "on" : "off");
    });
  }, [supported]);

  async function turnOn() {
    setBusy(true);
    try {
      if ((await Notification.requestPermission()) !== "granted") {
        toast.error("Notifications are blocked for this site in the browser settings.");
        return;
      }
      const reg =
        (await navigator.serviceWorker.getRegistration("/admin")) ??
        (await navigator.serviceWorker.register("/sw.js", { scope: "/admin" }));
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyBytes(publicKey),
      });
      const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
      const res = await subscribeToPush({
        endpoint: json.endpoint,
        keys: json.keys,
        userAgent: navigator.userAgent.slice(0, 300),
      });
      if (!res.ok) return toast.error(res.error);
      setDevice("on");
      toast.success("Notifications are on for this device.");
    } catch {
      toast.error("This browser could not turn notifications on.");
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    const reg = await navigator.serviceWorker.getRegistration("/admin");
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await unsubscribeFromPush({ endpoint: sub.endpoint });
      await sub.unsubscribe();
    }
    setDevice("off");
    setBusy(false);
  }

  async function choose(event: PushEvent, on: boolean) {
    const next = { ...events, [event]: on };
    setEvents(next);
    const res = await savePushPreferences(next);
    if (!res.ok) {
      setEvents(events);
      toast.error(res.error);
    }
  }

  if (!configured)
    return (
      <FormSection
        title="Not set up yet"
        description="Web push needs two keys in the environment (WEB_PUSH_PUBLIC_KEY and WEB_PUSH_PRIVATE_KEY). See docs/INSTALL.md."
      >
        <span />
      </FormSection>
    );
  return (
    <>
      <FormSection title="This device">
        {device === "unsupported" ? (
          <p className="text-[14px] text-text-muted">
            This browser cannot show notifications. On an iPhone, add the admin to the Home Screen
            first and open it from there.
          </p>
        ) : (
          <div>
            {device === "on" ? (
              <Button variant="outline" onClick={turnOff} disabled={busy || readOnly}>
                Turn notifications off on this device
              </Button>
            ) : (
              <Button onClick={turnOn} disabled={busy || readOnly || device === "unknown"}>
                Turn notifications on for this device
              </Button>
            )}
          </div>
        )}
      </FormSection>
      <FormSection title="Tell me when">
        {(Object.keys(labels) as PushEvent[]).map((e) => (
          <SwitchField
            key={e}
            label={labels[e]}
            checked={events[e]}
            disabled={readOnly}
            onChange={(on) => void choose(e, on)}
          />
        ))}
      </FormSection>
    </>
  );
}
