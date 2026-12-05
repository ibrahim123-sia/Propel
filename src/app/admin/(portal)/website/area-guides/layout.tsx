import type { ReactNode } from "react";
import { requireModule } from "@/features/modules/guard";

/** These admin pages belong to a module (Settings -> Modules): 404 while it is off. */
export default async function ModuleLayout({ children }: { children: ReactNode }) {
  await requireModule("areaGuides");
  return children;
}
