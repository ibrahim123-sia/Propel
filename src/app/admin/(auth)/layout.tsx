import { getSettings } from "@/features/settings/queries";

/** Admin sign-in screens: neutral admin theme, no portal chrome. */
export default async function AdminAuthLayout({ children }: LayoutProps<"/admin">) {
  const general = await getSettings("general");
  return (
    <div
      data-theme-scope
      className="theme-admin flex min-h-screen flex-col items-center bg-background px-4 py-16"
    >
      <p className="mb-8 text-[15px] font-bold tracking-tight text-ink">{general.productName}</p>
      <main id="main" className="w-full">
        {children}
      </main>
    </div>
  );
}
