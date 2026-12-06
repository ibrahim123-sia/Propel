import type { Metadata } from "next";
import { NewsletterButton } from "@/components/site/newsletter/newsletter-buttons";
import { getDb } from "@/db/client";
import { pendingByToken } from "@/features/newsletter/subscribe";
import { format } from "@/lib/i18n";
import { texts } from "@/lib/i18n/server";

export const instant = false;
export async function generateMetadata(): Promise<Metadata> {
  const { newsletter: t } = await texts();
  return { title: t.confirm.title, robots: { index: false } };
}

/** The double opt-in link from the confirmation email (05 §13). */
export default async function NewsletterConfirmPage(
  props: PageProps<"/[lang]/newsletter/confirm/[token]">,
) {
  const { newsletter: t } = await texts();
  const { token } = await props.params;
  const pending = await pendingByToken(await getDb(), token);
  return (
    <div className="container-site flex max-w-xl flex-col gap-5 py-12">
      <h1 className="text-h2 text-ink">{t.confirm.title}</h1>
      {pending ? (
        <>
          <p className="text-[16px] text-text">
            {format(t.confirm.intro, { email: pending.email })}
          </p>
          <NewsletterButton kind="confirm" token={token} />
        </>
      ) : (
        <p className="text-[16px] text-text-muted">{t.confirm.invalid}</p>
      )}
    </div>
  );
}
