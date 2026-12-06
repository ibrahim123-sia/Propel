import type { EmailBrand } from "./brand";
import { englishEmail, type EmailStrings } from "@/features/messages/email-i18n";
import {
  EmailButton,
  EmailHeading,
  EmailLayout,
  EmailSmall,
  EmailText,
} from "./components/email-layout";

/** Customer: confirm email address (13 §1), in their language (features/messages/email-i18n). */
export function VerifyEmail({
  brand,
  name,
  url,
  t = englishEmail.verify,
}: {
  brand: EmailBrand;
  name: string;
  url: string;
  t?: EmailStrings["verify"];
}) {
  const fill = (s: string) => s.replace("{name}", name).replace("{agency}", brand.agencyName);
  return (
    <EmailLayout brand={brand} preview={fill(t.subject)}>
      <EmailHeading brand={brand}>{t.heading}</EmailHeading>
      <EmailText brand={brand}>{fill(t.hello)}</EmailText>
      <EmailText brand={brand}>{t.text}</EmailText>
      <EmailButton brand={brand} href={url}>
        {t.button}
      </EmailButton>
      <EmailSmall brand={brand}>{t.small}</EmailSmall>
    </EmailLayout>
  );
}

/** Customer or admin: password reset (13 §1), in their language. */
export function ResetPasswordEmail({
  brand,
  name,
  url,
  t = englishEmail.reset,
}: {
  brand: EmailBrand;
  name: string;
  url: string;
  t?: EmailStrings["reset"];
}) {
  return (
    <EmailLayout brand={brand} preview={t.subject}>
      <EmailHeading brand={brand}>{t.heading}</EmailHeading>
      <EmailText brand={brand}>{t.hello.replace("{name}", name)}</EmailText>
      <EmailButton brand={brand} href={url}>
        {t.button}
      </EmailButton>
      <EmailSmall brand={brand}>{t.small}</EmailSmall>
    </EmailLayout>
  );
}

/** Admin invite: the reset link doubles as "set your password" (03: admins are invited by email). */
export function AdminInviteEmail({
  brand,
  name,
  invitedBy,
  url,
}: {
  brand: EmailBrand;
  name: string;
  invitedBy: string;
  url: string;
}) {
  return (
    <EmailLayout brand={brand} preview={`You're invited to the ${brand.agencyName} admin portal`}>
      <EmailHeading brand={brand}>You&apos;re invited</EmailHeading>
      <EmailText brand={brand}>
        Hi {name}, {invitedBy} invited you to the {brand.agencyName} admin portal.
      </EmailText>
      <EmailText brand={brand}>
        Choose a password to get started. You will then set up two-step verification with an
        authenticator app.
      </EmailText>
      <EmailButton brand={brand} href={url}>
        Set my password
      </EmailButton>
      <EmailSmall brand={brand}>The link works for 72 hours.</EmailSmall>
    </EmailLayout>
  );
}
