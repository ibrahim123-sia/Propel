"use client";

import { useEffect } from "react";

/** Registers the admin's service worker (offline page, web push); production only. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/admin" }).catch(() => undefined);
  }, []);
  return null;
}
