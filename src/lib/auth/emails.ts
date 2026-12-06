import { createElement } from "react";
import type { DbOrTx } from "@/db/client";
import { AdminInviteEmail, ResetPasswordEmail, VerifyEmail } from "@/emails/auth-emails";
import { loadEmailBrand, withEmailLocale } from "@/emails/brand";
import { emailTexts } from "@/features/messages/email-i18n";
import { recipientLocale } from "@/features/messages/locale";
import { renderEmail } from "@/emails/render";
import { queueEmail } from "@/features/notifications/email";

/** Better Auth email callbacks: render the branded template and queue `email.send`. */

export async function sendVerificationEmail(
  db: DbOrTx,
  input: { email: string; name: string; url: string },
): Promise<void> {
  const locale = await recipientLocale(db, input.email);
  const brand = withEmailLocale(await loadEmailBrand(db), locale);
  const t = emailTexts(locale).verify;
  const { html, text } = await renderEmail(
    createElement(VerifyEmail, { brand, name: input.name, url: input.url, t }),
  );
  await queueEmail(
    {
      to: input.email,
      subject: t.subject.replace("{agency}", brand.agencyName),
      template: "auth.verify-email",
      html,
      text,
    },
    db,
  );
}

export async function sendPasswordResetEmail(
  db: DbOrTx,
  input: { email: string; name: string; url: string },
): Promise<void> {
  const locale = await recipientLocale(db, input.email);
  const brand = withEmailLocale(await loadEmailBrand(db), locale);
  const t = emailTexts(locale).reset;
  const { html, text } = await renderEmail(
    createElement(ResetPasswordEmail, { brand, name: input.name, url: input.url, t }),
  );
  await queueEmail(
    {
      to: input.email,
      subject: t.subject,
      template: "auth.reset-password",
      html,
      text,
    },
    db,
  );
}

export async function sendAdminInviteEmail(
  db: DbOrTx,
  input: { email: string; name: string; invitedBy: string; url: string },
): Promise<void> {
  const brand = await loadEmailBrand(db);
  const { html, text } = await renderEmail(createElement(AdminInviteEmail, { brand, ...input }));
  await queueEmail(
    {
      to: input.email,
      subject: `You're invited to the ${brand.agencyName} admin portal`,
      template: "auth.admin-invite",
      html,
      text,
    },
    db,
  );
}
