"use client";

import { createContext, use, type ReactNode } from "react";
import type { Modules } from "@/features/modules/registry";

/** Which modules are on (Settings -> Modules), for site buttons deep inside cards. */
const SiteModulesContext = createContext<Partial<Modules>>({});

export function SiteModulesProvider({ value, children }: { value: Modules; children: ReactNode }) {
  return <SiteModulesContext value={value}>{children}</SiteModulesContext>;
}

/** On unless the site said otherwise (pages outside the site chrome keep every button). */
export function useModuleOn(key: keyof Modules): boolean {
  return use(SiteModulesContext)[key] ?? true;
}
