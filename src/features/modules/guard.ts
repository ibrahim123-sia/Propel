import "server-only";
import { notFound } from "next/navigation";
import { getSettings } from "@/features/settings/queries";
import type { ModuleKey, Modules } from "./registry";

/** Which modules are on (Settings -> Modules); cached with the settings. */
export async function getModules(): Promise<Modules> {
  return getSettings("modules");
}

/** For a module's pages and layouts: 404 while the module is switched off. */
export async function requireModule(key: ModuleKey): Promise<void> {
  if (!(await getModules())[key]) notFound();
}
