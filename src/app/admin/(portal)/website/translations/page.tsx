import { PageHeader } from "@/components/admin/page-header";
import { TranslationsManager } from "@/components/admin/translations/translations-manager";
import { getDb } from "@/db/client";
import { loadSettings } from "@/features/settings/queries";
import { requireAdminPage } from "@/lib/auth/guards";

export const metadata = { title: "Translations" };
export const instant = false;

export default async function TranslationsPage() {
  const { user } = await requireAdminPage();
  const { languages } = await loadSettings("general", await getDb());
  return (
    <>
      <PageHeader
        title="Translations"
        description="Your listings, posts, area guides, FAQs, menus and pages in the website's other languages. What is not translated shows in English."
        breadcrumb={[{ label: "Website" }, { label: "Translations" }]}
      />
      <TranslationsManager languages={languages} readOnly={user.readOnly} />
    </>
  );
}
