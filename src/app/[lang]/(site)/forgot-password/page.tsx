import type { Metadata } from "next";
import Link from "@/components/i18n/link";
import { AuthCard } from "@/components/auth/auth-card";
import { ForgotPasswordForm } from "@/components/auth/password-reset-forms";
import { texts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { site } = await texts();
  return { title: site.auth.forgotTitle, robots: { index: false } };
}

export default async function ForgotPasswordPage() {
  const { site } = await texts();
  return (
    <section className="container-site py-12 md:py-20">
      <AuthCard
        title={site.auth.forgotTitle}
        subtitle={site.auth.forgotText}
        footer={
          <Link href="/sign-in" className="font-semibold text-ink underline underline-offset-4">
            {site.auth.signInTitle}
          </Link>
        }
      >
        <ForgotPasswordForm />
      </AuthCard>
    </section>
  );
}
